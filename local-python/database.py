import shutil
import sqlite3
import json
import os
import hashlib
import base64
from io import BytesIO
from datetime import datetime, timezone, timedelta
from PIL import Image

KST = timezone(timedelta(hours=9))
APP_VERSION = "2.7.11-Local"

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BASE_DIR, "data")
DB_PATH = os.path.join(DATA_DIR, "recipe_manager.db")
ATTACHMENTS_DIR = os.path.join(DATA_DIR, "attachments")
RECIPE_IMAGES_DIR = os.path.join(DATA_DIR, "recipe_images")


def now_kst_str():
    return datetime.now(KST).strftime("%Y-%m-%d %H:%M:%S")


def today_kst_str():
    return datetime.now(KST).strftime("%Y-%m-%d")


def ensure_dirs():
    os.makedirs(DATA_DIR, exist_ok=True)
    os.makedirs(ATTACHMENTS_DIR, exist_ok=True)
    os.makedirs(RECIPE_IMAGES_DIR, exist_ok=True)


def get_conn():
    ensure_dirs()
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def split_csv_items(raw_val):
    if raw_val is None:
        return []
    if isinstance(raw_val, list):
        raw_list = raw_val
    else:
        s_val = str(raw_val).strip()
        if s_val.startswith("[") and s_val.endswith("]"):
            try:
                parsed = json.loads(s_val)
                raw_list = parsed if isinstance(parsed, list) else s_val.replace(";", ",").replace(chr(10), ",").split(",")
            except Exception:
                raw_list = s_val.replace(";", ",").replace(chr(10), ",").split(",")
        else:
            raw_list = s_val.replace(";", ",").replace(chr(10), ",").split(",")
    items = [str(x).strip() for x in raw_list if str(x).strip()]
    seen = set()
    out = []
    for it in items:
        k = it.lower()
        if k not in seen:
            seen.add(k)
            out.append(it)
    return out


def join_csv_items(items_or_raw):
    return ", ".join(split_csv_items(items_or_raw))


def _ensure_column(conn, table, col, col_def):
    cols = [r["name"] for r in conn.execute(f"PRAGMA table_info({table})").fetchall()]
    if col not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {col} {col_def};")


def init_db():
    conn = get_conn()
    try:
        conn.executescript("""
        CREATE TABLE IF NOT EXISTS master_data (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            category TEXT NOT NULL,
            code TEXT NOT NULL,
            name TEXT NOT NULL,
            description TEXT DEFAULT '',
            active INTEGER DEFAULT 1,
            created_at TEXT DEFAULT '',
            UNIQUE(category, code)
        );

        CREATE TABLE IF NOT EXISTS todos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            detail TEXT DEFAULT '',
            next_action TEXT DEFAULT '',
            follow_up_date TEXT DEFAULT '',
            is_unassigned INTEGER DEFAULT 0,
            work_type TEXT DEFAULT '일반/단독 실행',
            parent_id INTEGER,
            requester_dept TEXT DEFAULT '',
            requester TEXT DEFAULT '',
            assignee TEXT DEFAULT '유철형',
            lot_id TEXT DEFAULT '',
            recipe_id TEXT DEFAULT '',
            product TEXT DEFAULT '',
            step TEXT DEFAULT '',
            equipment TEXT DEFAULT '',
            due_date TEXT DEFAULT '',
            priority TEXT DEFAULT '보통',
            status TEXT DEFAULT '미완료',
            sort_order INTEGER DEFAULT 0,
            created_at TEXT DEFAULT '',
            updated_at TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS todo_attachments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            todo_id INTEGER NOT NULL,
            file_name TEXT NOT NULL,
            file_path TEXT NOT NULL,
            created_at TEXT DEFAULT '',
            FOREIGN KEY(todo_id) REFERENCES todos(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS recipes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipe_type TEXT NOT NULL,
            name TEXT NOT NULL,
            version TEXT DEFAULT 'v1.0',
            product TEXT DEFAULT '',
            products_json TEXT DEFAULT '[]',
            step TEXT DEFAULT '',
            equipment TEXT DEFAULT '',
            equipments_json TEXT DEFAULT '[]',
            setup_date TEXT DEFAULT '',
            history_note TEXT DEFAULT '',
            xml_content TEXT DEFAULT '',
            description TEXT DEFAULT '',
            created_at TEXT DEFAULT '',
            updated_at TEXT DEFAULT ''
        );

        CREATE TABLE IF NOT EXISTS recipe_links (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            vision_id INTEGER NOT NULL,
            handler_id INTEGER NOT NULL,
            chain_order INTEGER DEFAULT 1,
            note TEXT DEFAULT '',
            created_at TEXT DEFAULT '',
            FOREIGN KEY(vision_id) REFERENCES recipes(id) ON DELETE CASCADE,
            FOREIGN KEY(handler_id) REFERENCES recipes(id) ON DELETE CASCADE,
            UNIQUE(vision_id, handler_id)
        );

        CREATE TABLE IF NOT EXISTS recipe_images (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipe_id INTEGER NOT NULL,
            file_name TEXT NOT NULL,
            file_path TEXT NOT NULL,
            caption TEXT DEFAULT '',
            created_at TEXT DEFAULT '',
            FOREIGN KEY(recipe_id) REFERENCES recipes(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS recipe_audit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            recipe_id INTEGER,
            recipe_name TEXT DEFAULT '',
            action TEXT NOT NULL,
            detail TEXT DEFAULT '',
            actor TEXT DEFAULT '유철형',
            created_at TEXT DEFAULT ''
        );
        """)

        for col, cdef in [
            ("next_action", "TEXT DEFAULT ''"),
            ("follow_up_date", "TEXT DEFAULT ''"),
            ("is_unassigned", "INTEGER DEFAULT 0"),
            ("work_type", "TEXT DEFAULT '일반/단독 실행'"),
            ("parent_id", "INTEGER"),
            ("requester_dept", "TEXT DEFAULT ''"),
            ("requester", "TEXT DEFAULT ''"),
            ("assignee", "TEXT DEFAULT '유철형'"),
            ("lot_id", "TEXT DEFAULT ''"),
            ("recipe_id", "TEXT DEFAULT ''"),
            ("product", "TEXT DEFAULT ''"),
            ("step", "TEXT DEFAULT ''"),
            ("equipment", "TEXT DEFAULT ''"),
            ("sort_order", "INTEGER DEFAULT 0"),
        ]:
            _ensure_column(conn, "todos", col, cdef)

        for col, cdef in [
            ("products_json", "TEXT DEFAULT '[]'"),
            ("equipments_json", "TEXT DEFAULT '[]'"),
            ("setup_date", "TEXT DEFAULT ''"),
            ("history_note", "TEXT DEFAULT ''"),
            ("updated_at", "TEXT DEFAULT ''"),
        ]:
            _ensure_column(conn, "recipes", col, cdef)

        big_ids = set(
            r["id"] for r in conn.execute("SELECT id FROM todos WHERE work_type LIKE '%프로젝트%' OR work_type LIKE '%큰 납기%'").fetchall()
        )
        conn.execute("UPDATE todos SET parent_id = NULL WHERE (work_type LIKE '%프로젝트%' OR work_type LIKE '%큰 납기%') AND parent_id IS NOT NULL")
        if big_ids:
            placeholders = ",".join("?" for _ in big_ids)
            conn.execute(f"UPDATE todos SET parent_id = NULL WHERE parent_id IS NOT NULL AND parent_id NOT IN ({placeholders})", tuple(big_ids))
        else:
            conn.execute("UPDATE todos SET parent_id = NULL WHERE parent_id IS NOT NULL")

        for r in conn.execute("SELECT id, product, products_json, equipment, equipments_json, setup_date, created_at FROM recipes").fetchall():
            eq_list = split_csv_items(r["equipments_json"]) or split_csv_items(r["equipment"])
            prod_list = split_csv_items(r["products_json"]) or split_csv_items(r["product"])
            setup_dt = r["setup_date"] or (str(r["created_at"])[:10] if r["created_at"] else today_kst_str())
            conn.execute(
                """UPDATE recipes
                   SET equipment = ?, equipments_json = ?, product = ?, products_json = ?, setup_date = ?
                   WHERE id = ?""",
                (join_csv_items(eq_list), json.dumps(eq_list, ensure_ascii=False), join_csv_items(prod_list), json.dumps(prod_list, ensure_ascii=False), setup_dt, r["id"]),
            )

        _seed_master_if_empty(conn)
        _seed_sample_if_empty(conn)
        conn.commit()
    finally:
        conn.close()


