const DB_NAME = 'RecipeManager_Cloud_IDB';
const DB_VERSION = 1;
const STORE_STATE = 'app_state';
const STATE_KEY = 'singleton_v270';

function getKstNow() {
  const now = new Date();
  const utc = now.getTime() + now.getTimezoneOffset() * 60000;
  return new Date(utc + 9 * 3600000);
}

function getKstStr(includeTime = true) {
  const d = getKstNow();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  if (!includeTime) return `${yyyy}-${mm}-${dd}`;
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function addDaysStr(days) {
  const d = getKstNow();
  d.setDate(d.getDate() + days);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function openIdb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(STORE_STATE)) {
        db.createObjectStore(STORE_STATE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function idbGetState() {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STATE, 'readonly');
    const store = tx.objectStore(STORE_STATE);
    const req = store.get(STATE_KEY);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

async function idbSetState(data) {
  const db = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_STATE, 'readwrite');
    const store = tx.objectStore(STORE_STATE);
    const req = store.put(data, STATE_KEY);
    req.onsuccess = () => resolve(true);
    req.onerror = () => reject(req.error);
  });
}

function createInitialSeedData() {
  const nowS = getKstStr(true);
  const todayS = getKstStr(false);
  const tomorrowS = addDaysStr(1);
  const plus3S = addDaysStr(3);
  const plus5S = addDaysStr(5);

  return {
    schema_version: '2.7.0',
    edition: 'Cloud-Static',
    seq: {
      master: 15,
      todo: 5,
      att: 1,
      recipe: 4,
      map: 3,
      change: 2,
      rollout: 1,
      rollout_task: 1,
    },
    master_data: [
      { id: 1, category: 'Product', value: 'Prod_Alpha', is_active: 1 },
      { id: 2, category: 'Product', value: 'Prod_Beta', is_active: 1 },
      { id: 3, category: 'Step', value: 'Step01_Align', is_active: 1 },
      { id: 4, category: 'Step', value: 'Step02_Inspect', is_active: 1 },
      { id: 5, category: 'Module', value: 'Mod_Front', is_active: 1 },
      { id: 6, category: 'Module', value: 'Mod_Rear', is_active: 1 },
      { id: 7, category: 'Purpose', value: 'Mass_Production', is_active: 1 },
      { id: 8, category: 'Purpose', value: 'Qual_Eval', is_active: 1 },
      { id: 9, category: 'Equipment', value: 'EQP-01', is_active: 1 },
      { id: 10, category: 'Equipment', value: 'EQP-02', is_active: 1 },
      { id: 11, category: 'Equipment', value: 'EQP-03', is_active: 1 },
      { id: 12, category: 'Department', value: '공정기술팀', is_active: 1 },
      { id: 13, category: 'Department', value: '설비기술팀', is_active: 1 },
      { id: 14, category: 'Department', value: '품질보증팀', is_active: 1 },
    ],
    work_requests: [
      {
        id: 1,
        req_type: '프로젝트',
        title: 'Prod_Alpha 신규 Step01 레시피 셋업',
        content: '신규 제품 양산 이관용 Handler/Vision 파라미터 최적화 및 3대 설비 횡전개',
        next_action: 'EQP-01 기준 Lot(LOT-26A01) Align 이미지 3장만 먼저 캡처하기',
        follow_up_date: tomorrowS,
        product: 'Prod_Alpha',
        step: 'Step01_Align',
        equipment: 'EQP-01',
        department: '공정기술팀',
        requester: '김민수',
        lot_id: 'LOT-26A01',
        recipe_id: 'HDL_ALPHA_ALIGN_01',
        due_date: plus5S,
        task_level: '납기',
        parent_id: null,
        assignee: '유철형',
        urgency: '높음',
        priority_order: 1,
        status: '진행중',
        created_at: nowS,
        updated_at: nowS,
      },
      {
        id: 2,
        req_type: '할 일',
        title: 'EQP-02 Align Fail 조도 파라미터 긴급 보정',
        content: '야간 Lot 알람 발생 건 조도/노출값 상향 조정 후 평가 대기',
        next_action: '공정기술팀 이지훈 책임에게 1차 평가 Lot 결과 메신저로 확인',
        follow_up_date: todayS,
        product: 'Prod_Alpha',
        step: 'Step01_Align',
        equipment: 'EQP-02',
        department: '공정기술팀',
        requester: '이지훈',
        lot_id: 'LOT-26A09',
        recipe_id: 'VIS_MARK_FIND_A',
        due_date: plus3S,
        task_level: '실행',
        parent_id: 1,
        assignee: '유철형',
        urgency: '긴급',
        priority_order: 2,
        status: '평가/검증',
        created_at: nowS,
        updated_at: nowS,
      },
      {
        id: 3,
        req_type: '할 일',
        title: 'EQP-03 횡전개 파라미터 XML Diff 최종 대조',
        content: 'EQP-01 기준본과 EQP-03 적용본 XML 차이점 점검',
        next_action: '설비 횡전개 & Diff 탭에서 EQP-01 vs EQP-03 폴더 비교 돌리기',
        follow_up_date: '',
        product: 'Prod_Alpha',
        step: 'Step01_Align',
        equipment: 'EQP-03',
        department: '설비기술팀',
        requester: '박준영',
        lot_id: '',
        recipe_id: 'HDL_ALPHA_ALIGN_01',
        due_date: plus5S,
        task_level: '실행',
        parent_id: 1,
        assignee: '유철형',
        urgency: '보통',
        priority_order: 3,
        status: '접수',
        created_at: nowS,
        updated_at: nowS,
      },
      {
        id: 4,
        req_type: '할 일',
        title: 'Prod_Beta 수율 개선 아이디어 정리 (기한 미정)',
        content: '다음 주 공정 회의 전 참고용 패턴 매칭 임계값 검토',
        next_action: '기존 Prod_Beta 변경 이력 2건만 가볍게 훑어보기',
        follow_up_date: '',
        product: 'Prod_Beta',
        step: 'Step02_Inspect',
        equipment: '',
        department: '품질보증팀',
        requester: '최서연',
        lot_id: '',
        recipe_id: '',
        due_date: '',
        task_level: '실행',
        parent_id: null,
        assignee: '유철형',
        urgency: '낮음',
        priority_order: 4,
        status: '접수',
        created_at: nowS,
        updated_at: nowS,
      },
    ],
    attachments: [],
    recipes: [
      {
        id: 1,
        recipe_type: 'HANDLER',
        name: 'HDL_ALPHA_ALIGN_01',
        version: 'v1.2',
        description: 'Prod_Alpha 기본 Align 핸들러',
        equipment: 'EQP-01',
        setup_date: todayS,
        product: 'Prod_Alpha',
        step: 'Step01_Align',
        module: 'Mod_Front',
        purpose: 'Mass_Production',
        xml_content: '<HandlerRecipe name="HDL_ALPHA_ALIGN_01">\n  <RetryCount>2</RetryCount>\n  <TimeoutMs>3500</TimeoutMs>\n</HandlerRecipe>',
        created_at: nowS,
        updated_at: nowS,
      },
      {
        id: 2,
        recipe_type: 'VISION',
        name: 'VIS_MARK_FIND_A',
        version: 'v1.2',
        description: '웨이퍼 1차 마크 인식 비전',
        equipment: 'EQP-01',
        setup_date: todayS,
        xml_content: '<VisionRecipe name="VIS_MARK_FIND_A">\n  <ExposureTime>12.5</ExposureTime>\n  <Gain>1.8</Gain>\n  <MatchScoreThreshold>82</MatchScoreThreshold>\n</VisionRecipe>',
        created_at: nowS,
        updated_at: nowS,
      },
      {
        id: 3,
        recipe_type: 'VISION',
        name: 'VIS_FINE_ALIGN_B',
        version: 'v1.0',
        description: '정밀 패턴 보정 비전',
        equipment: 'EQP-01',
        setup_date: todayS,
        xml_content: '<VisionRecipe name="VIS_FINE_ALIGN_B">\n  <EdgeContrast>45</EdgeContrast>\n  <SubPixelMode>ON</SubPixelMode>\n</VisionRecipe>',
        created_at: nowS,
        updated_at: nowS,
      },
    ],
    handler_vision_map: [
      { id: 1, handler_id: 1, vision_id: 2, seq_order: 1 },
      { id: 2, handler_id: 1, vision_id: 3, seq_order: 2 },
    ],
    recipe_changes: [
      {
        id: 1,
        target_type: 'Vision',
        target_name: 'VIS_MARK_FIND_A',
        change_type: '파라미터 변경',
        before_val: 'ExposureTime=11.0',
        after_val: 'ExposureTime=12.5',
        change_reason: '저반사 Lot 인식률 개선',
        evaluation_result: '양호(적용가능)',
        worker: '유철형',
        created_at: nowS,
      },
    ],
    rollout_projects: [],
  };
}

