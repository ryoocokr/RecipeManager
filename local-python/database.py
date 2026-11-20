import os
import sqlite3
import xml.etree.ElementTree as ET
from datetime import datetime, timezone, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
ATTACHMENTS_DIR = os.path.join(DATA_DIR, "attachments")
RECIPE_IMAGES_DIR = os.path.join(DATA_DIR, "recipe_images")
DB_PATH = os.path.join(DATA_DIR, "recipe_manager.db")

KST = timezone(timedelta(hours=9))


def now_kst() -> datetime:
    return datetime.now(KST)


def get_kst_str(fmt: str = "%Y-%m-%d %H:%M:%S") -> str:
    return now_kst().strftime(fmt)


def get_today_str() -> str:
    return now_kst().strftime("%Y-%m-%d")


def get_connection() -> sqlite3.Connection:
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(ATTACHMENTS_DIR, exist_ok=True)
    os.makedirs(RECIPE_IMAGES_DIR, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def _rows_to_dicts(rows) -> list[dict]:
    return [dict(r) for r in rows] if rows else []


def init_db():
    """전체 테이블 생성 + 구버전(v1.0~v2.6) 무손실 자동 마이그레이션 + 초기 시드"""
    with get_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS master_data (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                category TEXT NOT NULL,
                value TEXT NOT NULL,
                is_active INTEGER DEFAULT 1,
                created_at TEXT DEFAULT '',
                UNIQUE(category, value)
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS work_requests (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                req_type TEXT DEFAULT '할 일',
                title TEXT NOT NULL,
                content TEXT DEFAULT '',
                next_action TEXT DEFAULT '',
                follow_up_date TEXT DEFAULT '',
                product TEXT DEFAULT '',
                step TEXT DEFAULT '',
                equipment TEXT DEFAULT '',
                department TEXT DEFAULT '',
                requester TEXT DEFAULT '',
                lot_id TEXT DEFAULT '',
                recipe_id TEXT DEFAULT '',
                due_date TEXT DEFAULT '',
                work_date TEXT DEFAULT '',
                task_level TEXT DEFAULT '실행',
                parent_id INTEGER DEFAULT NULL,
                assignee TEXT DEFAULT '유철형',
                urgency TEXT DEFAULT '보통',
                priority_order INTEGER DEFAULT 0,
                status TEXT DEFAULT '접수',
                created_at TEXT DEFAULT '',
                updated_at TEXT DEFAULT ''
            )
        """)

        existing_cols = {row["name"] for row in conn.execute("PRAGMA table_info(work_requests)").fetchall()}
        mig_cols = {
            "next_action": "TEXT DEFAULT ''",
            "follow_up_date": "TEXT DEFAULT ''",
            "department": "TEXT DEFAULT ''",
            "requester": "TEXT DEFAULT ''",
            "lot_id": "TEXT DEFAULT ''",
            "recipe_id": "TEXT DEFAULT ''",
            "due_date": "TEXT DEFAULT ''",
            "work_date": "TEXT DEFAULT ''",
            "task_level": "TEXT DEFAULT '실행'",
            "parent_id": "INTEGER DEFAULT NULL",
            "assignee": "TEXT DEFAULT '유철형'",
            "urgency": "TEXT DEFAULT '보통'",
            "priority_order": "INTEGER DEFAULT 0",
            "updated_at": "TEXT DEFAULT ''",
        }
        for col_name, col_def in mig_cols.items():
            if col_name not in existing_cols:
                conn.execute(f"ALTER TABLE work_requests ADD COLUMN {col_name} {col_def}")
        conn.execute("UPDATE work_requests SET priority_order = id WHERE priority_order IS NULL OR priority_order = 0")
        # 기존 잘못된 중첩 데이터 정리: 큰 할 일(납기)은 parent_id를 가질 수 없음
        conn.execute("UPDATE work_requests SET parent_id = NULL WHERE task_level = '납기' AND parent_id IS NOT NULL")

        conn.execute("""
            CREATE TABLE IF NOT EXISTS attachments (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                request_id INTEGER NOT NULL,
                file_name TEXT NOT NULL,
                file_path TEXT NOT NULL,
                created_at TEXT DEFAULT '',
                FOREIGN KEY (request_id) REFERENCES work_requests(id) ON DELETE CASCADE
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS recipes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                recipe_type TEXT NOT NULL,
                name TEXT NOT NULL,
                version TEXT DEFAULT 'v1.0',
                description TEXT DEFAULT '',
                equipment TEXT DEFAULT '',
                setup_date TEXT DEFAULT '',
                xml_content TEXT DEFAULT '',
                created_at TEXT DEFAULT '',
                updated_at TEXT DEFAULT '',
                UNIQUE(recipe_type, name, version)
            )
        """)
        rec_cols = {row["name"] for row in conn.execute("PRAGMA table_info(recipes)").fetchall()}
        for col_name, col_def in {
            "description": "TEXT DEFAULT ''",
            "equipment": "TEXT DEFAULT ''",
            "setup_date": "TEXT DEFAULT ''",
            "xml_content": "TEXT DEFAULT ''",
            "updated_at": "TEXT DEFAULT ''",
        }.items():
            if col_name not in rec_cols:
                conn.execute(f"ALTER TABLE recipes ADD COLUMN {col_name} {col_def}")

        conn.execute("""
            CREATE TABLE IF NOT EXISTS recipe_images (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                recipe_id INTEGER NOT NULL,
                file_name TEXT NOT NULL,
                file_path TEXT NOT NULL,
                tag TEXT DEFAULT 'ALIGN',
                created_at TEXT DEFAULT '',
                FOREIGN KEY (recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS handler_vision_map (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                handler_id INTEGER NOT NULL,
                vision_id INTEGER NOT NULL,
                seq_order INTEGER DEFAULT 1,
                UNIQUE(handler_id, vision_id),
                FOREIGN KEY (handler_id) REFERENCES recipes(id) ON DELETE CASCADE,
                FOREIGN KEY (vision_id) REFERENCES recipes(id) ON DELETE CASCADE
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS recipe_conditions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                handler_id INTEGER NOT NULL,
                product TEXT DEFAULT '',
                step TEXT DEFAULT '',
                module TEXT DEFAULT '',
                purpose TEXT DEFAULT '',
                condition_desc TEXT DEFAULT '',
                created_at TEXT DEFAULT '',
                FOREIGN KEY (handler_id) REFERENCES recipes(id) ON DELETE CASCADE
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS code_mappings (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                device_code TEXT NOT NULL,
                product TEXT DEFAULT '',
                module TEXT DEFAULT '',
                purpose TEXT DEFAULT '',
                certainty TEXT DEFAULT '확정',
                reason TEXT DEFAULT '',
                worker TEXT DEFAULT '유철형',
                valid_from TEXT DEFAULT '',
                valid_to TEXT DEFAULT NULL
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS recipe_changes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                request_id INTEGER DEFAULT NULL,
                target_type TEXT NOT NULL,
                target_name TEXT NOT NULL,
                change_type TEXT DEFAULT '파라미터 변경',
                before_val TEXT DEFAULT '',
                after_val TEXT DEFAULT '',
                change_reason TEXT DEFAULT '',
                evaluation_result TEXT DEFAULT '양호(적용가능)',
                worker TEXT DEFAULT '유철형',
                created_at TEXT DEFAULT ''
            )
        """)

        conn.execute("""
            CREATE TABLE IF NOT EXISTS rollout_projects (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                title TEXT NOT NULL,
                handler_name TEXT NOT NULL,
                target_version TEXT DEFAULT 'v1.0',
                created_by TEXT DEFAULT '유철형',
                created_at TEXT DEFAULT ''
            )
        """)
        conn.execute("""
            CREATE TABLE IF NOT EXISTS rollout_tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                project_id INTEGER NOT NULL,
                equipment TEXT NOT NULL,
                status TEXT DEFAULT '대기',
                worker TEXT DEFAULT '',
                verifier TEXT DEFAULT '',
                note TEXT DEFAULT '',
                updated_at TEXT DEFAULT '',
                FOREIGN KEY (project_id) REFERENCES rollout_projects(id) ON DELETE CASCADE
            )
        """)
        conn.commit()

    _seed_initial_data_if_empty()


def _seed_initial_data_if_empty():
    now_s = get_kst_str()
    today_s = get_today_str()
    tomorrow_s = (now_kst() + timedelta(days=1)).strftime("%Y-%m-%d")
    plus3_s = (now_kst() + timedelta(days=3)).strftime("%Y-%m-%d")
    plus5_s = (now_kst() + timedelta(days=5)).strftime("%Y-%m-%d")

    with get_connection() as conn:
        if conn.execute("SELECT COUNT(*) FROM master_data").fetchone()[0] == 0:
            seeds = [
                ("Product", "Prod_Alpha"),
                ("Product", "Prod_Beta"),
                ("Step", "Step01_Align"),
                ("Step", "Step02_Inspect"),
                ("Module", "Mod_Front"),
                ("Module", "Mod_Rear"),
                ("Purpose", "Mass_Production"),
                ("Purpose", "Qual_Eval"),
                ("Equipment", "EQP-01"),
                ("Equipment", "EQP-02"),
                ("Equipment", "EQP-03"),
                ("Department", "공정기술팀"),
                ("Department", "설비기술팀"),
                ("Department", "품질보증팀"),
            ]
            for cat, val in seeds:
                conn.execute(
                    "INSERT OR IGNORE INTO master_data (category, value, is_active, created_at) VALUES (?, ?, 1, ?)",
                    (cat, val, now_s),
                )

        if conn.execute("SELECT COUNT(*) FROM recipes").fetchone()[0] == 0:
            cur = conn.cursor()
            cur.execute("""
                INSERT INTO recipes (recipe_type, name, version, description, equipment, setup_date, xml_content, created_at, updated_at)
                VALUES ('HANDLER', 'HDL_ALPHA_ALIGN_01', 'v1.2', 'Prod_Alpha 기본 Align 핸들러', 'EQP-01', ?, '<HandlerRecipe name="HDL_ALPHA_ALIGN_01"><RetryCount>2</RetryCount><TimeoutMs>3500</TimeoutMs></HandlerRecipe>', ?, ?)
            """, (today_s, now_s, now_s))
            h1_id = cur.lastrowid

            cur.execute("""
                INSERT INTO recipes (recipe_type, name, version, description, equipment, setup_date, xml_content, created_at, updated_at)
                VALUES ('VISION', 'VIS_MARK_FIND_A', 'v1.2', '웨이퍼 1차 마크 인식 비전', 'EQP-01', ?, '<VisionRecipe name="VIS_MARK_FIND_A"><ExposureTime>12.5</ExposureTime><Gain>1.8</Gain><MatchScoreThreshold>82</MatchScoreThreshold></VisionRecipe>', ?, ?)
            """, (today_s, now_s, now_s))
            v1_id = cur.lastrowid

            cur.execute("""
                INSERT INTO recipes (recipe_type, name, version, description, equipment, setup_date, xml_content, created_at, updated_at)
                VALUES ('VISION', 'VIS_FINE_ALIGN_B', 'v1.0', '정밀 패턴 보정 비전', 'EQP-01', ?, '<VisionRecipe name="VIS_FINE_ALIGN_B"><EdgeContrast>45</EdgeContrast><SubPixelMode>ON</SubPixelMode></VisionRecipe>', ?, ?)
            """, (today_s, now_s, now_s))
            v2_id = cur.lastrowid

            cur.execute("INSERT OR IGNORE INTO handler_vision_map (handler_id, vision_id, seq_order) VALUES (?, ?, 1)", (h1_id, v1_id))
            cur.execute("INSERT OR IGNORE INTO handler_vision_map (handler_id, vision_id, seq_order) VALUES (?, ?, 2)", (h1_id, v2_id))
            cur.execute("""
                INSERT INTO recipe_conditions (handler_id, product, step, module, purpose, condition_desc, created_at)
                VALUES (?, 'Prod_Alpha', 'Step01_Align', 'Mod_Front', 'Mass_Production', '표준 양산 조건', ?)
            """, (h1_id, now_s))

            cur.execute("""
                INSERT INTO code_mappings (device_code, product, module, purpose, certainty, reason, worker, valid_from, valid_to)
                VALUES ('AAA', 'Prod_Alpha', 'Mod_Front', 'Mass_Production', '확정', '초기 양산 코드 등록', '유철형', ?, NULL)
            """, (now_s,))

            cur.execute("""
                INSERT INTO recipe_changes (target_type, target_name, change_type, before_val, after_val, change_reason, evaluation_result, worker, created_at)
                VALUES ('Vision', 'VIS_MARK_FIND_A', '파라미터 변경', 'ExposureTime=11.0', 'ExposureTime=12.5', '저반사 Lot 인식률 개선', '양호(적용가능)', '유철형', ?)
            """, (now_s,))

        if conn.execute("SELECT COUNT(*) FROM work_requests").fetchone()[0] == 0:
            cur = conn.cursor()
            cur.execute("""
                INSERT INTO work_requests
                (req_type, title, content, next_action, follow_up_date, product, step, equipment, department, requester, lot_id, recipe_id, due_date, task_level, parent_id, assignee, urgency, priority_order, status, created_at, updated_at)
                VALUES ('프로젝트', 'Prod_Alpha 신규 Step01 레시피 셋업', '신규 제품 양산 이관용 Handler/Vision 파라미터 최적화 및 3대 설비 횡전개', 'EQP-01 기준 Lot(LOT-26A01) Align 이미지 3장만 먼저 캡처하기', ?, 'Prod_Alpha', 'Step01_Align', 'EQP-01', '공정기술팀', '김민수', 'LOT-26A01', 'HDL_ALPHA_ALIGN_01', ?, '납기', NULL, '유철형', '높음', 1, '진행중', ?, ?)
            """, (tomorrow_s, plus5_s, now_s, now_s))
            p_id = cur.lastrowid

            cur.execute("""
                INSERT INTO work_requests
                (req_type, title, content, next_action, follow_up_date, product, step, equipment, department, requester, lot_id, recipe_id, due_date, task_level, parent_id, assignee, urgency, priority_order, status, created_at, updated_at)
                VALUES ('할 일', 'EQP-02 Align Fail 조도 파라미터 긴급 보정', '야간 Lot 알람 발생 건 조도/노출값 상향 조정 후 평가 대기', '공정기술팀 이지훈 책임에게 1차 평가 Lot 결과 메신저로 확인', ?, 'Prod_Alpha', 'Step01_Align', 'EQP-02', '공정기술팀', '이지훈', 'LOT-26A09', 'VIS_MARK_FIND_A', ?, '실행', ?, '유철형', '긴급', 2, '평가/검증', ?, ?)
            """, (today_s, plus3_s, p_id, now_s, now_s))

            cur.execute("""
                INSERT INTO work_requests
                (req_type, title, content, next_action, follow_up_date, product, step, equipment, department, requester, lot_id, recipe_id, due_date, task_level, parent_id, assignee, urgency, priority_order, status, created_at, updated_at)
                VALUES ('할 일', 'EQP-03 횡전개 파라미터 XML Diff 최종 대조', 'EQP-01 기준본과 EQP-03 적용본 XML 차이점 점검', '설비 횡전개 & Diff 탭에서 EQP-01 vs EQP-03 폴더 비교 돌리기', '', 'Prod_Alpha', 'Step01_Align', 'EQP-03', '설비기술팀', '박준영', '', 'HDL_ALPHA_ALIGN_01', ?, '실행', ?, '유철형', '보통', 3, '접수', ?, ?)
            """, (plus5_s, p_id, now_s, now_s))

            cur.execute("""
                INSERT INTO work_requests
                (req_type, title, content, next_action, follow_up_date, product, step, equipment, department, requester, lot_id, recipe_id, due_date, task_level, parent_id, assignee, urgency, priority_order, status, created_at, updated_at)
                VALUES ('할 일', 'Prod_Beta 수율 개선 아이디어 정리 (기한 미정)', '다음 주 공정 회의 전 참고용 패턴 매칭 임계값 검토', '기존 Prod_Beta 변경 이력 2건만 가볍게 훑어보기', '', 'Prod_Beta', 'Step02_Inspect', '', '품질보증팀', '최서연', '', '', '', '실행', NULL, '유철형', '낮음', 4, '접수', ?, ?)
            """, (now_s, now_s))

        conn.commit()


# ==============================================================================
# 계층 무결성 검증 (큰 할 일 밑에는 상세 할 일만 허용, 큰 할 일 중첩 원천 차단)
# ==============================================================================
def validate_hierarchy_rules(conn: sqlite3.Connection, task_level: str, parent_id: int | None, todo_id: int | None = None):
    lvl = (task_level or "실행").strip()
    if lvl not in ("실행", "납기"):
        raise ValueError("업무 성격은 '실행'(상세/단독 할 일) 또는 '납기'(큰 할 일)만 가능합니다.")

    # 규칙 1: 큰 할 일(납기)은 다른 큰 할 일의 하위로 들어갈 수 없음
    if lvl == "납기" and parent_id is not None:
        raise ValueError("큰 할 일(프로젝트/큰 납기) 밑에는 상세 할 일만 들어갈 수 있습니다. 큰 할 일은 상위 큰 할 일을 지정할 수 없습니다.")

    # 규칙 2: 상세 할 일에 parent_id가 지정된 경우, 부모는 반드시 '큰 할 일(납기)'이어야 함 (2단계 초과 중첩 방지)
    if parent_id is not None:
        if todo_id is not None and int(parent_id) == int(todo_id):
            raise ValueError("자기 자신을 상위 큰 할 일로 지정할 수 없습니다.")
        p_row = conn.execute("SELECT id, task_level FROM work_requests WHERE id = ?", (parent_id,)).fetchone()
        if not p_row:
            raise ValueError("지정한 상위 큰 할 일을 찾을 수 없습니다.")
        if p_row["task_level"] != "납기":
            raise ValueError("상위 항목은 '큰 할 일(프로젝트/큰 납기)'만 지정할 수 있습니다. 상세 할 일 밑에는 하위 항목을 둘 수 없습니다.")

    # 규칙 3: 이미 하위 상세 할 일을 보유한 큰 할 일은 '실행'으로 강등 불가
    if todo_id is not None and lvl == "실행":
        child_cnt = conn.execute("SELECT COUNT(*) FROM work_requests WHERE parent_id = ?", (todo_id,)).fetchone()[0]
        if child_cnt > 0:
            raise ValueError(f"이 큰 할 일 아래에 상세 할 일 {child_cnt}건이 연결되어 있어 '일반/단독 실행'으로 변경할 수 없습니다.")


# ==============================================================================
# KPI & 기준정보 & 자동완성
# ==============================================================================
def get_kpi_stats() -> dict:
    today_s = get_today_str()
    with get_connection() as conn:
        open_cnt = conn.execute("SELECT COUNT(*) FROM work_requests WHERE status != '완료'").fetchone()[0]
        urgent_cnt = conn.execute("SELECT COUNT(*) FROM work_requests WHERE status != '완료' AND urgency = '긴급'").fetchone()[0]
        overdue_cnt = conn.execute(
            "SELECT COUNT(*) FROM work_requests WHERE status != '완료' AND due_date != '' AND due_date < ?",
            (today_s,),
        ).fetchone()[0]
        followup_due_cnt = conn.execute(
            "SELECT COUNT(*) FROM work_requests WHERE status != '완료' AND follow_up_date != '' AND follow_up_date <= ?",
            (today_s,),
        ).fetchone()[0]
        unassigned_cnt = conn.execute(
            "SELECT COUNT(*) FROM work_requests WHERE status != '완료' AND (due_date IS NULL OR TRIM(due_date) = '')"
        ).fetchone()[0]
        handler_cnt = conn.execute("SELECT COUNT(*) FROM recipes WHERE recipe_type = 'HANDLER'").fetchone()[0]
        vision_cnt = conn.execute("SELECT COUNT(*) FROM recipes WHERE recipe_type = 'VISION'").fetchone()[0]
    return {
        "open_cnt": open_cnt,
        "urgent_cnt": urgent_cnt,
        "overdue_cnt": overdue_cnt,
        "followup_due_cnt": followup_due_cnt,
        "unassigned_cnt": unassigned_cnt,
        "handler_cnt": handler_cnt,
        "vision_cnt": vision_cnt,
        "today": today_s,
    }


def get_master_data(category: str = None, active_only: bool = False) -> list[dict]:
    with get_connection() as conn:
        sql = "SELECT * FROM master_data WHERE 1=1"
        params = []
        if category:
            sql += " AND category = ?"
            params.append(category)
        if active_only:
            sql += " AND is_active = 1"
        sql += " ORDER BY category ASC, id ASC"
        return _rows_to_dicts(conn.execute(sql, params).fetchall())


def add_master_data(category: str, value: str):
    cat = (category or "").strip()
    val = (value or "").strip()
    if not cat or not val:
        return
    with get_connection() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO master_data (category, value, is_active, created_at) VALUES (?, ?, 1, ?)",
            (cat, val, get_kst_str()),
        )
        conn.execute(
            "UPDATE master_data SET is_active = 1 WHERE category = ? AND value = ?",
            (cat, val),
        )
        conn.commit()


def delete_master_data(item_id: int):
    with get_connection() as conn:
        conn.execute("DELETE FROM master_data WHERE id = ?", (item_id,))
        conn.commit()


def get_all_autocomplete() -> dict[str, list[str]]:
    cats = {
        "department": "Department",
        "product": "Product",
        "step": "Step",
        "equipment": "Equipment",
        "module": "Module",
        "purpose": "Purpose",
    }
    res: dict[str, list[str]] = {}
    with get_connection() as conn:
        for field, m_cat in cats.items():
            vals = [r["value"] for r in conn.execute("SELECT value FROM master_data WHERE category = ? AND is_active = 1 ORDER BY id ASC", (m_cat,)).fetchall()]
            if field in ("department", "product", "step", "equipment"):
                hist = [r[0] for r in conn.execute(f"SELECT DISTINCT {field} FROM work_requests WHERE {field} != '' ORDER BY id DESC LIMIT 50").fetchall()]
                for h in hist:
                    if h not in vals:
                        vals.append(h)
            res[field] = vals

        for col, defaults in [("requester", []), ("lot_id", []), ("recipe_id", []), ("assignee", ["유철형"])]:
            vals = list(defaults)
            hist = [r[0] for r in conn.execute(f"SELECT DISTINCT {col} FROM work_requests WHERE {col} != '' ORDER BY id DESC LIMIT 50").fetchall()]
            for h in hist:
                if h not in vals:
                    vals.append(h)
            res[col] = vals
    return res


# ==============================================================================
# 할 일(Todo) CRUD & 계층 보강 조회
# ==============================================================================
def get_todos() -> list[dict]:
    today_s = get_today_str()
    with get_connection() as conn:
        todos = _rows_to_dicts(conn.execute("SELECT * FROM work_requests ORDER BY priority_order ASC, id DESC").fetchall())
        atts = _rows_to_dicts(conn.execute("SELECT * FROM attachments ORDER BY id DESC").fetchall())

    att_map: dict[int, list[dict]] = {}
    for a in atts:
        att_map.setdefault(a["request_id"], []).append(a)

    id_title_map = {t["id"]: t["title"] for t in todos}
    children_map: dict[int, list[int]] = {}
    for t in todos:
        pid = t.get("parent_id")
        if pid is not None:
            children_map.setdefault(pid, []).append(t["id"])

    for t in todos:
        tid = t["id"]
        t["is_milestone"] = (t.get("task_level") == "납기")
        t["parent_title"] = id_title_map.get(t.get("parent_id"), "")
        t["attachments"] = att_map.get(tid, [])
        t["child_ids"] = children_map.get(tid, [])
        t["child_count"] = len(t["child_ids"])

        due_s = (t.get("due_date") or "").strip()
        fup_s = (t.get("follow_up_date") or "").strip()
        is_open = (t.get("status") != "완료")
        t["is_overdue"] = bool(is_open and due_s and due_s < today_s)
        t["is_follow_up_due"] = bool(is_open and fup_s and fup_s <= today_s)
        t["is_unassigned"] = not bool(due_s)
    return todos


def create_todo(data: dict) -> dict:
    title = (data.get("title") or "").strip()
    if not title:
        raise ValueError("할 일 키워드(제목)를 입력해 주세요.")

    task_level = (data.get("task_level") or "실행").strip()
    raw_pid = data.get("parent_id")
    parent_id = int(raw_pid) if raw_pid not in (None, "", 0, "0") else None

    now_s = get_kst_str()
    with get_connection() as conn:
        validate_hierarchy_rules(conn, task_level, parent_id, todo_id=None)

        # 새 입력값이 기존 기준정보에 없으면 자동 추가
        for field, m_cat in [("department", "Department"), ("product", "Product"), ("step", "Step"), ("equipment", "Equipment")]:
            v = (data.get(field) or "").strip()
            if v:
                conn.execute("INSERT OR IGNORE INTO master_data (category, value, is_active, created_at) VALUES (?, ?, 1, ?)", (m_cat, v, now_s))

        cur = conn.cursor()
        cur.execute("""
            INSERT INTO work_requests
            (req_type, title, content, next_action, follow_up_date, product, step, equipment,
             department, requester, lot_id, recipe_id, due_date, task_level, parent_id,
             assignee, urgency, status, created_at, updated_at)
            VALUES ('할 일', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            title,
            (data.get("content") or "").strip(),
            (data.get("next_action") or "").strip(),
            (data.get("follow_up_date") or "").strip(),
            (data.get("product") or "").strip(),
            (data.get("step") or "").strip(),
            (data.get("equipment") or "").strip(),
            (data.get("department") or "").strip(),
            (data.get("requester") or "").strip(),
            (data.get("lot_id") or "").strip(),
            (data.get("recipe_id") or "").strip(),
            (data.get("due_date") or "").strip(),
            task_level,
            parent_id,
            (data.get("assignee") or "유철형").strip() or "유철형",
            (data.get("urgency") or "보통").strip(),
            (data.get("status") or "접수").strip(),
            now_s,
            now_s,
        ))
        new_id = cur.lastrowid
        cur.execute("UPDATE work_requests SET priority_order = ? WHERE id = ?", (new_id, new_id))
        conn.commit()
    return next(t for t in get_todos() if t["id"] == new_id)


def update_todo(todo_id: int, data: dict) -> dict:
    with get_connection() as conn:
        existing = conn.execute("SELECT * FROM work_requests WHERE id = ?", (todo_id,)).fetchone()
        if not existing:
            raise ValueError("해당 할 일을 찾을 수 없습니다.")
        ex = dict(existing)

        task_level = (data.get("task_level") if "task_level" in data else ex["task_level"]) or "실행"
        if "parent_id" in data:
            raw_pid = data["parent_id"]
            parent_id = int(raw_pid) if raw_pid not in (None, "", 0, "0") else None
        else:
            parent_id = ex["parent_id"]

        validate_hierarchy_rules(conn, task_level, parent_id, todo_id=todo_id)

        now_s = get_kst_str()
        for field, m_cat in [("department", "Department"), ("product", "Product"), ("step", "Step"), ("equipment", "Equipment")]:
            if field in data and (data[field] or "").strip():
                conn.execute("INSERT OR IGNORE INTO master_data (category, value, is_active, created_at) VALUES (?, ?, 1, ?)", (m_cat, data[field].strip(), now_s))

        conn.execute("""
            UPDATE work_requests
            SET title = ?, content = ?, next_action = ?, follow_up_date = ?,
                urgency = ?, status = ?, due_date = ?, task_level = ?, parent_id = ?,
                department = ?, requester = ?, product = ?, step = ?, equipment = ?,
                lot_id = ?, recipe_id = ?, assignee = ?, updated_at = ?
            WHERE id = ?
        """, (
            (data.get("title") if "title" in data else ex["title"]).strip() or ex["title"],
            data.get("content") if "content" in data else ex["content"],
            (data.get("next_action") if "next_action" in data else (ex.get("next_action") or "")).strip(),
            (data.get("follow_up_date") if "follow_up_date" in data else (ex.get("follow_up_date") or "")).strip(),
            data.get("urgency") if "urgency" in data else ex["urgency"],
            data.get("status") if "status" in data else ex["status"],
            (data.get("due_date") if "due_date" in data else (ex.get("due_date") or "")).strip(),
            task_level,
            parent_id,
            (data.get("department") if "department" in data else (ex.get("department") or "")).strip(),
            (data.get("requester") if "requester" in data else (ex.get("requester") or "")).strip(),
            (data.get("product") if "product" in data else (ex.get("product") or "")).strip(),
            (data.get("step") if "step" in data else (ex.get("step") or "")).strip(),
            (data.get("equipment") if "equipment" in data else (ex.get("equipment") or "")).strip(),
            (data.get("lot_id") if "lot_id" in data else (ex.get("lot_id") or "")).strip(),
            (data.get("recipe_id") if "recipe_id" in data else (ex.get("recipe_id") or "")).strip(),
            ((data.get("assignee") if "assignee" in data else (ex.get("assignee") or "유철형")).strip()) or "유철형",
            now_s,
            todo_id,
        ))
        conn.commit()
    return next(t for t in get_todos() if t["id"] == todo_id)


def delete_todo(todo_id: int):
    with get_connection() as conn:
        # 큰 할 일 삭제 시 하위 상세 할 일은 고아(단독 실행)로 안전 분리
        conn.execute("UPDATE work_requests SET parent_id = NULL WHERE parent_id = ?", (todo_id,))
        atts = conn.execute("SELECT file_path FROM attachments WHERE request_id = ?", (todo_id,)).fetchall()
        for a in atts:
            if a["file_path"] and os.path.exists(a["file_path"]):
                try:
                    os.remove(a["file_path"])
                except OSError:
                    pass
        conn.execute("DELETE FROM work_requests WHERE id = ?", (todo_id,))
        conn.commit()


def reorder_todos(ordered_ids: list[int]):
    with get_connection() as conn:
        for idx, tid in enumerate(ordered_ids, start=1):
            conn.execute("UPDATE work_requests SET priority_order = ? WHERE id = ?", (idx, tid))
        conn.commit()


def add_todo_attachment(request_id: int, file_name: str, file_bytes: bytes) -> dict:
    os.makedirs(ATTACHMENTS_DIR, exist_ok=True)
    safe_ext = os.path.splitext(file_name)[1] or ".png"
    stored_name = f"req_{request_id}_{get_kst_str('%Y%m%d_%H%M%S_%f')}{safe_ext}"
    fpath = os.path.join(ATTACHMENTS_DIR, stored_name)
    with open(fpath, "wb") as f:
        f.write(file_bytes)
    now_s = get_kst_str()
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO attachments (request_id, file_name, file_path, created_at) VALUES (?, ?, ?, ?)",
            (request_id, stored_name, fpath, now_s),
        )
        conn.commit()
        aid = cur.lastrowid
    return {"id": aid, "request_id": request_id, "file_name": stored_name, "file_path": fpath, "created_at": now_s}


def delete_todo_attachment(att_id: int):
    with get_connection() as conn:
        row = conn.execute("SELECT file_path FROM attachments WHERE id = ?", (att_id,)).fetchone()
        if row and row["file_path"] and os.path.exists(row["file_path"]):
            try:
                os.remove(row["file_path"])
            except OSError:
                pass
        conn.execute("DELETE FROM attachments WHERE id = ?", (att_id,))
        conn.commit()


# ==============================================================================
# Recipe & XML 파싱 & 영향도 & 감사 로그 & 횡전개
# ==============================================================================
def parse_xml_key_params(xml_str: str) -> list[dict]:
    if not xml_str or not xml_str.strip():
        return []
    try:
        root = ET.fromstring(xml_str)
        params = []
        for elem in root.iter():
            if len(elem) == 0 and elem.text and elem.text.strip():
                params.append({"param": elem.tag, "value": elem.text.strip()})
        return params
    except ET.ParseError:
        return [{"param": "RAW", "value": line.strip()} for line in xml_str.splitlines() if line.strip()]


def get_recipes_overview() -> dict:
    with get_connection() as conn:
        handlers = _rows_to_dicts(conn.execute("""
            SELECT h.*, rc.product, rc.step, rc.module, rc.purpose, rc.condition_desc
            FROM recipes h
            LEFT JOIN recipe_conditions rc ON h.id = rc.handler_id
            WHERE h.recipe_type = 'HANDLER'
            ORDER BY h.id DESC
        """).fetchall())

        visions = _rows_to_dicts(conn.execute("""
            SELECT * FROM recipes WHERE recipe_type = 'VISION' ORDER BY id DESC
        """).fetchall())

        maps = _rows_to_dicts(conn.execute("""
            SELECT m.id, m.handler_id, m.vision_id, m.seq_order,
                   h.name AS handler_name, h.version AS handler_version,
                   v.name AS vision_name, v.version AS vision_version
            FROM handler_vision_map m
            JOIN recipes h ON m.handler_id = h.id
            JOIN recipes v ON m.vision_id = v.id
            ORDER BY m.handler_id ASC, m.seq_order ASC
        """).fetchall())

        imgs = _rows_to_dicts(conn.execute("SELECT * FROM recipe_images ORDER BY id DESC").fetchall())
        changes = _rows_to_dicts(conn.execute("SELECT * FROM recipe_changes ORDER BY id DESC LIMIT 100").fetchall())

    img_map: dict[int, list[dict]] = {}
    for im in imgs:
        img_map.setdefault(im["recipe_id"], []).append(im)

    for v in visions:
        v["key_params"] = parse_xml_key_params(v.get("xml_content", ""))
        v["images"] = img_map.get(v["id"], [])
        v["recent_changes"] = [c for c in changes if c["target_name"] == v["name"]][:5]
        v["used_by_handlers"] = [m for m in maps if m["vision_id"] == v["id"]]

    v_by_id = {v["id"]: v for v in visions}
    for h in handlers:
        h["images"] = img_map.get(h["id"], [])
        h_maps = [m for m in maps if m["handler_id"] == h["id"]]
        h["linked_visions"] = [
            {**v_by_id[m["vision_id"]], "seq_order": m["seq_order"], "map_id": m["id"]}
            for m in h_maps if m["vision_id"] in v_by_id
        ]

    return {"handlers": handlers, "visions": visions, "maps": maps, "changes": changes}


def create_recipe(data: dict) -> int:
    r_type = (data.get("recipe_type") or "HANDLER").upper()
    name = (data.get("name") or "").strip()
    if not name:
        raise ValueError("Recipe 이름을 입력해 주세요.")
    ver = (data.get("version") or "v1.0").strip()
    desc = (data.get("description") or "").strip()
    eqp = (data.get("equipment") or "").strip()
    sdate = (data.get("setup_date") or get_today_str()).strip()
    xml_c = data.get("xml_content") or ""
    now_s = get_kst_str()

    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute("""
            INSERT INTO recipes (recipe_type, name, version, description, equipment, setup_date, xml_content, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (r_type, name, ver, desc, eqp, sdate, xml_c, now_s, now_s))
        rid = cur.lastrowid

        if r_type == "HANDLER":
            cur.execute("""
                INSERT INTO recipe_conditions (handler_id, product, step, module, purpose, condition_desc, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (
                rid,
                (data.get("product") or "").strip(),
                (data.get("step") or "").strip(),
                (data.get("module") or "").strip(),
                (data.get("purpose") or "").strip(),
                desc,
                now_s,
            ))

        reason = (data.get("change_reason") or "").strip()
        if reason:
            cur.execute("""
                INSERT INTO recipe_changes (target_type, target_name, change_type, before_val, after_val, change_reason, evaluation_result, worker, created_at)
                VALUES (?, ?, '신규 셋업', '-', ?, ?, '양호(적용가능)', '유철형', ?)
            """, ("Handler" if r_type == "HANDLER" else "Vision", name, ver, reason, now_s))

        conn.commit()
        return rid


def update_recipe(recipe_id: int, data: dict):
    with get_connection() as conn:
        rec = conn.execute("SELECT * FROM recipes WHERE id = ?", (recipe_id,)).fetchone()
        if not rec:
            raise ValueError("레시피를 찾을 수 없습니다.")
        rec = dict(rec)
        now_s = get_kst_str()
        u_ver = (data.get("version") or rec["version"]).strip()
        u_eqp = (data.get("equipment") if "equipment" in data else rec.get("equipment") or "").strip()
        u_sdate = (data.get("setup_date") if "setup_date" in data else rec.get("setup_date") or "").strip()
        u_desc = (data.get("description") if "description" in data else rec.get("description") or "").strip()
        u_xml = data.get("xml_content") if "xml_content" in data else rec.get("xml_content") or ""

        conn.execute("""
            UPDATE recipes
            SET version = ?, equipment = ?, setup_date = ?, description = ?, xml_content = ?, updated_at = ?
            WHERE id = ?
        """, (u_ver, u_eqp, u_sdate, u_desc, u_xml, now_s, recipe_id))

        if rec["recipe_type"] == "HANDLER":
            cond = conn.execute("SELECT id FROM recipe_conditions WHERE handler_id = ?", (recipe_id,)).fetchone()
            if cond:
                conn.execute("""
                    UPDATE recipe_conditions
                    SET product = ?, step = ?, module = ?, purpose = ?, condition_desc = ?
                    WHERE handler_id = ?
                """, (
                    (data.get("product") or "").strip(),
                    (data.get("step") or "").strip(),
                    (data.get("module") or "").strip(),
                    (data.get("purpose") or "").strip(),
                    u_desc,
                    recipe_id,
                ))
            else:
                conn.execute("""
                    INSERT INTO recipe_conditions (handler_id, product, step, module, purpose, condition_desc, created_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, (
                    recipe_id,
                    (data.get("product") or "").strip(),
                    (data.get("step") or "").strip(),
                    (data.get("module") or "").strip(),
                    (data.get("purpose") or "").strip(),
                    u_desc,
                    now_s,
                ))

        reason = (data.get("change_reason") or "").strip()
        if reason:
            conn.execute("""
                INSERT INTO recipe_changes (target_type, target_name, change_type, before_val, after_val, change_reason, evaluation_result, worker, created_at)
                VALUES (?, ?, '파라미터 수정', ?, ?, ?, '양호(적용가능)', '유철형', ?)
            """, ("Handler" if rec["recipe_type"] == "HANDLER" else "Vision", rec["name"], rec["version"], u_ver, reason, now_s))

        conn.commit()


def delete_recipe(recipe_id: int):
    with get_connection() as conn:
        imgs = conn.execute("SELECT file_path FROM recipe_images WHERE recipe_id = ?", (recipe_id,)).fetchall()
        for im in imgs:
            if im["file_path"] and os.path.exists(im["file_path"]):
                try:
                    os.remove(im["file_path"])
                except OSError:
                    pass
        conn.execute("DELETE FROM recipes WHERE id = ?", (recipe_id,))
        conn.commit()


def add_recipe_image(recipe_id: int, file_name: str, file_bytes: bytes, tag: str = "ALIGN") -> dict:
    os.makedirs(RECIPE_IMAGES_DIR, exist_ok=True)
    ext = os.path.splitext(file_name)[1] or ".png"
    stored_name = f"rec_{recipe_id}_{get_kst_str('%Y%m%d_%H%M%S_%f')}{ext}"
    fpath = os.path.join(RECIPE_IMAGES_DIR, stored_name)
    with open(fpath, "wb") as f:
        f.write(file_bytes)
    now_s = get_kst_str()
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO recipe_images (recipe_id, file_name, file_path, tag, created_at) VALUES (?, ?, ?, ?, ?)",
            (recipe_id, stored_name, fpath, tag, now_s),
        )
        conn.commit()
        iid = cur.lastrowid
    return {"id": iid, "recipe_id": recipe_id, "file_name": stored_name, "file_path": fpath, "tag": tag, "created_at": now_s}


def delete_recipe_image(img_id: int):
    with get_connection() as conn:
        row = conn.execute("SELECT file_path FROM recipe_images WHERE id = ?", (img_id,)).fetchone()
        if row and row["file_path"] and os.path.exists(row["file_path"]):
            try:
                os.remove(row["file_path"])
            except OSError:
                pass
        conn.execute("DELETE FROM recipe_images WHERE id = ?", (img_id,))
        conn.commit()


def map_handler_vision(handler_id: int, vision_id: int, seq_order: int = 1):
    with get_connection() as conn:
        conn.execute(
            "INSERT OR REPLACE INTO handler_vision_map (handler_id, vision_id, seq_order) VALUES (?, ?, ?)",
            (handler_id, vision_id, seq_order),
        )
        conn.commit()


def unmap_handler_vision(map_id: int):
    with get_connection() as conn:
        conn.execute("DELETE FROM handler_vision_map WHERE id = ?", (map_id,))
        conn.commit()


def get_code_mappings() -> list[dict]:
    with get_connection() as conn:
        return _rows_to_dicts(conn.execute("SELECT * FROM code_mappings ORDER BY id DESC").fetchall())


def add_code_mapping(data: dict):
    code = (data.get("device_code") or "").strip().upper()
    if not code:
        raise ValueError("Device Code를 입력해 주세요.")
    now_s = get_kst_str()
    with get_connection() as conn:
        conn.execute("UPDATE code_mappings SET valid_to = ? WHERE device_code = ? AND valid_to IS NULL", (now_s, code))
        conn.execute("""
            INSERT INTO code_mappings (device_code, product, module, purpose, certainty, reason, worker, valid_from, valid_to)
            VALUES (?, ?, ?, ?, ?, ?, '유철형', ?, NULL)
        """, (
            code,
            (data.get("product") or "").strip(),
            (data.get("module") or "").strip(),
            (data.get("purpose") or "").strip(),
            (data.get("certainty") or "확정").strip(),
            (data.get("reason") or "").strip(),
            now_s,
        ))
        conn.commit()


def get_rollouts() -> list[dict]:
    with get_connection() as conn:
        projs = _rows_to_dicts(conn.execute("SELECT * FROM rollout_projects ORDER BY id DESC").fetchall())
        tasks = _rows_to_dicts(conn.execute("SELECT * FROM rollout_tasks ORDER BY id ASC").fetchall())
    t_map: dict[int, list[dict]] = {}
    for tk in tasks:
        t_map.setdefault(tk["project_id"], []).append(tk)
    for p in projs:
        p["tasks"] = t_map.get(p["id"], [])
    return projs


def create_rollout(title: str, handler_name: str, target_version: str, equipments: list[str]):
    if not title.strip() or not equipments:
        raise ValueError("횡전개 제목과 대상 설비를 입력하세요.")
    now_s = get_kst_str()
    with get_connection() as conn:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO rollout_projects (title, handler_name, target_version, created_at) VALUES (?, ?, ?, ?)",
            (title.strip(), handler_name.strip(), target_version.strip() or "v1.0", now_s),
        )
        pid = cur.lastrowid
        for eq in equipments:
            cur.execute(
                "INSERT INTO rollout_tasks (project_id, equipment, status, updated_at) VALUES (?, ?, '대기', ?)",
                (pid, eq, now_s),
            )
        conn.commit()


def update_rollout_task(task_id: int, status: str, note: str = ""):
    with get_connection() as conn:
        conn.execute(
            "UPDATE rollout_tasks SET status = ?, note = ?, updated_at = ? WHERE id = ?",
            (status, note, get_kst_str(), task_id),
        )
        conn.commit()


def delete_rollout(project_id: int):
    with get_connection() as conn:
        conn.execute("DELETE FROM rollout_projects WHERE id = ?", (project_id,))
        conn.commit()