def _seed_master_if_empty(conn):
    if conn.execute("SELECT COUNT(*) AS c FROM master_data").fetchone()["c"] > 0:
        return
    now_s = now_kst_str()
    seeds = [
        ("Equipment", "EQP-01", "EQP-01", "핸들러/비전 1호기 (Main Line A)"),
        ("Equipment", "EQP-02", "EQP-02", "핸들러/비전 2호기 (Main Line A)"),
        ("Equipment", "EQP-03", "EQP-03", "핸들러/비전 3호기 (Main Line B)"),
        ("Equipment", "EQP-04", "EQP-04", "핸들러/비전 4호기 (Main Line B)"),
        ("Equipment", "EQP-05", "EQP-05", "핸들러/비전 5호기 (NPI/평가 전용)"),
        ("Equipment", "EQP-06", "EQP-06", "핸들러/비전 6호기 (고속 외관검사)"),
        ("Product", "PROD_ALPHA", "PROD_ALPHA", "알파 패키지 제품군 (BGA 12x12)"),
        ("Product", "PROD_BETA", "PROD_BETA", "베타 패키지 제품군 (QFN 8x8)"),
        ("Product", "PROD_GAMMA", "PROD_GAMMA", "감마 패키지 제품군 (FCBGA 25x25)"),
        ("Product", "PROD_DELTA", "PROD_DELTA", "델타 신규 패키지 (WLCSP 6x6)"),
        ("Product", "PROD_OMEGA", "PROD_OMEGA", "오메가 차세대 모듈 (SiP 15x15)"),
        ("Step", "Step01_Align", "Step01_Align", "초기 프리얼라인 및 피듀셜 마크 인식"),
        ("Step", "Step02_Inspect", "Step02_Inspect", "외관/치수 정밀 비전 검사"),
        ("Step", "Step03_BallCheck", "Step03_BallCheck", "솔더볼 결손/브릿지/코플래너리티 검사"),
        ("Step", "Step04_OCR_Mark", "Step04_OCR_Mark", "레이저 마킹 OCR 및 2D 바코드 판독"),
        ("Step", "Step05_SortUnload", "Step05_SortUnload", "양불 판정 트레이 분류 및 언로딩"),
        ("Department", "비전기술팀", "비전기술팀", "비전 레시피 및 광학/조명 세팅"),
        ("Department", "설비기술팀", "설비기술팀", "핸들러 설비 셋업 및 모션/진공 튜닝"),
        ("Department", "양산기술팀", "양산기술팀", "양산 라인 횡전개 이관 및 Lot 관리"),
        ("Department", "품질보증팀", "품질보증팀", "고객사 신뢰성 및 불량 유출 검증"),
        ("Department", "NPI개발팀", "NPI개발팀", "신제품 초기 셋업 및 공정 조건 확립"),
        ("Assignee", "유철형", "유철형", "메인 비전/핸들러 담당 엔지니어"),
        ("Assignee", "김민수", "김민수", "비전 광학/알고리즘 담당"),
        ("Assignee", "박지훈", "박지훈", "핸들러 설비 셋업 담당"),
        ("Assignee", "이수진", "이수진", "양산 Lot 및 횡전개 지원"),
    ]
    for cat, code, name, desc in seeds:
        conn.execute(
            "INSERT OR IGNORE INTO master_data (category, code, name, description, active, created_at) VALUES (?, ?, ?, ?, 1, ?)",
            (cat, code, name, desc, now_s),
        )