function normalizeAndMigrateStore(raw) {
  const base = createInitialSeedData();
  if (!raw || typeof raw !== 'object') return base;

  const store = {
    schema_version: '2.7.0',
    edition: 'Cloud-Static',
    seq: { ...base.seq, ...(raw.seq || {}) },
    master_data: Array.isArray(raw.master_data) ? raw.master_data : base.master_data,
    work_requests: Array.isArray(raw.work_requests) ? raw.work_requests : [],
    attachments: Array.isArray(raw.attachments) ? raw.attachments : [],
    recipes: Array.isArray(raw.recipes) ? raw.recipes : [],
    handler_vision_map: Array.isArray(raw.handler_vision_map) ? raw.handler_vision_map : [],
    recipe_changes: Array.isArray(raw.recipe_changes) ? raw.recipe_changes : [],
    rollout_projects: Array.isArray(raw.rollout_projects) ? raw.rollout_projects : [],
  };

  // Enforce strict 2-level hierarchy on load/migration: big task ('납기') cannot have parent_id
  for (const t of store.work_requests) {
    if (t.next_action === undefined) t.next_action = '';
    if (t.follow_up_date === undefined) t.follow_up_date = '';
    if (t.task_level === '납기' && t.parent_id) {
      t.parent_id = null;
    }
  }
  return store;
}

function parseXmlKeyParams(xmlStr) {
  if (!xmlStr || !xmlStr.trim()) return [];
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlStr, 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('XML parse error');
    const out = [];
    doc.querySelectorAll('*').forEach((el) => {
      if (el.children.length === 0 && el.textContent && el.textContent.trim()) {
        out.push({ param: el.tagName, value: el.textContent.trim() });
      }
    });
    return out;
  } catch (_) {
    return xmlStr
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean)
      .map((l) => ({ param: 'RAW', value: l }));
  }
}

function validateHierarchy(store, taskLevel, parentId, todoId = null) {
  const lvl = (taskLevel || '실행').trim();
  if (lvl !== '실행' && lvl !== '납기') {
    throw new Error("업무 성격은 '실행'(상세 할 일) 또는 '납기'(큰 할 일)만 가능합니다.");
  }
  if (lvl === '납기' && parentId !== null && parentId !== undefined) {
    throw new Error('큰 할 일(프로젝트/큰 납기) 밑에는 상세 할 일만 들어갈 수 있습니다. 큰 할 일은 상위 큰 할 일을 지정할 수 없습니다.');
  }
  if (parentId !== null && parentId !== undefined) {
    if (todoId !== null && Number(parentId) === Number(todoId)) {
      throw new Error('자기 자신을 상위 큰 할 일로 지정할 수 없습니다.');
    }
    const parent = store.work_requests.find((x) => Number(x.id) === Number(parentId));
    if (!parent) {
      throw new Error('지정한 상위 큰 할 일을 찾을 수 없습니다.');
    }
    if (parent.task_level !== '납기') {
      throw new Error("상위 항목은 '큰 할 일(프로젝트/큰 납기)'만 지정할 수 있습니다. 상세 할 일 밑에는 하위 항목을 둘 수 없습니다.");
    }
  }
  if (todoId !== null && lvl === '실행') {
    const childCnt = store.work_requests.filter((x) => Number(x.parent_id) === Number(todoId)).length;
    if (childCnt > 0) {
      throw new Error(`이 큰 할 일 아래에 상세 할 일 ${childCnt}건이 연결되어 있어 '일반/단독 실행'으로 변경할 수 없습니다.`);
    }
  }
}