def _seed_sample_if_empty(conn):
    now_s = now_kst_str()
    base_dt = datetime.now(KST)
    today_s = base_dt.strftime("%Y-%m-%d")
    ymd_s = base_dt.strftime("%Y%m%d")

    def _day_offset(days):
        return (base_dt + timedelta(days=days)).strftime("%Y-%m-%d")

    if conn.execute("SELECT COUNT(*) AS c FROM recipes").fetchone()["c"] == 0:
        sample_recipes = [
            (
                "VISION",
                "VIS_ALIGN_STD",
                f"v.{ymd_s}_1",
                ["PROD_ALPHA", "PROD_BETA"],
                "Step01_Align",
                ["EQP-01", "EQP-02", "EQP-03"],
                _day_offset(-5),
                "공용 프리얼라인 기준 레시피 확정",
                """<Recipe>
  <Threshold note="피듀셜 이진화 임계값">128</Threshold>
  <ExposureUs note="링 조명 노출 시간(us)">450</ExposureUs>
  <MinScore note="패턴 매칭 최소 점수(%)">85</MinScore>
  <RetryCount note="얼라인 재시도 횟수">2</RetryCount>
</Recipe>""",
                "PROD_ALPHA, PROD_BETA 공용 표준 비전 얼라인 레시피",
            ),
            (
                "VISION",
                "VIS_BALL_3D_FINE",
                f"v.{ymd_s}_1",
                ["PROD_GAMMA", "PROD_OMEGA"],
                "Step03_BallCheck",
                ["EQP-03", "EQP-04", "EQP-06"],
                _day_offset(-2),
                "대형 패키지 솔더볼 높이/결손 정밀 검사 적용",
                """<Recipe>
  <BallDiameterUm note="기준 솔더볼 직경(um)">320</BallDiameterUm>
  <CoplanarityTolUm note="평탄도 허용 공차(um)">25</CoplanarityTolUm>
  <MissingThreshold note="결손 판정 밝기 임계값">95</MissingThreshold>
  <SideLightLevel note="측면 조명 광량(0~255)">180</SideLightLevel>
</Recipe>""",
                "FCBGA/SiP 제품군 솔더볼 3D/2D 복합 검사 비전 레시피",
            ),
            (
                "VISION",
                "VIS_OCR_MARK_V2",
                f"v.{ymd_s}_1",
                ["PROD_ALPHA", "PROD_BETA", "PROD_DELTA"],
                "Step04_OCR_Mark",
                ["EQP-01", "EQP-02", "EQP-05"],
                _day_offset(-1),
                "레이저 마킹 대비 개선 필터 추가",
                """<Recipe>
  <OcrConfidence note="문자 판독 최소 신뢰도(%)">90</OcrConfidence>
  <ContrastGain note="영상 대비 증폭 계수">1.35</ContrastGain>
  <RoiMarginPx note="문자 영역 탐색 여유(px)">18</RoiMarginPx>
</Recipe>""",
                "상면 레이저 마킹 Lot 코드 및 2D 매트릭스 판독용 레시피",
            ),
            (
                "VISION",
                "VIS_NPI_DELTA_EDGE",
                f"v.{ymd_s}_1",
                ["PROD_DELTA"],
                "Step02_Inspect",
                ["EQP-05"],
                today_s,
                "NPI 신규 WLCSP 치핑 검출 감도 상향",
                """<Recipe>
  <EdgeChipLimitUm note="외곽 치핑 허용 한계(um)">35</EdgeChipLimitUm>
  <CrackSensitivity note="미세 크랙 검출 민감도(1~10)">8</CrackSensitivity>
  <CoaxialLight note="동축 조명 밝기">210</CoaxialLight>
</Recipe>""",
                "PROD_DELTA 신규 제품 NPI 평가 전용 외관 비전 레시피",
            ),
            (
                "HANDLER",
                "HDL_MAIN_A01",
                f"v.{ymd_s}_1",
                ["PROD_ALPHA", "PROD_BETA"],
                "Step01_Align",
                ["EQP-01", "EQP-02"],
                _day_offset(-4),
                "EQP-01, 02 양산 라인 기본 구동 셋업 완료",
                """<Recipe>
  <PickerSpeedMmS note="피커 이송 속도(mm/s)">650</PickerSpeedMmS>
  <VacuumOnDelayMs note="진공 흡착 안정화 대기(ms)">40</VacuumOnDelayMs>
  <PlaceForceGf note="안착 가압력(gf)">55</PlaceForceGf>
  <VisionTriggerMode note="비전 트리거 방식">FLY_CAPTURE</VisionTriggerMode>
</Recipe>""",
                "1~2호기 표준 핸들러 구동 및 비전 연동 메인 레시피",
            ),
            (
                "HANDLER",
                "HDL_LARGE_PKG_B02",
                f"v.{ymd_s}_1",
                ["PROD_GAMMA", "PROD_OMEGA"],
                "Step03_BallCheck",
                ["EQP-03", "EQP-04", "EQP-06"],
                _day_offset(-2),
                "대형 패키지 노즐 교체 및 감속 프로파일 적용",
                """<Recipe>
  <PickerSpeedMmS note="피커 이송 속도(mm/s)">480</PickerSpeedMmS>
  <VacuumPressureKpa note="흡착 진공 기준 압력(kPa)">-72</VacuumPressureKpa>
  <Thickness note="패키지 기준 두께(mm)">1.45</Thickness>
  <TrayPitchMm note="트레이 포켓 피치(mm)">32.0</TrayPitchMm>
</Recipe>""",
                "대형 패키지(GAMMA, OMEGA) 전용 핸들러 이송/검사 레시피",
            ),
            (
                "HANDLER",
                "HDL_NPI_DELTA_01",
                f"v.{ymd_s}_1",
                ["PROD_DELTA"],
                "Step02_Inspect",
                ["EQP-05"],
                today_s,
                "5호기 NPI 평가용 저압 흡착 셋업",
                """<Recipe>
  <PickerSpeedMmS note="저진동 이송 속도(mm/s)">380</PickerSpeedMmS>
  <VacuumPressureKpa note="초박형 칩 저압 진공(kPa)">-48</VacuumPressureKpa>
  <Thickness note="WLCSP 칩 두께(mm)">0.32</Thickness>
  <BlowOffMs note="해제 블로우 시간(ms)">25</BlowOffMs>
</Recipe>""",
                "PROD_DELTA 초박형 패키지 손상 방지용 NPI 핸들러 레시피",
            ),
        ]

        rec_id_by_name = {}
        for rtype, rname, rver, prods, step, eqs, setup_dt, hnote, xml_c, desc in sample_recipes:
            conn.execute(
                """INSERT INTO recipes
                   (recipe_type, name, version, product, products_json, step, equipment, equipments_json, setup_date, history_note, xml_content, description, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    rtype,
                    rname,
                    rver,
                    join_csv_items(prods),
                    json.dumps(prods, ensure_ascii=False),
                    step,
                    join_csv_items(eqs),
                    json.dumps(eqs, ensure_ascii=False),
                    setup_dt,
                    hnote,
                    xml_c,
                    desc,
                    now_s,
                    now_s,
                ),
            )
            rid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
            rec_id_by_name[rname] = rid
            conn.execute(
                "INSERT INTO recipe_audit_logs (recipe_id, recipe_name, action, detail, actor, created_at) VALUES (?, ?, '등록', ?, '유철형', ?)",
                (rid, rname, f"초기 샘플 등록 | 설비: {join_csv_items(eqs)} | Product: {join_csv_items(prods)} | {hnote}", now_s),
            )

        link_pairs = [
            ("VIS_ALIGN_STD", "HDL_MAIN_A01", 1, "기본 얼라인 비전 연동"),
            ("VIS_OCR_MARK_V2", "HDL_MAIN_A01", 2, "얼라인 후 OCR 마킹 연속 검사"),
            ("VIS_BALL_3D_FINE", "HDL_LARGE_PKG_B02", 1, "대형 패키지 솔더볼 3D 검사 연동"),
            ("VIS_NPI_DELTA_EDGE", "HDL_NPI_DELTA_01", 1, "NPI 5호기 외관 치핑 검사 연동"),
            ("VIS_OCR_MARK_V2", "HDL_NPI_DELTA_01", 2, "NPI 5호기 마킹 판독 연동"),
        ]
        for vname, hname, order_idx, lnote in link_pairs:
            vid = rec_id_by_name.get(vname)
            hid = rec_id_by_name.get(hname)
            if vid and hid:
                conn.execute(
                    "INSERT OR IGNORE INTO recipe_links (vision_id, handler_id, chain_order, note, created_at) VALUES (?, ?, ?, ?, ?)",
                    (vid, hid, order_idx, lnote, now_s),
                )

    if conn.execute("SELECT COUNT(*) AS c FROM todos").fetchone()["c"] == 0:
        conn.execute(
            """INSERT INTO todos
               (title, detail, next_action, follow_up_date, is_unassigned, work_type, parent_id, requester_dept, requester, assignee, lot_id, recipe_id, product, step, equipment, due_date, priority, status, sort_order, created_at, updated_at)
               VALUES (?, ?, ?, ?, 0, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)""",
            (
                "[프로젝트] EQP-01~04 양산 라인 레시피 통합 셋업 및 횡전개",
                "1~2호기 표준 얼라인(VIS_ALIGN_STD / HDL_MAIN_A01) 및 3~4호기 대형 패키지 레시피 양산 안정화 프로젝트",
                "호기별 조명 광량 편차 보정 결과 취합",
                _day_offset(1),
                "프로젝트/큰 납기",
                "양산기술팀",
                "최팀장",
                "유철형",
                "LOT-2611A",
                "HDL_MAIN_A01",
                "PROD_ALPHA, PROD_BETA",
                "Step01_Align",
                "EQP-01, EQP-02, EQP-03, EQP-04",
                _day_offset(5),
                "긴급",
                "진행중",
                now_s,
                now_s,
            ),
        )
        proj1_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        proj1_children = [
            (
                "EQP-01, 02 얼라인 Threshold 128 기준 재현성 검증",
                "100회 연속 픽앤플레이스 후 위치 오차 +-15um 이내 확인",
                "EQP-01 로그 파일 추출 후 Diff 비교",
                today_s,
                "비전기술팀",
                "김민수",
                "유철형",
                "LOT-2611A",
                "VIS_ALIGN_STD",
                "PROD_ALPHA, PROD_BETA",
                "Step01_Align",
                "EQP-01, EQP-02",
                _day_offset(1),
                "긴급",
                "진행중",
                2,
            ),
            (
                "EQP-02 진공 흡착 지연시간(40ms) 튜닝 및 낙하율 점검",
                "고속 이송(650mm/s) 구간 흡착 에러 0건 달성 확인",
                "설비기술팀 박지훈 책임과 현장 테스트 진행",
                _day_offset(2),
                "설비기술팀",
                "박지훈",
                "박지훈",
                "LOT-2611B",
                "HDL_MAIN_A01",
                "PROD_ALPHA, PROD_BETA",
                "Step01_Align",
                "EQP-02",
                _day_offset(3),
                "보통",
                "미완료",
                3,
            ),
            (
                "EQP-03, 04 솔더볼 3D 검사 레시피(VIS_BALL_3D_FINE) 이관",
                "대형 패키지(PROD_GAMMA) 전환 호기 대상 파라미터 적용",
                "측면 조명 광량 180 기준 골든 샘플 스캔",
                _day_offset(3),
                "비전기술팀",
                "김민수",
                "유철형",
                "LOT-2611C",
                "VIS_BALL_3D_FINE",
                "PROD_GAMMA",
                "Step03_BallCheck",
                "EQP-03, EQP-04",
                _day_offset(4),
                "보통",
                "미완료",
                4,
            ),
        ]

        for ch in proj1_children:
            conn.execute(
                """INSERT INTO todos
                   (title, detail, next_action, follow_up_date, is_unassigned, work_type, parent_id, requester_dept, requester, assignee, lot_id, recipe_id, product, step, equipment, due_date, priority, status, sort_order, created_at, updated_at)
                   VALUES (?, ?, ?, ?, 0, '일반/단독 실행', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (ch[0], ch[1], ch[2], ch[3], proj1_id, ch[4], ch[5], ch[6], ch[7], ch[8], ch[9], ch[10], ch[11], ch[12], ch[13], ch[14], ch[15], now_s, now_s),
            )

        conn.execute(
            """INSERT INTO todos
               (title, detail, next_action, follow_up_date, is_unassigned, work_type, parent_id, requester_dept, requester, assignee, lot_id, recipe_id, product, step, equipment, due_date, priority, status, sort_order, created_at, updated_at)
               VALUES (?, ?, ?, ?, 0, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5, ?, ?)""",
            (
                "[프로젝트] 신규 제품 PROD_DELTA NPI 5호기 공정 셋업",
                "초박형 WLCSP(0.32mm) 칩 크랙 방지 핸들러 조건 및 외관 치핑 비전 레시피 확립",
                "NPI 초도 샘플 50ea 평가 결과 리뷰",
                today_s,
                "프로젝트/큰 납기",
                "NPI개발팀",
                "정수현",
                "유철형",
                "LOT-NPI-01",
                "HDL_NPI_DELTA_01",
                "PROD_DELTA",
                "Step02_Inspect",
                "EQP-05",
                _day_offset(2),
                "긴급",
                "진행중",
                now_s,
                now_s,
            ),
        )
        proj2_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        proj2_children = [
            (
                "EQP-05 저압 흡착(-48kPa) 노즐 팁 손상 여부 현미경 확인",
                "초박형 칩 백사이드 스크래치 발생 여부 전수 점검",
                "저압 레귤레이터 압력 로그 캡처 첨부",
                today_s,
                "설비기술팀",
                "박지훈",
                "박지훈",
                "LOT-NPI-01",
                "HDL_NPI_DELTA_01",
                "PROD_DELTA",
                "Step02_Inspect",
                "EQP-05",
                today_s,
                "긴급",
                "완료",
                6,
            ),
            (
                "VIS_NPI_DELTA_EDGE 외곽 치핑 검출 과검률 1% 미만 튜닝",
                "동축 조명 밝기 210 조건에서 미세 치핑 35um 경계값 최적화",
                "불량 샘플 10ea 반복 테스트 실행",
                _day_offset(1),
                "비전기술팀",
                "김민수",
                "유철형",
                "LOT-NPI-02",
                "VIS_NPI_DELTA_EDGE",
                "PROD_DELTA",
                "Step02_Inspect",
                "EQP-05",
                _day_offset(1),
                "긴급",
                "진행중",
                7,
            ),
            (
                "PROD_DELTA 레이저 마킹 OCR 판독률 검증 (Step04)",
                "VIS_OCR_MARK_V2 연동 시 문자 오인식 발생 여부 확인",
                "마킹 각도 90도 회전 샘플 판독 테스트",
                _day_offset(2),
                "품질보증팀",
                "한지민",
                "이수진",
                "LOT-NPI-02",
                "VIS_OCR_MARK_V2",
                "PROD_DELTA",
                "Step04_OCR_Mark",
                "EQP-05",
                _day_offset(2),
                "보통",
                "미완료",
                8,
            ),
        ]

        for ch in proj2_children:
            conn.execute(
                """INSERT INTO todos
                   (title, detail, next_action, follow_up_date, is_unassigned, work_type, parent_id, requester_dept, requester, assignee, lot_id, recipe_id, product, step, equipment, due_date, priority, status, sort_order, created_at, updated_at)
                   VALUES (?, ?, ?, ?, 0, '일반/단독 실행', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (ch[0], ch[1], ch[2], ch[3], proj2_id, ch[4], ch[5], ch[6], ch[7], ch[8], ch[9], ch[10], ch[11], ch[12], ch[13], ch[14], ch[15], now_s, now_s),
            )

        standalone_todos = [
            (
                "EQP-06 고속 외관검사기 조도 센서 캘리브레이션 주기 점검",
                "월간 정기 광량 캘리브레이션 결과서 작성 및 기준값 갱신",
                "EQP-06 표준 백색판 조도 측정",
                _day_offset(-1),
                0,
                "비전기술팀",
                "김민수",
                "유철형",
                "LOT-2610Z",
                "VIS_BALL_3D_FINE",
                "PROD_OMEGA",
                "Step03_BallCheck",
                "EQP-06",
                _day_offset(-1),
                "긴급",
                "미완료",
                9,
            ),
            (
                "품질보증팀 요청 - PROD_GAMMA 출하 Lot 비전 이미지 백업",
                "고객사 감사 대응용 최근 2주간 NG/OK 이미지 아카이빙",
                "공유 드라이브 백업 폴더 경로 확인",
                _day_offset(3),
                0,
                "품질보증팀",
                "한지민",
                "이수진",
                "LOT-2611G",
                "HDL_LARGE_PKG_B02",
                "PROD_GAMMA",
                "Step05_SortUnload",
                "EQP-03, EQP-04",
                _day_offset(4),
                "보통",
                "미완료",
                10,
            ),
            (
                "차세대 SiP 모듈(PROD_OMEGA) 신규 조명 브라켓 검토",
                "기구 설계안 확정 후 일정을 배정할 예비 검토 건",
                "기구팀 3D 도면 수령 대기",
                "",
                1,
                "NPI개발팀",
                "정수현",
                "유철형",
                "",
                "HDL_LARGE_PKG_B02",
                "PROD_OMEGA",
                "Step02_Inspect",
                "EQP-06",
                "",
                "낮음",
                "미완료",
                11,
            ),
        ]

        for st_item in standalone_todos:
            conn.execute(
                """INSERT INTO todos
                   (title, detail, next_action, follow_up_date, is_unassigned, work_type, parent_id, requester_dept, requester, assignee, lot_id, recipe_id, product, step, equipment, due_date, priority, status, sort_order, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, '일반/단독 실행', NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (
                    st_item[0], st_item[1], st_item[2], st_item[3], st_item[4],
                    st_item[5], st_item[6], st_item[7], st_item[8], st_item[9],
                    st_item[10], st_item[11], st_item[12], st_item[13], st_item[14],
                    st_item[15], st_item[16], now_s, now_s,
                ),
            )


def ensure_master_items(category, items):
    parsed = split_csv_items(items)
    if not parsed:
        return []
    conn = get_conn()
    try:
        now_s = now_kst_str()
        for it in parsed:
            conn.execute(
                """INSERT INTO master_data (category, code, name, description, active, created_at)
                   VALUES (?, ?, ?, '자동 추가됨', 1, ?)
                   ON CONFLICT(category, code) DO UPDATE SET name = excluded.name, active = 1""",
                (category, it, it, now_s),
            )
        conn.commit()
        return parsed
    finally:
        conn.close()


def get_master_options(category):
    conn = get_conn()
    try:
        rows = conn.execute("SELECT code, name FROM master_data WHERE category = ? AND active = 1 ORDER BY name ASC", (category,)).fetchall()
        vals, seen = [], set()
        for r in rows:
            for c in (r["name"], r["code"]):
                s = str(c or "").strip()
                if s and s.lower() not in seen:
                    seen.add(s.lower())
                    vals.append(s)
        return vals
    finally:
        conn.close()


def get_all_master():
    conn = get_conn()
    try:
        rows = conn.execute("SELECT id, category, code, name, description, active, created_at FROM master_data ORDER BY category ASC, name ASC").fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def _save_base64_image(b64_str, folder, prefix):
    if not b64_str:
        return None
    raw_b64 = b64_str.split(",", 1)[1] if "," in b64_str else b64_str
    img_bytes = base64.b64decode(raw_b64)
    pil_img = Image.open(BytesIO(img_bytes)).convert("RGB")
    ensure_dirs()
    ts = datetime.now(KST).strftime("%Y%m%d_%H%M%S_%f")
    fname = f"{prefix}_{ts}.png"
    fpath = os.path.join(folder, fname)
    pil_img.save(fpath, format="PNG")
    return fname, fpath


def get_todos():
    conn = get_conn()
    try:
        rows = conn.execute("SELECT * FROM todos ORDER BY sort_order ASC, id DESC").fetchall()
        att_rows = conn.execute("SELECT id, todo_id, file_name, file_path, created_at FROM todo_attachments ORDER BY id ASC").fetchall()
        att_map = {}
        for a in att_rows:
            d_a = dict(a)
            d_a["url"] = f"/api/files/todo_attachments/{d_a['file_name']}"
            att_map.setdefault(d_a["todo_id"], []).append(d_a)
        out = []
        for r in rows:
            d = dict(r)
            d["attachments"] = att_map.get(d["id"], [])
            out.append(d)
        return out
    finally:
        conn.close()


def _is_big_task(work_type):
    wt = str(work_type or "")
    return ("프로젝트" in wt) or ("큰 납기" in wt)


def create_todo(payload):
    title = (payload.get("title") or "").strip()
    if not title:
        raise ValueError("할 일 제목을 입력해 주세요.")

    raw_wtype = (payload.get("work_type") or "일반/단독 실행").strip()
    parent_id = payload.get("parent_id")
    parent_id = int(parent_id) if parent_id not in (None, "", "null") else None

    is_big = _is_big_task(raw_wtype)
    if parent_id is not None and is_big:
        raise ValueError("큰 할 일(프로젝트/큰 납기)은 상위 큰 할 일을 지정할 수 없습니다.")

    conn = get_conn()
    try:
        if parent_id is not None:
            p_row = conn.execute("SELECT id, work_type, parent_id FROM todos WHERE id = ?", (parent_id,)).fetchone()
            if not p_row:
                raise ValueError("선택한 상위 큰 할 일을 찾을 수 없습니다.")
            if not _is_big_task(p_row["work_type"]) or p_row["parent_id"] is not None:
                raise ValueError("상위 항목은 '큰 할 일(프로젝트/큰 납기)'만 지정할 수 있습니다. 상세 할 일 밑에는 하위 항목을 둘 수 없습니다.")
            work_type = "일반/단독 실행"
        else:
            work_type = "프로젝트/큰 납기" if is_big else "일반/단독 실행"

        for cat, key in [("Department", "requester_dept"), ("Assignee", "assignee"), ("Product", "product"), ("Step", "step"), ("Equipment", "equipment")]:
            val = payload.get(key)
            if val:
                ensure_master_items(cat, val)

        now_s = now_kst_str()
        is_unassigned = 1 if payload.get("is_unassigned") else 0
        due_date = "" if is_unassigned else ((payload.get("due_date") or "").strip() or today_kst_str())
        follow_up = (payload.get("follow_up_date") or "").strip()
        min_ord = conn.execute("SELECT COALESCE(MIN(sort_order), 0) AS m FROM todos").fetchone()["m"]

        conn.execute(
            """INSERT INTO todos
               (title, detail, next_action, follow_up_date, is_unassigned, work_type, parent_id, requester_dept, requester, assignee, lot_id, recipe_id, product, step, equipment, due_date, priority, status, sort_order, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                title,
                (payload.get("detail") or "").strip(),
                (payload.get("next_action") or "").strip(),
                follow_up,
                is_unassigned,
                work_type,
                parent_id,
                (payload.get("requester_dept") or "").strip(),
                (payload.get("requester") or "").strip(),
                (payload.get("assignee") or "유철형").strip(),
                (payload.get("lot_id") or "").strip(),
                (payload.get("recipe_id") or "").strip(),
                join_csv_items(payload.get("product")),
                (payload.get("step") or "").strip(),
                join_csv_items(payload.get("equipment")),
                due_date,
                (payload.get("priority") or "보통").strip(),
                (payload.get("status") or "미완료").strip(),
                int(min_ord) - 1,
                now_s,
                now_s,
            ),
        )
        todo_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        for b64_img in (payload.get("images_base64") or []):
            saved = _save_base64_image(b64_img, ATTACHMENTS_DIR, f"todo_{todo_id}")
            if saved:
                conn.execute(
                    "INSERT INTO todo_attachments (todo_id, file_name, file_path, created_at) VALUES (?, ?, ?, ?)",
                    (todo_id, saved[0], saved[1], now_s),
                )

        conn.commit()
        return todo_id
    finally:
        conn.close()


def update_todo(todo_id, payload):
    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM todos WHERE id = ?", (int(todo_id),)).fetchone()
        if not row:
            raise ValueError("수정할 할 일을 찾을 수 없습니다.")
        cur = dict(row)

        if "title" in payload:
            t = (payload.get("title") or "").strip()
            if not t:
                raise ValueError("제목은 비워둘 수 없습니다.")
            cur["title"] = t

        for k in ["detail", "next_action", "follow_up_date", "requester_dept", "requester", "assignee", "lot_id", "recipe_id", "step", "due_date", "priority", "status"]:
            if k in payload and payload[k] is not None:
                cur[k] = str(payload[k]).strip()

        if "is_unassigned" in payload and payload["is_unassigned"] is not None:
            cur["is_unassigned"] = 1 if payload["is_unassigned"] else 0
            if cur["is_unassigned"]:
                cur["due_date"] = ""

        if "product" in payload and payload["product"] is not None:
            cur["product"] = join_csv_items(payload["product"])
            if cur["product"]:
                ensure_master_items("Product", cur["product"])

        if "equipment" in payload and payload["equipment"] is not None:
            cur["equipment"] = join_csv_items(payload["equipment"])
            if cur["equipment"]:
                ensure_master_items("Equipment", cur["equipment"])

        req_wtype = payload.get("work_type", cur["work_type"])
        req_parent = payload["parent_id"] if "parent_id" in payload else cur["parent_id"]
        req_parent = int(req_parent) if req_parent not in (None, "", "null") else None

        if req_parent is not None and req_parent == int(todo_id):
            raise ValueError("자기 자신을 상위 항목으로 지정할 수 없습니다.")

        has_children = conn.execute("SELECT COUNT(*) AS c FROM todos WHERE parent_id = ?", (int(todo_id),)).fetchone()["c"] > 0

        if _is_big_task(req_wtype):
            if req_parent is not None:
                raise ValueError("큰 할 일(프로젝트/큰 납기) 밑에는 상세 할 일만 들어갈 수 있습니다. 큰 할 일은 상위 큰 할 일을 지정할 수 없습니다.")
            cur["work_type"] = "프로젝트/큰 납기"
            cur["parent_id"] = None
        else:
            if has_children:
                raise ValueError("하위 상세 할 일이 연결된 큰 할 일은 상세 할 일로 변경할 수 없습니다.")
            if req_parent is not None:
                p_row = conn.execute("SELECT id, work_type, parent_id FROM todos WHERE id = ?", (req_parent,)).fetchone()
                if not p_row or not _is_big_task(p_row["work_type"]) or p_row["parent_id"] is not None:
                    raise ValueError("상위 항목은 '큰 할 일(프로젝트/큰 납기)'만 지정할 수 있습니다. 상세 할 일 밑에는 하위 항목을 둘 수 없습니다.")
            cur["work_type"] = "일반/단독 실행"
            cur["parent_id"] = req_parent

        now_s = now_kst_str()
        cur["updated_at"] = now_s
        conn.execute(
            """UPDATE todos
               SET title=?, detail=?, next_action=?, follow_up_date=?, is_unassigned=?, work_type=?, parent_id=?,
                   requester_dept=?, requester=?, assignee=?, lot_id=?, recipe_id=?, product=?, step=?, equipment=?,
                   due_date=?, priority=?, status=?, updated_at=?
               WHERE id=?""",
            (
                cur["title"], cur["detail"], cur["next_action"], cur["follow_up_date"], cur["is_unassigned"],
                cur["work_type"], cur["parent_id"], cur["requester_dept"], cur["requester"], cur["assignee"],
                cur["lot_id"], cur["recipe_id"], cur["product"], cur["step"], cur["equipment"],
                cur["due_date"], cur["priority"], cur["status"], cur["updated_at"], int(todo_id),
            ),
        )

        for b64_img in (payload.get("images_base64") or []):
            saved = _save_base64_image(b64_img, ATTACHMENTS_DIR, f"todo_{todo_id}")
            if saved:
                conn.execute(
                    "INSERT INTO todo_attachments (todo_id, file_name, file_path, created_at) VALUES (?, ?, ?, ?)",
                    (todo_id, saved[0], saved[1], now_s),
                )

        conn.commit()
    finally:
        conn.close()


def delete_todo(todo_id):
    conn = get_conn()
    try:
        atts = conn.execute("SELECT file_path FROM todo_attachments WHERE todo_id = ?", (int(todo_id),)).fetchall()
        for a in atts:
            if a["file_path"] and os.path.exists(a["file_path"]):
                try:
                    os.remove(a["file_path"])
                except OSError:
                    pass
        conn.execute("UPDATE todos SET parent_id = NULL WHERE parent_id = ?", (int(todo_id),))
        conn.execute("DELETE FROM todos WHERE id = ?", (int(todo_id),))
        conn.commit()
    finally:
        conn.close()


def reorder_todos(ordered_ids):
    conn = get_conn()
    try:
        for idx, tid in enumerate(ordered_ids, start=1):
            conn.execute("UPDATE todos SET sort_order = ? WHERE id = ?", (idx, int(tid)))
        conn.commit()
    finally:
        conn.close()


def get_recipes(recipe_type=None, search_query=""):
    conn = get_conn()
    try:
        sql = "SELECT * FROM recipes WHERE 1=1"
        params = []
        if recipe_type and recipe_type.upper() != "ALL":
            sql += " AND recipe_type = ?"
            params.append(recipe_type.upper())
        sql += " ORDER BY id DESC"
        rows = conn.execute(sql, params).fetchall()

        name_map = {r["id"]: f"{r['name']} ({r['version']})" for r in conn.execute("SELECT id, name, version FROM recipes").fetchall()}
        links_map = {}
        for lr in conn.execute("SELECT vision_id, handler_id, chain_order, note FROM recipe_links ORDER BY chain_order ASC, id ASC").fetchall():
            vid, hid = lr["vision_id"], lr["handler_id"]
            links_map.setdefault(vid, []).append({"handler_id": hid, "handler_name": name_map.get(hid, f"Handler#{hid}")})
            links_map.setdefault(hid, []).append({"vision_id": vid, "vision_name": name_map.get(vid, f"Vision#{vid}")})

        imgs_map = {}
        for ir in conn.execute("SELECT id, recipe_id, file_name, file_path, caption, created_at FROM recipe_images ORDER BY id ASC").fetchall():
            d_im = dict(ir)
            d_im["url"] = f"/api/files/recipe_images/{d_im['file_name']}"
            imgs_map.setdefault(d_im["recipe_id"], []).append(d_im)

        out = []
        q = (search_query or "").strip().lower()
        for r in rows:
            d = dict(r)
            eq_list = split_csv_items(d.get("equipments_json")) or split_csv_items(d.get("equipment"))
            prod_list = split_csv_items(d.get("products_json")) or split_csv_items(d.get("product"))
            d["equipments"] = eq_list
            d["equipment"] = join_csv_items(eq_list)
            d["products"] = prod_list
            d["product"] = join_csv_items(prod_list)
            raw_sd = str(d.get("setup_date") or "").strip()
            if raw_sd in ("미상", "UNKNOWN", "알 수 없음"):
                d["setup_date"] = "미상"
                d["setup_date_unknown"] = True
            else:
                d["setup_date"] = raw_sd or (str(d.get("created_at") or "")[:10])
                d["setup_date_unknown"] = False
            d["linked_handlers"] = links_map.get(d["id"], []) if d["recipe_type"] == "VISION" else []
            d["linked_visions"] = links_map.get(d["id"], []) if d["recipe_type"] == "HANDLER" else []
            d["images"] = imgs_map.get(d["id"], [])

            if q:
                blob = " ".join([
                    d.get("name", ""), d.get("version", ""), d.get("product", ""),
                    d.get("step", ""), d.get("equipment", ""), d.get("setup_date", ""),
                    d.get("history_note", ""), d.get("description", ""), d.get("xml_content", ""),
                    " ".join(x.get("handler_name", "") for x in d["linked_handlers"]),
                    " ".join(x.get("vision_name", "") for x in d["linked_visions"]),
                ]).lower()
                if q not in blob:
                    continue
            out.append(d)
        return out
    finally:
        conn.close()


def create_recipe(payload):
    name = (payload.get("name") or "").strip()
    if not name:
        raise ValueError("레시피 명칭을 입력해 주세요.")
    rtype = (payload.get("recipe_type") or "HANDLER").strip().upper()
    if rtype not in ("HANDLER", "VISION"):
        rtype = "HANDLER"

    eq_list = ensure_master_items("Equipment", payload.get("equipments"))
    prod_list = ensure_master_items("Product", payload.get("products"))
    step = (payload.get("step") or "").strip()
    if step:
        ensure_master_items("Step", [step])

    eq_str = join_csv_items(eq_list)
    prod_str = join_csv_items(prod_list)
    setup_unknown = bool(payload.get("setup_date_unknown")) or (str(payload.get("setup_date") or "").strip() in ("미상", "UNKNOWN", "알 수 없음"))
    setup_dt = "미상" if setup_unknown else ((payload.get("setup_date") or "").strip() or today_kst_str())
    hist_note = (payload.get("history_note") or "").strip()
    now_s = now_kst_str()

    conn = get_conn()
    try:
        conn.execute(
            """INSERT INTO recipes
               (recipe_type, name, version, product, products_json, step, equipment, equipments_json, setup_date, history_note, xml_content, description, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                rtype, name, (payload.get("version") or "v2.7.11-Local").strip(),
                prod_str, json.dumps(prod_list, ensure_ascii=False),
                step, eq_str, json.dumps(eq_list, ensure_ascii=False),
                setup_dt, hist_note, payload.get("xml_content") or "",
                (payload.get("description") or "").strip(), now_s, now_s,
            ),
        )
        rid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        for vid in (payload.get("linked_vision_ids") or []):
            if vid:
                conn.execute("INSERT OR IGNORE INTO recipe_links (vision_id, handler_id, chain_order, note, created_at) VALUES (?, ?, 1, '', ?)", (int(vid), int(rid), now_s))
        for hid in (payload.get("linked_handler_ids") or []):
            if hid:
                conn.execute("INSERT OR IGNORE INTO recipe_links (vision_id, handler_id, chain_order, note, created_at) VALUES (?, ?, 1, '', ?)", (int(rid), int(hid), now_s))

        for b64_img in (payload.get("images_base64") or []):
            saved = _save_base64_image(b64_img, RECIPE_IMAGES_DIR, f"recipe_{rid}")
            if saved:
                conn.execute("INSERT INTO recipe_images (recipe_id, file_name, file_path, caption, created_at) VALUES (?, ?, ?, '', ?)", (rid, saved[0], saved[1], now_s))

        detail = f"유형: {rtype} | 설비({len(eq_list)}대): {eq_str or '-'} | Product({len(prod_list)}개): {prod_str or '-'} | 셋업일: {setup_dt}" + (f" | {hist_note}" if hist_note else "")
        conn.execute("INSERT INTO recipe_audit_logs (recipe_id, recipe_name, action, detail, actor, created_at) VALUES (?, ?, '등록', ?, '유철형', ?)", (rid, name, detail, now_s))
        conn.commit()
        return rid
    finally:
        conn.close()


def update_recipe(recipe_id, payload):
    name = (payload.get("name") or "").strip()
    if not name:
        raise ValueError("레시피 명칭을 입력해 주세요.")

    eq_list = ensure_master_items("Equipment", payload.get("equipments"))
    prod_list = ensure_master_items("Product", payload.get("products"))
    step = (payload.get("step") or "").strip()
    if step:
        ensure_master_items("Step", [step])

    eq_str = join_csv_items(eq_list)
    prod_str = join_csv_items(prod_list)
    setup_unknown = bool(payload.get("setup_date_unknown")) or (str(payload.get("setup_date") or "").strip() in ("미상", "UNKNOWN", "알 수 없음"))
    setup_dt = "미상" if setup_unknown else ((payload.get("setup_date") or "").strip() or today_kst_str())
    hist_note = (payload.get("history_note") or "").strip()
    now_s = now_kst_str()

    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM recipes WHERE id = ?", (int(recipe_id),)).fetchone()
        if not row:
            raise ValueError("수정할 레시피를 찾을 수 없습니다.")
        prev = dict(row)
        rtype = prev["recipe_type"]

        conn.execute(
            """UPDATE recipes
               SET name=?, version=?, product=?, products_json=?, step=?, equipment=?, equipments_json=?,
                   setup_date=?, history_note=?, xml_content=?, description=?, updated_at=?
               WHERE id=?""",
            (
                name, (payload.get("version") or "v2.7.11-Local").strip(),
                prod_str, json.dumps(prod_list, ensure_ascii=False),
                step, eq_str, json.dumps(eq_list, ensure_ascii=False),
                setup_dt, hist_note, payload.get("xml_content") or "",
                (payload.get("description") or "").strip(), now_s, int(recipe_id),
            ),
        )

        if rtype == "HANDLER" and "linked_vision_ids" in payload and payload["linked_vision_ids"] is not None:
            conn.execute("DELETE FROM recipe_links WHERE handler_id = ?", (int(recipe_id),))
            for vid in payload["linked_vision_ids"]:
                if vid:
                    conn.execute("INSERT OR IGNORE INTO recipe_links (vision_id, handler_id, chain_order, note, created_at) VALUES (?, ?, 1, '', ?)", (int(vid), int(recipe_id), now_s))
        elif rtype == "VISION" and "linked_handler_ids" in payload and payload["linked_handler_ids"] is not None:
            conn.execute("DELETE FROM recipe_links WHERE vision_id = ?", (int(recipe_id),))
            for hid in payload["linked_handler_ids"]:
                if hid:
                    conn.execute("INSERT OR IGNORE INTO recipe_links (vision_id, handler_id, chain_order, note, created_at) VALUES (?, ?, 1, '', ?)", (int(recipe_id), int(hid), now_s))

        for b64_img in (payload.get("images_base64") or []):
            saved = _save_base64_image(b64_img, RECIPE_IMAGES_DIR, f"recipe_{recipe_id}")
            if saved:
                conn.execute("INSERT INTO recipe_images (recipe_id, file_name, file_path, caption, created_at) VALUES (?, ?, ?, '', ?)", (int(recipe_id), saved[0], saved[1], now_s))

        actor = (payload.get("actor") or "").strip() or "유철형"
        changes = []
        if (prev.get("name") or "") != name:
            changes.append(f"명칭: {prev.get('name') or '-'} → {name}")
        if (prev.get("version") or "") != (payload.get("version") or "").strip():
            changes.append(f"버전: {prev.get('version') or '-'} → {(payload.get('version') or '').strip()}")
        if (prev.get("step") or "") != step:
            changes.append(f"Step: {prev.get('step') or '-'} → {step or '-'}")
        if (prev.get("equipment") or "") != eq_str:
            changes.append(f"설비: {prev.get('equipment') or '-'} → {eq_str or '-'}")
        if (prev.get("product") or "") != prod_str:
            changes.append(f"Product: {prev.get('product') or '-'} → {prod_str or '-'}")
        if (prev.get("setup_date") or "") != setup_dt:
            changes.append(f"셋업일: {prev.get('setup_date') or '-'} → {setup_dt}")
        if (prev.get("description") or "").strip() != (payload.get("description") or "").strip():
            changes.append("설명 변경")
        if (prev.get("xml_content") or "").strip() != (payload.get("xml_content") or "").strip():
            changes.append("파라미터 설정표 변경")
        if payload.get("images_base64"):
            changes.append(f"이미지 {len(payload.get('images_base64'))}건 추가")

        summary_parts = []
        if hist_note:
            summary_parts.append(hist_note)
        if changes:
            summary_parts.append("변경항목: " + ", ".join(changes))
        if not summary_parts:
            summary_parts.append(f"설비: {eq_str or '-'} | Product: {prod_str or '-'}")

        detail = " / ".join(summary_parts)
        conn.execute(
            "INSERT INTO recipe_audit_logs (recipe_id, recipe_name, action, detail, actor, created_at) VALUES (?, ?, '수정', ?, ?, ?)",
            (int(recipe_id), name, detail, actor, now_s),
        )
        conn.commit()
    finally:
        conn.close()


def add_recipe_history_entry(recipe_id, detail, actor="유철형", created_at=""):
    detail_txt = (detail or "").strip()
    if not detail_txt:
        raise ValueError("이력 내용을 입력해 주세요.")
    actor_txt = (actor or "").strip() or "유철형"
    ts_txt = (created_at or "").strip() or now_kst_str()
    conn = get_conn()
    try:
        row = conn.execute("SELECT id, name FROM recipes WHERE id = ?", (int(recipe_id),)).fetchone()
        if not row:
            raise ValueError("대상 레시피를 찾을 수 없습니다.")
        conn.execute(
            "INSERT INTO recipe_audit_logs (recipe_id, recipe_name, action, detail, actor, created_at) VALUES (?, ?, '이력기록', ?, ?, ?)",
            (int(recipe_id), row["name"], detail_txt, actor_txt, ts_txt),
        )
        conn.commit()
        return {"ok": True}
    finally:
        conn.close()


def delete_recipe(recipe_id):
    conn = get_conn()
    try:
        row = conn.execute("SELECT name, recipe_type FROM recipes WHERE id = ?", (int(recipe_id),)).fetchone()
        if not row:
            return
        for im in conn.execute("SELECT file_path FROM recipe_images WHERE recipe_id = ?", (int(recipe_id),)).fetchall():
            if im["file_path"] and os.path.exists(im["file_path"]):
                try:
                    os.remove(im["file_path"])
                except OSError:
                    pass
        conn.execute("DELETE FROM recipes WHERE id = ?", (int(recipe_id),))
        conn.execute("INSERT INTO recipe_audit_logs (recipe_id, recipe_name, action, detail, actor, created_at) VALUES (NULL, ?, '삭제', ?, '유철형', ?)", (row["name"], f"{row['recipe_type']} 삭제됨", now_kst_str()))
        conn.commit()
    finally:
        conn.close()


def get_audit_logs(limit=100):
    conn = get_conn()
    try:
        rows = conn.execute("SELECT id, recipe_id, recipe_name, action, detail, actor, created_at FROM recipe_audit_logs ORDER BY id DESC LIMIT ?", (int(limit),)).fetchall()
        return [dict(r) for r in rows]
    finally:
        conn.close()


def scan_folder_diff(src_dir, dst_dir):
    def _walk(base):
        p = (base or "").strip()
        if not p or not os.path.isdir(p):
            return None
        res = {}
        for root, _, files in os.walk(p):
            for fn in sorted(files):
                full = os.path.join(root, fn)
                rel = os.path.relpath(full, p).replace("\\", "/")
                h = hashlib.md5()
                with open(full, "rb") as f:
                    for chunk in iter(lambda: f.read(65536), b""):
                        h.update(chunk)
                res[rel] = h.hexdigest()
        return res

    s_map = _walk(src_dir)
    d_map = _walk(dst_dir)
    if s_map is None or d_map is None:
        return {"error": "유효한 폴더 경로를 입력해 주세요.", "rows": []}
    keys = sorted(set(s_map.keys()) | set(d_map.keys()))
    rows = []
    for k in keys:
        sh, dh = s_map.get(k), d_map.get(k)
        if sh == dh:
            status = "동일"
        elif sh and not dh:
            status = "대상 누락"
        elif dh and not sh:
            status = "대상 추가"
        else:
            status = "변경됨"
        rows.append({"path": k, "status": status, "src_hash": (sh or "-")[:10], "dst_hash": (dh or "-")[:10]})
    return {"error": "", "rows": rows}


def update_master_item(item_id, name, description=None, code=None):
    clean_name = (name or "").strip()
    if not clean_name:
        raise ValueError("기준정보 명칭을 입력해 주세요.")
    conn = get_conn()
    try:
        row = conn.execute("SELECT id, category, code, name, description FROM master_data WHERE id = ?", (int(item_id),)).fetchone()
        if not row:
            raise ValueError("수정할 기준정보 항목을 찾을 수 없습니다.")
        old_name = row["name"]
        cat = row["category"]
        new_code = (code if code is not None else clean_name).strip() or clean_name
        new_desc = (description if description is not None else (row["description"] or "")).strip()

        dup = conn.execute(
            "SELECT id FROM master_data WHERE category = ? AND lower(name) = lower(?) AND id != ?",
            (cat, clean_name, int(item_id)),
        ).fetchone()
        if dup:
            raise ValueError(f"'{cat}' 카테고리에 이미 '{clean_name}' 항목이 있습니다.")

        conn.execute(
            "UPDATE master_data SET code = ?, name = ?, description = ?, active = 1 WHERE id = ?",
            (new_code, clean_name, new_desc, int(item_id)),
        )

        # If name changed, also update references in todos & recipes CSV/JSON cleanly
        if old_name != clean_name:
            if cat == "Product":
                for tr in conn.execute("SELECT id, product FROM todos WHERE product != ''").fetchall():
                    parts = [clean_name if p.lower() == old_name.lower() else p for p in split_csv_items(tr["product"])]
                    conn.execute("UPDATE todos SET product = ? WHERE id = ?", (join_csv_items(parts), tr["id"]))
                for rr in conn.execute("SELECT id, product, products_json FROM recipes").fetchall():
                    parts = [clean_name if p.lower() == old_name.lower() else p for p in (split_csv_items(rr["products_json"]) or split_csv_items(rr["product"]))]
                    conn.execute("UPDATE recipes SET product = ?, products_json = ? WHERE id = ?", (join_csv_items(parts), json.dumps(parts, ensure_ascii=False), rr["id"]))
            elif cat == "Equipment":
                for tr in conn.execute("SELECT id, equipment FROM todos WHERE equipment != ''").fetchall():
                    parts = [clean_name if p.lower() == old_name.lower() else p for p in split_csv_items(tr["equipment"])]
                    conn.execute("UPDATE todos SET equipment = ? WHERE id = ?", (join_csv_items(parts), tr["id"]))
                for rr in conn.execute("SELECT id, equipment, equipments_json FROM recipes").fetchall():
                    parts = [clean_name if p.lower() == old_name.lower() else p for p in (split_csv_items(rr["equipments_json"]) or split_csv_items(rr["equipment"]))]
                    conn.execute("UPDATE recipes SET equipment = ?, equipments_json = ? WHERE id = ?", (join_csv_items(parts), json.dumps(parts, ensure_ascii=False), rr["id"]))
            elif cat == "Step":
                conn.execute("UPDATE todos SET step = ? WHERE lower(step) = lower(?)", (clean_name, old_name))
                conn.execute("UPDATE recipes SET step = ? WHERE lower(step) = lower(?)", (clean_name, old_name))
            elif cat == "Department":
                conn.execute("UPDATE todos SET requester_dept = ? WHERE lower(requester_dept) = lower(?)", (clean_name, old_name))
            elif cat == "Assignee":
                conn.execute("UPDATE todos SET assignee = ? WHERE lower(assignee) = lower(?)", (clean_name, old_name))

        conn.commit()
        return {"id": int(item_id), "category": cat, "name": clean_name, "description": new_desc}
    finally:
        conn.close()


def delete_master_item(item_id, force=False):
    conn = get_conn()
    try:
        row = conn.execute("SELECT id, category, code, name FROM master_data WHERE id = ?", (int(item_id),)).fetchone()
        if not row:
            raise ValueError("삭제할 기준정보 항목을 찾을 수 없습니다.")
        target = row["name"].lower()
        cat = row["category"]

        todo_refs = 0
        recipe_refs = 0
        if cat == "Product":
            for r in conn.execute("SELECT product FROM todos WHERE product != ''").fetchall():
                if any(x.lower() == target for x in split_csv_items(r["product"])):
                    todo_refs += 1
            for r in conn.execute("SELECT product, products_json FROM recipes").fetchall():
                if any(x.lower() == target for x in (split_csv_items(r["products_json"]) or split_csv_items(r["product"]))):
                    recipe_refs += 1
        elif cat == "Equipment":
            for r in conn.execute("SELECT equipment FROM todos WHERE equipment != ''").fetchall():
                if any(x.lower() == target for x in split_csv_items(r["equipment"])):
                    todo_refs += 1
            for r in conn.execute("SELECT equipment, equipments_json FROM recipes").fetchall():
                if any(x.lower() == target for x in (split_csv_items(r["equipments_json"]) or split_csv_items(r["equipment"]))):
                    recipe_refs += 1
        elif cat == "Step":
            todo_refs = conn.execute("SELECT COUNT(*) AS c FROM todos WHERE lower(step) = ?", (target,)).fetchone()["c"]
            recipe_refs = conn.execute("SELECT COUNT(*) AS c FROM recipes WHERE lower(step) = ?", (target,)).fetchone()["c"]
        elif cat == "Department":
            todo_refs = conn.execute("SELECT COUNT(*) AS c FROM todos WHERE lower(requester_dept) = ?", (target,)).fetchone()["c"]
        elif cat == "Assignee":
            todo_refs = conn.execute("SELECT COUNT(*) AS c FROM todos WHERE lower(assignee) = ?", (target,)).fetchone()["c"]

        if (todo_refs > 0 or recipe_refs > 0) and not force:
            return {
                "deleted": False,
                "needs_confirm": True,
                "todo_refs": todo_refs,
                "recipe_refs": recipe_refs,
                "message": f"'{row['name']}' 항목은 할 일 {todo_refs}건, 레시피 {recipe_refs}건에서 사용 중입니다. 그래도 삭제하시겠습니까?",
            }

        conn.execute("DELETE FROM master_data WHERE id = ?", (int(item_id),))
        conn.commit()
        return {"deleted": True, "todo_refs": todo_refs, "recipe_refs": recipe_refs}
    finally:
        conn.close()


def copy_recipe(recipe_id):
    conn = get_conn()
    try:
        row = conn.execute("SELECT * FROM recipes WHERE id = ?", (int(recipe_id),)).fetchone()
        if not row:
            raise ValueError("복사할 레시피를 찾을 수 없습니다.")
        orig = dict(row)
        orig_name = (orig.get("name") or "").strip()
        rtype = orig.get("recipe_type") or "HANDLER"

        # Determine next {orig_name}_Copy_N (N = 1, 2, 3...)
        prefix = f"{orig_name}_Copy_"
        existing_rows = conn.execute("SELECT name FROM recipes WHERE name LIKE ?", (prefix + "%",)).fetchall()
        max_num = 0
        for er in existing_rows:
            en = (er["name"] or "").strip()
            if en.lower().startswith(prefix.lower()):
                suffix = en[len(prefix):]
                if suffix.isdigit():
                    max_num = max(max_num, int(suffix))
        new_name = f"{prefix}{max_num + 1}"

        now_s = now_kst_str()
        new_desc = f"{orig_name} Copy ({now_s})"

        eq_list = split_csv_items(orig.get("equipments_json")) or split_csv_items(orig.get("equipment"))
        prod_list = split_csv_items(orig.get("products_json")) or split_csv_items(orig.get("product"))
        eq_str = join_csv_items(eq_list)
        prod_str = join_csv_items(prod_list)
        step = (orig.get("step") or "").strip()
        setup_dt = (orig.get("setup_date") or "").strip() or today_kst_str()
        hist_note = f"{orig_name}에서 복사 ({now_s})"

        conn.execute(
            """INSERT INTO recipes
               (recipe_type, name, version, product, products_json, step, equipment, equipments_json, setup_date, history_note, xml_content, description, created_at, updated_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
            (
                rtype,
                new_name,
                (orig.get("version") or "").strip(),
                prod_str,
                json.dumps(prod_list, ensure_ascii=False),
                step,
                eq_str,
                json.dumps(eq_list, ensure_ascii=False),
                setup_dt,
                hist_note,
                orig.get("xml_content") or "",
                new_desc,
                now_s,
                now_s,
            ),
        )
        new_rid = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        # Copy recipe_links
        if rtype == "HANDLER":
            links = conn.execute("SELECT vision_id, chain_order, note FROM recipe_links WHERE handler_id = ?", (int(recipe_id),)).fetchall()
            for lk in links:
                conn.execute(
                    "INSERT OR IGNORE INTO recipe_links (vision_id, handler_id, chain_order, note, created_at) VALUES (?, ?, ?, ?, ?)",
                    (int(lk["vision_id"]), int(new_rid), int(lk["chain_order"] or 1), lk["note"] or "", now_s),
                )
        else:
            links = conn.execute("SELECT handler_id, chain_order, note FROM recipe_links WHERE vision_id = ?", (int(recipe_id),)).fetchall()
            for lk in links:
                conn.execute(
                    "INSERT OR IGNORE INTO recipe_links (vision_id, handler_id, chain_order, note, created_at) VALUES (?, ?, ?, ?, ?)",
                    (int(new_rid), int(lk["handler_id"]), int(lk["chain_order"] or 1), lk["note"] or "", now_s),
                )

        # Copy recipe_images
        imgs = conn.execute("SELECT file_name, file_path, caption FROM recipe_images WHERE recipe_id = ? ORDER BY id ASC", (int(recipe_id),)).fetchall()
        for idx_im, im in enumerate(imgs, start=1):
            src_fp = im["file_path"]
            if src_fp and not os.path.isabs(src_fp):
                src_fp_abs = os.path.join(BASE_DIR, src_fp)
            else:
                src_fp_abs = src_fp
            if src_fp_abs and os.path.exists(src_fp_abs):
                ext = os.path.splitext(im["file_name"] or ".png")[1] or ".png"
                new_fname = f"recipe_{new_rid}_copy_{idx_im}_{int(datetime.now(KST).timestamp())}{ext}"
                new_abs = os.path.join(RECIPE_IMAGES_DIR, new_fname)
                shutil.copy2(src_fp_abs, new_abs)
                conn.execute(
                    "INSERT INTO recipe_images (recipe_id, file_name, file_path, caption, created_at) VALUES (?, ?, ?, ?, ?)",
                    (int(new_rid), new_fname, new_abs, im["caption"] or "", now_s),
                )

        conn.execute(
            "INSERT INTO recipe_audit_logs (recipe_id, recipe_name, action, detail, actor, created_at) VALUES (?, ?, '복사', ?, '유철형', ?)",
            (int(new_rid), new_name, f"원본: {orig_name} -> {new_name} | {new_desc}", now_s),
        )
        conn.commit()
        return {"id": int(new_rid), "name": new_name, "description": new_desc}
    finally:
        conn.close()