const CloudDB = {
  async ensureStore() {
    let st = await idbGetState();
    if (!st) {
      st = createInitialSeedData();
      await idbSetState(st);
    } else {
      st = normalizeAndMigrateStore(st);
    }
    return st;
  },

  async getBootstrap() {
    const st = await this.ensureStore();
    const todayS = getKstStr(false);

    const attMap = {};
    for (const a of st.attachments) {
      (attMap[a.request_id] ||= []).push(a);
    }

    const sortedTodos = [...st.work_requests].sort(
      (a, b) => (a.priority_order || a.id) - (b.priority_order || b.id) || b.id - a.id
    );
    const idTitleMap = {};
    for (const t of sortedTodos) idTitleMap[t.id] = t.title;

    const enrichedTodos = sortedTodos.map((t) => {
      const isOpen = t.status !== '완료';
      const dueS = (t.due_date || '').trim();
      const fupS = (t.follow_up_date || '').trim();
      return {
        ...t,
        is_milestone: t.task_level === '납기',
        parent_title: t.parent_id ? idTitleMap[t.parent_id] || '' : '',
        attachments: attMap[t.id] || [],
        is_overdue: Boolean(isOpen && dueS && dueS < todayS),
        is_follow_up_due: Boolean(isOpen && fupS && fupS <= todayS),
        is_unassigned: !Boolean(dueS),
      };
    });

    const openCnt = enrichedTodos.filter((t) => t.status !== '완료').length;
    const urgentCnt = enrichedTodos.filter((t) => t.status !== '완료' && t.urgency === '긴급').length;
    const overdueCnt = enrichedTodos.filter((t) => t.is_overdue).length;
    const fupDueCnt = enrichedTodos.filter((t) => t.is_follow_up_due).length;
    const unassignedCnt = enrichedTodos.filter((t) => t.status !== '완료' && t.is_unassigned).length;

    const handlers = st.recipes.filter((r) => r.recipe_type === 'HANDLER');
    const visions = st.recipes.filter((r) => r.recipe_type === 'VISION').map((v) => ({
      ...v,
      key_params: parseXmlKeyParams(v.xml_content || ''),
      recent_changes: st.recipe_changes.filter((c) => c.target_name === v.name).slice(0, 5),
    }));
    const vById = {};
    for (const v of visions) vById[v.id] = v;

    const hById = {};
    for (const h of handlers) hById[h.id] = h;

    const enrichedMaps = st.handler_vision_map
      .filter((m) => hById[m.handler_id] && vById[m.vision_id])
      .map((m) => ({
        ...m,
        handler_name: hById[m.handler_id].name,
        handler_version: hById[m.handler_id].version,
        vision_name: vById[m.vision_id].name,
        vision_version: vById[m.vision_id].version,
      }));

    const enrichedHandlers = handlers.map((h) => ({
      ...h,
      linked_visions: enrichedMaps
        .filter((m) => m.handler_id === h.id)
        .sort((a, b) => a.seq_order - b.seq_order)
        .map((m) => ({ ...vById[m.vision_id], seq_order: m.seq_order, map_id: m.id })),
    }));

    // Autocomplete lists
    const uniq = (arr) => [...new Set(arr.map((x) => (x || '').trim()).filter(Boolean))];
    const byCat = (cat) => st.master_data.filter((m) => m.category === cat && m.is_active).map((m) => m.value);

    const autocomplete = {
      department: uniq([...byCat('Department'), ...enrichedTodos.map((t) => t.department)]),
      product: uniq([...byCat('Product'), ...enrichedTodos.map((t) => t.product)]),
      step: uniq([...byCat('Step'), ...enrichedTodos.map((t) => t.step)]),
      equipment: uniq([...byCat('Equipment'), ...enrichedTodos.map((t) => t.equipment)]),
      module: uniq(byCat('Module')),
      purpose: uniq(byCat('Purpose')),
      requester: uniq(enrichedTodos.map((t) => t.requester)),
      lot_id: uniq(enrichedTodos.map((t) => t.lot_id)),
      recipe_id: uniq(enrichedTodos.map((t) => t.recipe_id)),
      assignee: uniq(['유철형', ...enrichedTodos.map((t) => t.assignee)]),
    };

    return {
      today: todayS,
      kpi: {
        open_cnt: openCnt,
        urgent_cnt: urgentCnt,
        overdue_cnt: overdueCnt,
        followup_due_cnt: fupDueCnt,
        unassigned_cnt: unassignedCnt,
        handler_cnt: handlers.length,
        vision_cnt: visions.length,
      },
      todos: enrichedTodos,
      autocomplete,
      recipes: {
        handlers: enrichedHandlers,
        visions,
        maps: enrichedMaps,
        changes: [...st.recipe_changes].sort((a, b) => b.id - a.id),
      },
      master: st.master_data,
      rollouts: st.rollout_projects,
    };
  },

  _autoAddMaster(st, fieldValues) {
    const catMap = { department: 'Department', product: 'Product', step: 'Step', equipment: 'Equipment' };
    for (const [f, cat] of Object.entries(catMap)) {
      const val = (fieldValues[f] || '').trim();
      if (!val) continue;
      const exists = st.master_data.some((m) => m.category === cat && m.value === val);
      if (!exists) {
        st.master_data.push({ id: st.seq.master++, category: cat, value: val, is_active: 1 });
      }
    }
  },

  async createTodo(payload) {
    const st = await this.ensureStore();
    const title = (payload.title || '').trim();
    if (!title) throw new Error('할 일 키워드(제목)를 입력해 주세요.');

    const taskLevel = (payload.task_level || '실행').trim();
    const parentId = payload.parent_id ? Number(payload.parent_id) : null;
    validateHierarchy(st, taskLevel, parentId, null);
    this._autoAddMaster(st, payload);

    const nowS = getKstStr(true);
    const newId = st.seq.todo++;
    const item = {
      id: newId,
      req_type: taskLevel === '납기' ? '프로젝트' : '할 일',
      title,
      content: (payload.content || '').trim(),
      next_action: (payload.next_action || '').trim(),
      follow_up_date: (payload.follow_up_date || '').trim(),
      product: (payload.product || '').trim(),
      step: (payload.step || '').trim(),
      equipment: (payload.equipment || '').trim(),
      department: (payload.department || '').trim(),
      requester: (payload.requester || '').trim(),
      lot_id: (payload.lot_id || '').trim(),
      recipe_id: (payload.recipe_id || '').trim(),
      due_date: (payload.due_date || '').trim(),
      task_level: taskLevel,
      parent_id: parentId,
      assignee: (payload.assignee || '유철형').trim() || '유철형',
      urgency: (payload.urgency || '보통').trim(),
      priority_order: newId,
      status: (payload.status || '접수').trim(),
      created_at: nowS,
      updated_at: nowS,
    };
    st.work_requests.push(item);
    await idbSetState(st);
    return item;
  },

  async updateTodo(todoId, payload) {
    const st = await this.ensureStore();
    const idx = st.work_requests.findIndex((x) => Number(x.id) === Number(todoId));
    if (idx < 0) throw new Error('해당 할 일을 찾을 수 없습니다.');
    const ex = st.work_requests[idx];

    const taskLevel = ('task_level' in payload ? payload.task_level : ex.task_level) || '실행';
    const parentId = 'parent_id' in payload ? (payload.parent_id ? Number(payload.parent_id) : null) : ex.parent_id;
    validateHierarchy(st, taskLevel, parentId, todoId);
    this._autoAddMaster(st, payload);

    const updated = {
      ...ex,
      ...payload,
      title: ('title' in payload ? (payload.title || '').trim() : ex.title) || ex.title,
      next_action: 'next_action' in payload ? (payload.next_action || '').trim() : ex.next_action || '',
      follow_up_date: 'follow_up_date' in payload ? (payload.follow_up_date || '').trim() : ex.follow_up_date || '',
      due_date: 'due_date' in payload ? (payload.due_date || '').trim() : ex.due_date || '',
      task_level: taskLevel,
      parent_id: parentId,
      updated_at: getKstStr(true),
    };
    st.work_requests[idx] = updated;
    await idbSetState(st);
    return updated;
  },

  async deleteTodo(todoId) {
    const st = await this.ensureStore();
    for (const t of st.work_requests) {
      if (Number(t.parent_id) === Number(todoId)) t.parent_id = null;
    }
    st.work_requests = st.work_requests.filter((x) => Number(x.id) !== Number(todoId));
    st.attachments = st.attachments.filter((a) => Number(a.request_id) !== Number(todoId));
    await idbSetState(st);
  },

  async reorderTodos(orderedIds) {
    const st = await this.ensureStore();
    const orderMap = {};
    orderedIds.forEach((id, i) => {
      orderMap[Number(id)] = i + 1;
    });
    for (const t of st.work_requests) {
      if (orderMap[t.id] !== undefined) t.priority_order = orderMap[t.id];
    }
    await idbSetState(st);
  },

  async addTodoAttachment(requestId, fileName, dataUrl) {
    const st = await this.ensureStore();
    const att = {
      id: st.seq.att++,
      request_id: Number(requestId),
      file_name: fileName || 'capture.png',
      data_url: dataUrl,
      created_at: getKstStr(true),
    };
    st.attachments.unshift(att);
    await idbSetState(st);
    return att;
  },

  async deleteTodoAttachment(attId) {
    const st = await this.ensureStore();
    st.attachments = st.attachments.filter((a) => Number(a.id) !== Number(attId));
    await idbSetState(st);
  },

  async createRecipe(payload) {
    const st = await this.ensureStore();
    const name = (payload.name || '').trim();
    if (!name) throw new Error('Recipe 이름을 입력해 주세요.');
    const rType = (payload.recipe_type || 'HANDLER').toUpperCase();
    const nowS = getKstStr(true);
    const rid = st.seq.recipe++;
    st.recipes.unshift({
      id: rid,
      recipe_type: rType,
      name,
      version: (payload.version || 'v1.0').trim(),
      description: (payload.description || '').trim(),
      equipment: (payload.equipment || '').trim(),
      setup_date: (payload.setup_date || getKstStr(false)).trim(),
      product: (payload.product || '').trim(),
      step: (payload.step || '').trim(),
      module: (payload.module || '').trim(),
      purpose: (payload.purpose || '').trim(),
      xml_content: payload.xml_content || '',
      created_at: nowS,
      updated_at: nowS,
    });
    if ((payload.change_reason || '').trim()) {
      st.recipe_changes.unshift({
        id: st.seq.change++,
        target_type: rType === 'HANDLER' ? 'Handler' : 'Vision',
        target_name: name,
        change_type: '신규 셋업',
        before_val: '-',
        after_val: (payload.version || 'v1.0').trim(),
        change_reason: payload.change_reason.trim(),
        worker: '유철형',
        created_at: nowS,
      });
    }
    await idbSetState(st);
    return rid;
  },

  async updateRecipe(recipeId, payload) {
    const st = await this.ensureStore();
    const idx = st.recipes.findIndex((r) => Number(r.id) === Number(recipeId));
    if (idx < 0) throw new Error('레시피를 찾을 수 없습니다.');
    const ex = st.recipes[idx];
    const nowS = getKstStr(true);
    const newVer = (payload.version || ex.version).trim();
    st.recipes[idx] = {
      ...ex,
      version: newVer,
      equipment: (payload.equipment ?? ex.equipment ?? '').trim(),
      setup_date: (payload.setup_date ?? ex.setup_date ?? '').trim(),
      product: (payload.product ?? ex.product ?? '').trim(),
      step: (payload.step ?? ex.step ?? '').trim(),
      module: (payload.module ?? ex.module ?? '').trim(),
      purpose: (payload.purpose ?? ex.purpose ?? '').trim(),
      description: (payload.description ?? ex.description ?? '').trim(),
      xml_content: payload.xml_content ?? ex.xml_content ?? '',
      updated_at: nowS,
    };
    if ((payload.change_reason || '').trim()) {
      st.recipe_changes.unshift({
        id: st.seq.change++,
        target_type: ex.recipe_type === 'HANDLER' ? 'Handler' : 'Vision',
        target_name: ex.name,
        change_type: '파라미터 수정',
        before_val: ex.version,
        after_val: newVer,
        change_reason: payload.change_reason.trim(),
        worker: '유철형',
        created_at: nowS,
      });
    }
    await idbSetState(st);
  },

  async deleteRecipe(recipeId) {
    const st = await this.ensureStore();
    st.recipes = st.recipes.filter((r) => Number(r.id) !== Number(recipeId));
    st.handler_vision_map = st.handler_vision_map.filter(
      (m) => Number(m.handler_id) !== Number(recipeId) && Number(m.vision_id) !== Number(recipeId)
    );
    await idbSetState(st);
  },

  async mapHandlerVision(handlerId, visionId, seqOrder = 1) {
    const st = await this.ensureStore();
    st.handler_vision_map = st.handler_vision_map.filter(
      (m) => !(Number(m.handler_id) === Number(handlerId) && Number(m.vision_id) === Number(visionId))
    );
    st.handler_vision_map.push({
      id: st.seq.map++,
      handler_id: Number(handlerId),
      vision_id: Number(visionId),
      seq_order: Number(seqOrder) || 1,
    });
    await idbSetState(st);
  },

  async unmapHandlerVision(mapId) {
    const st = await this.ensureStore();
    st.handler_vision_map = st.handler_vision_map.filter((m) => Number(m.id) !== Number(mapId));
    await idbSetState(st);
  },

  async createRollout(title, handlerName, targetVersion, equipments) {
    const st = await this.ensureStore();
    const nowS = getKstStr(true);
    const pid = st.seq.rollout++;
    st.rollout_projects.unshift({
      id: pid,
      title: title.trim(),
      handler_name: handlerName.trim(),
      target_version: targetVersion.trim() || 'v1.0',
      created_at: nowS,
      tasks: equipments.map((eq) => ({
        id: st.seq.rollout_task++,
        equipment: eq,
        status: '대기',
        updated_at: nowS,
      })),
    });
    await idbSetState(st);
  },

  async updateRolloutTask(taskId, status) {
    const st = await this.ensureStore();
    for (const p of st.rollout_projects) {
      for (const tk of p.tasks || []) {
        if (Number(tk.id) === Number(taskId)) {
          tk.status = status;
          tk.updated_at = getKstStr(true);
        }
      }
    }
    await idbSetState(st);
  },

  async deleteRollout(projectId) {
    const st = await this.ensureStore();
    st.rollout_projects = st.rollout_projects.filter((p) => Number(p.id) !== Number(projectId));
    await idbSetState(st);
  },

  async addMaster(category, value) {
    const st = await this.ensureStore();
    const val = (value || '').trim();
    if (!val) return;
    if (!st.master_data.some((m) => m.category === category && m.value === val)) {
      st.master_data.push({ id: st.seq.master++, category, value: val, is_active: 1 });
      await idbSetState(st);
    }
  },

  async deleteMaster(itemId) {
    const st = await this.ensureStore();
    st.master_data = st.master_data.filter((m) => Number(m.id) !== Number(itemId));
    await idbSetState(st);
  },

  async exportJsonBackup() {
    const st = await this.ensureStore();
    const payload = {
      ...st,
      exported_at: getKstStr(true),
    };
    return JSON.stringify(payload, null, 2);
  },

  async importJsonBackup(jsonText) {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch (_) {
      throw new Error('유효한 JSON 백업 파일이 아닙니다.');
    }
    if (!parsed || !Array.isArray(parsed.work_requests)) {
      throw new Error('RecipeManager 백업 형식이 올바르지 않습니다.');
    }
    const normalized = normalizeAndMigrateStore(parsed);
    await idbSetState(normalized);
    return '백업 데이터 복원 및 v2.7.0-Cloud 스키마 동기화가 완료되었습니다.';
  },
};

// Client-side Diff helpers (SHA-256 Folder Diff, Line Diff, Canvas Pixel Mask Diff)
async function sha256Hex(arrayBuffer) {
  const hashBuf = await crypto.subtle.digest('SHA-256', arrayBuffer);
  return Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function compareBrowserFolders(fileListA, fileListB) {
  const mapA = {};
  const mapB = {};
  const stripRoot = (relPath) => {
    const parts = relPath.split('/');
    return parts.length > 1 ? parts.slice(1).join('/') : relPath;
  };
  for (const f of fileListA) {
    const rel = stripRoot(f.webkitRelativePath || f.name);
    mapA[rel] = f;
  }
  for (const f of fileListB) {
    const rel = stripRoot(f.webkitRelativePath || f.name);
    mapB[rel] = f;
  }
  const allKeys = [...new Set([...Object.keys(mapA), ...Object.keys(mapB)])].sort();
  const rows = [];
  for (const rel of allKeys) {
    if (!mapA[rel]) {
      const hb = await sha256Hex(await mapB[rel].arrayBuffer());
      rows.push({ file: rel, status: '대상(B)에만 추가', hash_a: '-', hash_b: hb.slice(0, 12) });
    } else if (!mapB[rel]) {
      const ha = await sha256Hex(await mapA[rel].arrayBuffer());
      rows.push({ file: rel, status: '대상(B)에서 누락', hash_a: ha.slice(0, 12), hash_b: '-' });
    } else {
      const ha = await sha256Hex(await mapA[rel].arrayBuffer());
      const hb = await sha256Hex(await mapB[rel].arrayBuffer());
      rows.push({
        file: rel,
        status: ha === hb ? '일치' : '내용 불일치',
        hash_a: ha.slice(0, 12),
        hash_b: hb.slice(0, 12),
      });
    }
  }
  return { total: rows.length, diff_count: rows.filter((r) => r.status !== '일치').length, rows };
}

function compareTextsClient(textA, textB) {
  const a = (textA || '').split(/\r?\n/);
  const b = (textB || '').split(/\r?\n/);
  if (a.join('\n') === b.join('\n')) {
    return { identical: true, diff_text: '' };
  }
  const maxLen = Math.max(a.length, b.length);
  const out = ['--- 기준(A)', '+++ 대상(B)'];
  for (let i = 0; i < maxLen; i++) {
    const la = a[i];
    const lb = b[i];
    if (la === lb) {
      out.push(`  ${la ?? ''}`);
    } else {
      if (la !== undefined) out.push(`- ${la}`);
      if (lb !== undefined) out.push(`+ ${lb}`);
    }
  }
  return { identical: false, diff_text: out.join('\n') };
}

function compareImagesCanvas(fileA, fileB, threshold = 15) {
  const loadImg = (file) =>
    new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = reject;
      img.src = url;
    });

  return Promise.all([loadImg(fileA), loadImg(fileB)]).then(([imgA, imgB]) => {
    const w = imgA.naturalWidth || 320;
    const h = imgA.naturalHeight || 240;
    const cA = document.createElement('canvas');
    const cB = document.createElement('canvas');
    cA.width = cB.width = w;
    cA.height = cB.height = h;
    const ctxA = cA.getContext('2d');
    const ctxB = cB.getContext('2d');
    ctxA.drawImage(imgA, 0, 0, w, h);
    ctxB.drawImage(imgB, 0, 0, w, h);

    const dA = ctxA.getImageData(0, 0, w, h).data;
    const dB = ctxB.getImageData(0, 0, w, h).data;
    let diffPixels = 0;
    const totalPixels = w * h;

    for (let i = 0; i < dA.length; i += 4) {
      const maxDiff = Math.max(
        Math.abs(dA[i] - dB[i]),
        Math.abs(dA[i + 1] - dB[i + 1]),
        Math.abs(dA[i + 2] - dB[i + 2])
      );
      if (maxDiff > threshold) {
        diffPixels++;
        dB[i] = 220;
        dB[i + 1] = 38;
        dB[i + 2] = 38;
        dB[i + 3] = 255;
      }
    }
    ctxB.putImageData(new ImageData(dB, w, h), 0, 0);
    const matchPct = Number((100 * (1 - diffPixels / Math.max(totalPixels, 1))).toFixed(2));
    return {
      match_pct: matchPct,
      diff_pixels: diffPixels,
      mask_b64: cB.toDataURL('image/png'),
    };
  });
}
