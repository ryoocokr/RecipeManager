if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

const state = {
  today: '',
  kpi: {},
  todos: [],
  autocomplete: {},
  recipes: { handlers: [], visions: [], maps: [], changes: [] },
  master: [],
  codeMappings: [],
  rollouts: [],
  sampleFolderA: '',
  sampleFolderB: '',

  activeTab: 'todos',
  todoSubview: 'table',
  quickFilter: 'all',
  showDone: false,
  searchQuery: '',
  selectedTodoId: null,
  dragSrcId: null,

  calAnchor: null,
  calSpan: 'month',
  calMilestoneFilter: null,
  calShowDone: false,
  calSelectedTodoId: null,

  selectedHandlerId: null,
  rmRecipeType: 'HANDLER',

  newTodoPastedBlobs: [],
  detailPasteArmedForId: null,
};

async function api(url, opts = {}) {
  const res = await fetch(url, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || '요청 처리 중 오류가 발생했습니다.');
  }
  return data;
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function loadBootstrap() {
  const data = await api('/api/bootstrap');
  state.today = data.today;
  state.kpi = data.kpi;
  state.todos = data.todos;
  state.autocomplete = data.autocomplete;
  state.recipes = data.recipes;
  state.master = data.master;
  state.codeMappings = data.code_mappings;
  state.rollouts = data.rollouts;
  state.sampleFolderA = data.sample_folder_a;
  state.sampleFolderB = data.sample_folder_b;

  if (!state.calAnchor) {
    state.calAnchor = new Date(state.today + 'T00:00:00');
  }
  if (!state.selectedHandlerId && state.recipes.handlers.length > 0) {
    state.selectedHandlerId = state.recipes.handlers[0].id;
  }

  populateDatalists();
  renderKpis();
  renderAllCurrentViews();
}

function populateDatalists() {
  const map = {
    dlDepartment: state.autocomplete.department || [],
    dlRequester: state.autocomplete.requester || [],
    dlAssignee: state.autocomplete.assignee || [],
    dlProduct: state.autocomplete.product || [],
    dlStep: state.autocomplete.step || [],
    dlEquipment: state.autocomplete.equipment || [],
    dlModule: state.autocomplete.module || [],
    dlPurpose: state.autocomplete.purpose || [],
    dlLotId: state.autocomplete.lot_id || [],
    dlRecipeId: state.autocomplete.recipe_id || [],
  };
  for (const [id, arr] of Object.entries(map)) {
    const el = document.getElementById(id);
    if (el) el.innerHTML = arr.map(v => `<option value="${esc(v)}"></option>`).join('');
  }
}

function renderKpis() {
  const k = state.kpi;
  document.getElementById('sbOpenCnt').textContent = `${k.open_cnt || 0}건`;
  document.getElementById('sbFupCnt').textContent = `${k.followup_due_cnt || 0}건`;
  document.getElementById('sbHdlCnt').textContent = `${k.handler_cnt || 0}개`;
  document.getElementById('sbVisCnt').textContent = `${k.vision_cnt || 0}개`;

  document.getElementById('kpiUrgent').textContent = `🔴 긴급 ${k.urgent_cnt || 0}건`;
  document.getElementById('kpiOverdue').textContent = `⏰ 지연 ${k.overdue_cnt || 0}건`;
  document.getElementById('kpiFollowup').textContent = `🔔 오늘확인 ${k.followup_due_cnt || 0}건`;
  document.getElementById('kpiOpen').textContent = `📋 미완료 ${k.open_cnt || 0}건`;
  document.getElementById('kpiHandler').textContent = `🧩 Handler ${k.handler_cnt || 0}개`;
  document.getElementById('kpiVision').textContent = `📷 Vision ${k.vision_cnt || 0}개`;

  document.getElementById('todoSummaryText').textContent =
    `🔔 확인 필요 ${k.followup_due_cnt || 0}건 · 📥 미배정 ${k.unassigned_cnt || 0}건`;
}

function switchTab(tabId) {
  state.activeTab = tabId;
  document.querySelectorAll('.nav-item').forEach(b => b.classList.toggle('active', b.dataset.tab === tabId));
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.id === `tab-${tabId}`));
  const activeNav = document.querySelector(`.nav-item[data-tab="${tabId}"]`);
  if (activeNav) document.getElementById('currentMenuLabel').textContent = activeNav.textContent;
  renderAllCurrentViews();
}

function switchTodoSubview(sub) {
  state.todoSubview = sub;
  document.querySelectorAll('.sub-tab').forEach(b => b.classList.toggle('active', b.dataset.subview === sub));
  document.querySelectorAll('.subview-panel').forEach(p => p.classList.toggle('active', p.id === `subview-${sub}`));
  renderAllCurrentViews();
}

function renderAllCurrentViews() {
  if (state.activeTab === 'todos') {
    if (state.todoSubview === 'table') renderTodoTable();
    else if (state.todoSubview === 'hierarchy') renderHierarchyView();
    else if (state.todoSubview === 'calendar') renderCalendarView();
  } else if (state.activeTab === 'recipe-check') {
    renderRecipeCheckView();
  } else if (state.activeTab === 'recipe-manage') {
    renderRecipeManageView();
  } else if (state.activeTab === 'deploy-diff') {
    renderDeployDiffView();
  } else if (state.activeTab === 'master-backup') {
    renderMasterBackupView();
  }
}

// ============================================================================
// 1-A. 할 일 표 목록 + 우측 상세
// ============================================================================
function getFilteredTodos() {
  const q = (state.searchQuery || '').trim().toLowerCase();
  const tokens = q ? q.split(/\s+/) : [];

  return state.todos.filter(t => {
    if (!state.showDone && t.status === '완료') return false;
    if (state.quickFilter === 'followup' && !t.is_follow_up_due) return false;
    if (state.quickFilter === 'unassigned' && !t.is_unassigned) return false;
    if (state.quickFilter === 'milestone' && !t.is_milestone) return false;
    if (state.quickFilter === 'urgent' && !(t.status !== '완료' && t.urgency === '긴급')) return false;
    if (state.quickFilter === 'overdue' && !t.is_overdue) return false;

    if (tokens.length > 0) {
      const hay = [
        t.title, t.next_action, t.content, t.lot_id, t.recipe_id,
        t.department, t.requester, t.product, t.step, t.equipment,
        t.assignee, t.parent_title, t.due_date, t.follow_up_date,
        ...(t.attachments || []).map(a => a.file_name)
      ].join(' ').toLowerCase();
      if (!tokens.every(tok => hay.includes(tok))) return false;
    }
    return true;
  });
}

function renderTodoTable() {
  const list = getFilteredTodos();
  const tbody = document.getElementById('todoTableBody');
  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:#605E5C;">조건에 일치하는 할 일이 없습니다.</td></tr>`;
    document.getElementById('tableDetailHost').innerHTML = `<div class="detail-card"><p class="muted">표시할 항목이 없습니다.</p></div>`;
    return;
  }

  if (!state.selectedTodoId || !list.some(t => t.id === state.selectedTodoId)) {
    state.selectedTodoId = list[0].id;
  }

  const selIdx = list.findIndex(t => t.id === state.selectedTodoId);
  document.getElementById('selectedRowHint').textContent =
    `선택 행: #${state.selectedTodoId} (${selIdx + 1}순위) · 행 클릭 또는 드래그 정렬`;

  tbody.innerHTML = list.map((t, idx) => {
    const isSel = t.id === state.selectedTodoId;
    const classes = [];
    if (isSel) classes.push('row-selected');
    else if (t.status === '완료') classes.push('row-done');
    else if (t.urgency === '긴급') classes.push('row-urgent');
    else if (t.is_follow_up_due) classes.push('row-followup');

    const pTag = t.parent_title ? `<span class="badge-parent">[${esc(t.parent_title)}]</span> ` : '';
    const fupBadge = t.is_follow_up_due ? `<span class="badge-fup">🔔확인필요</span>` : '';
    const naHtml = t.next_action ? `<div><span class="td-next-action">👉 ${esc(t.next_action)}</span></div>` : '';

    const dueTxt = t.due_date || '미배정';
    const fupTxt = t.follow_up_date ? `<div style="color:#92400E; font-size:11px;">🔔${esc(t.follow_up_date.slice(5))}</div>` : '';

    return `
      <tr class="${classes.join(' ')}" data-id="${t.id}" draggable="true">
        <td style="text-align:center;">${idx + 1}</td>
        <td>${esc(t.urgency)}</td>
        <td>${t.is_milestone ? '🎯 큰 할일' : '⚡ 상세'}</td>
        <td>
          <div class="td-title-main">${pTag}${esc(t.title)}${fupBadge}</div>
          ${naHtml}
        </td>
        <td><div>${esc(dueTxt)}</div>${fupTxt}</td>
        <td>${esc(t.department || '-')}</td>
        <td>${esc(t.assignee || '-')}</td>
        <td>${esc(t.status)}</td>
      </tr>
    `;
  }).join('');

  tbody.querySelectorAll('tr[data-id]').forEach(tr => {
    const tid = Number(tr.dataset.id);
    tr.addEventListener('click', () => {
      state.selectedTodoId = tid;
      renderTodoTable();
    });
    tr.addEventListener('dragstart', () => { state.dragSrcId = tid; });
    tr.addEventListener('dragover', e => e.preventDefault());
    tr.addEventListener('drop', async e => {
      e.preventDefault();
      if (!state.dragSrcId || state.dragSrcId === tid) return;
      const ids = list.map(x => x.id);
      const from = ids.indexOf(state.dragSrcId);
      const to = ids.indexOf(tid);
      if (from < 0 || to < 0) return;
      ids.splice(from, 1);
      ids.splice(to, 0, state.dragSrcId);
      await api('/api/todos/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ordered_ids: ids }),
      });
      await loadBootstrap();
    });
  });

  renderDetailEditor(state.selectedTodoId, 'tableDetailHost', false);
}

// ============================================================================
// 1-B. 🎯 큰 할 일 · 상세 할 일 계층 보드 (큰 할 일 밑에는 상세 할 일만 허용)
// ============================================================================
function renderHierarchyView() {
  const bigTasks = state.todos.filter(t => t.is_milestone);
  const standaloneTasks = state.todos.filter(t => !t.is_milestone && !t.parent_id && t.status !== '완료');

  if (!state.selectedTodoId && state.todos.length > 0) {
    state.selectedTodoId = (bigTasks[0] || state.todos[0]).id;
  }

  let html = '';
  if (bigTasks.length === 0) {
    html += `<div class="card"><p class="muted">등록된 🎯 큰 할 일(프로젝트/큰 납기)이 없습니다. 우측 상단 [➕ 새 할 일 등록]에서 업무 성격을 '프로젝트/큰 납기'로 등록해 보세요.</p></div>`;
  } else {
    for (const bt of bigTasks) {
      // 큰 할 일 밑에는 상세 할 일(!c.is_milestone)만 연결됨
      const children = state.todos.filter(c => c.parent_id === bt.id && !c.is_milestone);
      const total = children.length;
      const done = children.filter(c => c.status === '완료').length;
      const pct = total > 0 ? Math.round((done / total) * 100) : (bt.status === '완료' ? 100 : 0);

      html += `
        <div class="big-task-card ${state.selectedTodoId === bt.id ? 'selected' : ''}">
          <div class="big-task-top" onclick="selectHierarchyTodo(${bt.id})">
            <div>
              <strong>🎯 #${bt.id} ${esc(bt.title)}</strong>
              <span class="muted"> (${bt.status} · 기한: ${esc(bt.due_date || '미배정')})</span>
              ${bt.next_action ? `<div><span class="td-next-action">👉 ${esc(bt.next_action)}</span></div>` : ''}
            </div>
            <button class="btn sm primary" onclick="event.stopPropagation(); openAddChildModal(${bt.id})">➕ 하위 상세 할 일 추가</button>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%;"></div></div>
          <div class="muted">상세 할 일 진행률: ${done} / ${total}건 (${pct}%)</div>
          <div class="sub-task-list">
            ${children.length === 0 ? `<div class="muted">연결된 상세 할 일이 아직 없습니다.</div>` : children.map(ch => `
              <div class="sub-task-row ${state.selectedTodoId === ch.id ? 'selected' : ''}" onclick="selectHierarchyTodo(${ch.id})">
                <div>
                  <span style="${ch.status === '완료' ? 'text-decoration:line-through; color:#8A8886;' : 'font-weight:600;'}">
                    ⚡ ${esc(ch.title)}
                  </span>
                  ${ch.is_follow_up_due ? `<span class="badge-fup">🔔확인필요</span>` : ''}
                  ${ch.next_action ? `<div style="font-size:11px; color:#0F6CBD;">👉 ${esc(ch.next_action)}</div>` : ''}
                </div>
                <div class="muted">${esc(ch.due_date || '미배정')} · ${esc(ch.status)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }
  }

  if (standaloneTasks.length > 0) {
    html += `
      <div class="card">
        <h4 style="margin:0 0 8px 0;">⚡ 단독 실행 / 미연결 상세 할 일 (${standaloneTasks.length}건)</h4>
        <div class="sub-task-list" style="border-left-color:#E1DFDD;">
          ${standaloneTasks.map(st => `
            <div class="sub-task-row ${state.selectedTodoId === st.id ? 'selected' : ''}" onclick="selectHierarchyTodo(${st.id})">
              <div>
                <span style="font-weight:600;">⚡ ${esc(st.title)}</span>
                ${st.next_action ? `<div style="font-size:11px; color:#0F6CBD;">👉 ${esc(st.next_action)}</div>` : ''}
              </div>
              <div class="muted">${esc(st.due_date || '미배정')} · ${esc(st.status)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  document.getElementById('hierarchyBoardHost').innerHTML = html;
  if (state.selectedTodoId) {
    renderDetailEditor(state.selectedTodoId, 'hierarchyDetailHost', false);
  }
}

window.selectHierarchyTodo = (tid) => {
  state.selectedTodoId = tid;
  renderHierarchyView();
};

window.openAddChildModal = (parentBigTodoId) => {
  openNewTodoModal({ forceChildOf: parentBigTodoId });
};

// ============================================================================
// 1-C. 📅 달력 (월간 / 주간)
// ============================================================================
function renderCalendarView() {
  const bigTasks = state.todos.filter(t => t.is_milestone);
  const msBar = document.getElementById('calMilestoneBar');
  msBar.innerHTML = `
    <button class="pill ${state.calMilestoneFilter === null ? 'active' : ''}" onclick="setCalMilestone(null)">📋 전체 일정 보기</button>
    ${bigTasks.map(m => `
      <button class="pill ${state.calMilestoneFilter === m.id ? 'active' : ''}" onclick="setCalMilestone(${m.id})">
        🎯 ${esc(m.title.slice(0, 16))}
      </button>
    `).join('')}
  `;

  const anchor = state.calAnchor || new Date(state.today + 'T00:00:00');
  const y = anchor.getFullYear();
  const m = anchor.getMonth();
  document.getElementById('calTitleLabel').textContent =
    state.calSpan === 'month' ? `📅 ${y}년 ${m + 1}월 (🎯 목표기한 · 🔔 다음확인일)` : `📅 ${y}년 ${m + 1}월 주간 보기`;

  const visible = state.todos.filter(t => {
    if (!state.calShowDone && t.status === '완료') return false;
    if (state.calMilestoneFilter !== null && t.id !== state.calMilestoneFilter && t.parent_id !== state.calMilestoneFilter) return false;
    return true;
  });

  const eventsByDate = {};
  const unassigned = [];
  for (const t of visible) {
    if (t.due_date) {
      (eventsByDate[t.due_date] ||= []).push({ kind: 'due', todo: t });
    }
    if (t.follow_up_date) {
      (eventsByDate[t.follow_up_date] ||= []).push({ kind: 'fup', todo: t });
    }
    if (!t.due_date && !t.follow_up_date) {
      unassigned.push(t);
    }
  }

  let days = [];
  if (state.calSpan === 'month') {
    const first = new Date(y, m, 1);
    const start = new Date(y, m, 1 - first.getDay());
    for (let i = 0; i < 35; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push(d);
    }
  } else {
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - anchor.getDay());
    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      days.push(d);
    }
  }

  const fmtDate = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const grid = document.getElementById('calGridBody');
  grid.innerHTML = days.map(d => {
    const ds = fmtDate(d);
    const isMuted = state.calSpan === 'month' && d.getMonth() !== m;
    const isToday = ds === state.today;
    const evs = eventsByDate[ds] || [];
    return `
      <div class="cal-cell ${isMuted ? 'muted' : ''}">
        <div class="cal-day-num ${isToday ? 'today' : ''}">${isToday ? `${d.getDate()} 오늘` : d.getDate()}</div>
        ${evs.map(ev => {
          const td = ev.todo;
          const cls = ev.kind === 'fup' ? 'fup' : (td.urgency === '긴급' ? 'urgent' : 'due');
          const icon = ev.kind === 'fup' ? '🔔' : '🎯';
          return `<div class="cal-chip ${cls}" title="${esc(td.title)}" onclick="openCalDrawer(${td.id})">${icon} ${esc(td.title)}</div>`;
        }).join('')}
      </div>
    `;
  }).join('');

  const unBox = document.getElementById('calUnassignedBox');
  if (unassigned.length === 0) {
    unBox.innerHTML = `<span class="muted">📥 기한·확인일이 모두 비어 있는 미배정 항목이 없습니다.</span>`;
  } else {
    unBox.innerHTML = `
      <div style="font-weight:700; margin-bottom:6px;">📥 미배정 보관함 (${unassigned.length}건 — 클릭하여 기한 또는 다음 확인일 지정)</div>
      <div style="display:flex; gap:6px; flex-wrap:wrap;">
        ${unassigned.map(u => `<button class="btn sm" onclick="openCalDrawer(${u.id})">📥 ${esc(u.title)}</button>`).join('')}
      </div>
    `;
  }

  const splitWrap = document.getElementById('calSplitContainer');
  const drawer = document.getElementById('calDetailHost');
  if (state.calSelectedTodoId) {
    splitWrap.classList.add('with-drawer');
    drawer.classList.remove('hidden');
    renderDetailEditor(state.calSelectedTodoId, 'calDetailHost', true);
  } else {
    splitWrap.classList.remove('with-drawer');
    drawer.classList.add('hidden');
  }
}

window.setCalMilestone = (id) => {
  state.calMilestoneFilter = state.calMilestoneFilter === id ? null : id;
  renderCalendarView();
};
window.openCalDrawer = (tid) => {
  state.calSelectedTodoId = tid;
  renderCalendarView();
};

// ============================================================================
// 공용 우측 세부 정보 편집 패널 (엄격한 2단계 계층 규칙 반영)
// ============================================================================
function renderDetailEditor(todoId, hostElementId, showCloseBtn) {
  const host = document.getElementById(hostElementId);
  const t = state.todos.find(x => x.id === todoId);
  if (!t) {
    host.innerHTML = `<div class="detail-card"><p class="muted">선택된 할 일을 찾을 수 없습니다.</p></div>`;
    return;
  }

  const bigTasks = state.todos.filter(x => x.is_milestone && x.id !== t.id);
  const childDetails = state.todos.filter(x => x.parent_id === t.id && !x.is_milestone);
  const isDone = t.status === '완료';

  // 계층 규칙:
  // 1) 큰 할 일(납기)인 경우 상위 큰 할 일 선택 불가(disabled)
  // 2) 이미 하위 상세 할 일이 있는 큰 할 일은 '실행'으로 강등 불가
  // 3) 상위 큰 할 일이 지정된 상태에서는 '납기'(큰 할 일)로 변경 불가
  const lockLevelToBig = childDetails.length > 0;
  const lockLevelToSmall = Boolean(t.parent_id);
  const disableParentSelect = t.is_milestone || lockLevelToBig;

  let childBoxHtml = '';
  if (t.is_milestone) {
    childBoxHtml = `
      <div class="child-summary-box">
        <div class="child-summary-hdr">
          <span>⚡ 하위 상세 할 일 (${childDetails.length}건 · 큰 할 일 밑에는 상세 할 일만 가능)</span>
          <button class="btn sm primary" onclick="openAddChildModal(${t.id})">➕ 상세 할 일 추가</button>
        </div>
        ${childDetails.length === 0 ? `<div class="muted">연결된 상세 할 일이 없습니다.</div>` : childDetails.map(ch => `
          <div class="child-mini-item" onclick="selectDetailItem(${ch.id})">
            <span style="${ch.status === '완료' ? 'text-decoration:line-through; color:#8A8886;' : ''}">⚡ ${esc(ch.title)}</span>
            <span class="muted">${esc(ch.due_date || '미배정')} · ${esc(ch.status)}</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  host.innerHTML = `
    <div class="detail-card">
      <div class="detail-header">
        <h4>🔍 #${t.id} 세부 정보 및 단계 실행</h4>
        ${showCloseBtn ? `<button class="btn sm" id="btnCloseCalDrawer">✕</button>` : ''}
      </div>

      <div class="three-col" style="margin-bottom:8px;">
        <button class="btn ${isDone ? '' : 'primary'}" id="edQuickDone">${isDone ? '↩️ 진행중 복구' : '✅ 즉시 완료'}</button>
        <select id="edStatus">
          ${['접수', '진행중', '평가/검증', '완료', '보류'].map(s => `<option value="${s}" ${t.status === s ? 'selected' : ''}>${s}</option>`).join('')}
        </select>
        <select id="edUrgency">
          ${['긴급', '높음', '보통', '낮음'].map(u => `<option value="${u}" ${t.urgency === u ? 'selected' : ''}>${u}</option>`).join('')}
        </select>
      </div>

      <div class="form-group">
        <label>할 일 키워드 (제목)</label>
        <input type="text" id="edTitle" value="${esc(t.title)}" />
      </div>

      <div class="taskflow-callout">
        <div class="callout-tip">⚡ 단계적 실행 & 대기 추적 (현재 스텝을 마쳤다면 아래 다음 행동만 갈아끼우세요)</div>
        <div class="form-group">
          <label>👉 다음 행동 (지금 당장 손댈 가장 작은 행동 1줄)</label>
          <input type="text" id="edNextAction" value="${esc(t.next_action || '')}" placeholder="예: EQP-01 파라미터 캡처 후 공정팀 김OO에게 확인 요청" />
        </div>
        <div class="two-col">
          <div class="form-group" style="margin:0;">
            <label><input type="checkbox" id="edHasDue" ${t.due_date ? 'checked' : ''} /> 🎯 목표 기한 설정</label>
            <input type="date" id="edDueDate" value="${esc(t.due_date || state.today)}" ${t.due_date ? '' : 'disabled'} />
          </div>
          <div class="form-group" style="margin:0;">
            <label><input type="checkbox" id="edHasFup" ${t.follow_up_date ? 'checked' : ''} /> 🔔 다음 확인일 설정</label>
            <input type="date" id="edFupDate" value="${esc(t.follow_up_date || state.today)}" ${t.follow_up_date ? '' : 'disabled'} />
          </div>
        </div>
      </div>

      ${childBoxHtml}

      <div class="two-col">
        <div class="form-group">
          <label>업무 성격</label>
          <select id="edTaskLevel" ${lockLevelToBig || lockLevelToSmall ? 'disabled' : ''}>
            <option value="실행" ${!t.is_milestone ? 'selected' : ''}>일반/단독 실행 (상세 할 일)</option>
            <option value="납기" ${t.is_milestone ? 'selected' : ''}>🎯 프로젝트/큰 납기 (큰 할 일)</option>
          </select>
        </div>
        <div class="form-group">
          <label>상위 큰 할 일</label>
          <select id="edParentId" ${disableParentSelect ? 'disabled' : ''}>
            <option value="">(상위 큰 할 일 없음)</option>
            ${bigTasks.map(m => `<option value="${m.id}" ${t.parent_id === m.id ? 'selected' : ''}>🎯 #${m.id} ${esc(m.title)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="hierarchy-rule-msg" id="edHierarchyHint">
        ${t.is_milestone
          ? '※ 큰 할 일(프로젝트/큰 납기) 밑에는 상세 할 일만 들어갈 수 있습니다 (큰 할 일 중첩 불가).'
          : (t.parent_id ? '※ 상위 큰 할 일에 연결된 상세 할 일입니다.' : '※ 단독 실행 또는 상위 큰 할 일에 연결 가능한 상세 할 일입니다.')}
      </div>

      <div class="three-col">
        <div class="form-group"><label>의뢰 부서</label><input type="text" id="edDept" list="dlDepartment" value="${esc(t.department || '')}" /></div>
        <div class="form-group"><label>의뢰자</label><input type="text" id="edReq" list="dlRequester" value="${esc(t.requester || '')}" /></div>
        <div class="form-group"><label>담당자</label><input type="text" id="edAsg" list="dlAssignee" value="${esc(t.assignee || '유철형')}" /></div>
      </div>

      <div class="three-col">
        <div class="form-group"><label>Product</label><input type="text" id="edProd" list="dlProduct" value="${esc(t.product || '')}" /></div>
        <div class="form-group"><label>Step</label><input type="text" id="edStep" list="dlStep" value="${esc(t.step || '')}" /></div>
        <div class="form-group"><label>설비</label><input type="text" id="edEqp" list="dlEquipment" value="${esc(t.equipment || '')}" /></div>
      </div>

      <div class="two-col">
        <div class="form-group"><label>Lot ID</label><input type="text" id="edLot" list="dlLotId" value="${esc(t.lot_id || '')}" /></div>
        <div class="form-group"><label>연관 Recipe ID</label><input type="text" id="edRec" list="dlRecipeId" value="${esc(t.recipe_id || '')}" /></div>
      </div>

      <div class="form-group">
        <label>상세 메모 / 조치 이력</label>
        <textarea id="edContent" rows="4">${esc(t.content || '')}</textarea>
      </div>

      <!-- 체크박스 활성화형 Ctrl+V 증빙 이미지 -->
      <div class="paste-zone ${state.detailPasteArmedForId === t.id ? 'active-paste' : ''}" id="edPasteZone">
        <label><input type="checkbox" id="edPasteArm" ${state.detailPasteArmedForId === t.id ? 'checked' : ''} /> 📋 <b>클립보드 캡처 붙여넣기 대기 (체크 후 Ctrl+V 누르면 즉시 첨부)</b></label>
        <div class="thumb-strip">
          ${(t.attachments || []).map(a => `
            <div class="thumb-item">
              <img src="/media/attachments/${esc(a.file_name)}" onclick="openLightbox('/media/attachments/${esc(a.file_name)}', '${esc(a.file_name)}')" />
              <button class="thumb-del" onclick="deleteAtt(${a.id})">✕</button>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="muted" style="margin-top:8px;">등록: ${esc(t.created_at || '-')} | 수정: ${esc(t.updated_at || '-')}</div>
      <div class="form-row" style="margin-top:8px; justify-content:space-between;">
        <button class="btn primary" style="flex:1;" id="edSaveBtn">💾 변경사항 저장</button>
        <button class="btn danger" id="edDelBtn">🗑️ 삭제</button>
      </div>
    </div>
  `;

  if (showCloseBtn) {
    document.getElementById('btnCloseCalDrawer')?.addEventListener('click', () => {
      state.calSelectedTodoId = null;
      renderCalendarView();
    });
  }

  document.getElementById('edHasDue').addEventListener('change', e => {
    document.getElementById('edDueDate').disabled = !e.target.checked;
  });
  document.getElementById('edHasFup').addEventListener('change', e => {
    document.getElementById('edFupDate').disabled = !e.target.checked;
  });

  // 실시간 계층 규칙 동기화 (편집 패널)
  const edLvlEl = document.getElementById('edTaskLevel');
  const edParEl = document.getElementById('edParentId');
  edLvlEl.addEventListener('change', () => {
    if (edLvlEl.value === '납기') {
      edParEl.value = '';
      edParEl.disabled = true;
      document.getElementById('edHierarchyHint').textContent =
        '※ 큰 할 일(프로젝트/큰 납기) 밑에는 상세 할 일만 들어갈 수 있습니다 (큰 할 일 중첩 불가).';
    } else {
      edParEl.disabled = false;
      document.getElementById('edHierarchyHint').textContent =
        '※ 단독 실행 또는 상위 큰 할 일에 연결 가능한 상세 할 일입니다.';
    }
  });
  edParEl.addEventListener('change', () => {
    if (edParEl.value) {
      edLvlEl.value = '실행';
      edLvlEl.disabled = true;
      document.getElementById('edHierarchyHint').textContent =
        '※ 상위 큰 할 일에 연결된 상세 할 일입니다.';
    } else if (!lockLevelToBig) {
      edLvlEl.disabled = false;
    }
  });

  document.getElementById('edPasteArm').addEventListener('change', e => {
    state.detailPasteArmedForId = e.target.checked ? t.id : null;
    document.getElementById('edPasteZone').classList.toggle('active-paste', e.target.checked);
  });

  document.getElementById('edQuickDone').addEventListener('click', async () => {
    await api(`/api/todos/${t.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: isDone ? '진행중' : '완료' }),
    });
    await loadBootstrap();
  });

  document.getElementById('edSaveBtn').addEventListener('click', async () => {
    try {
      await api(`/api/todos/${t.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: document.getElementById('edTitle').value,
          next_action: document.getElementById('edNextAction').value,
          due_date: document.getElementById('edHasDue').checked ? document.getElementById('edDueDate').value : '',
          follow_up_date: document.getElementById('edHasFup').checked ? document.getElementById('edFupDate').value : '',
          status: document.getElementById('edStatus').value,
          urgency: document.getElementById('edUrgency').value,
          task_level: document.getElementById('edTaskLevel').value,
          parent_id: document.getElementById('edParentId').value || null,
          department: document.getElementById('edDept').value,
          requester: document.getElementById('edReq').value,
          assignee: document.getElementById('edAsg').value,
          product: document.getElementById('edProd').value,
          step: document.getElementById('edStep').value,
          equipment: document.getElementById('edEqp').value,
          lot_id: document.getElementById('edLot').value,
          recipe_id: document.getElementById('edRec').value,
          content: document.getElementById('edContent').value,
        }),
      });
      await loadBootstrap();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('edDelBtn').addEventListener('click', async () => {
    if (!confirm(`#${t.id} '${t.title}' 항목을 삭제할까요?`)) return;
    await api(`/api/todos/${t.id}`, { method: 'DELETE' });
    if (state.selectedTodoId === t.id) state.selectedTodoId = null;
    if (state.calSelectedTodoId === t.id) state.calSelectedTodoId = null;
    await loadBootstrap();
  });
}

window.selectDetailItem = (tid) => {
  state.selectedTodoId = tid;
  renderAllCurrentViews();
};

window.deleteAtt = async (attId) => {
  await api(`/api/attachments/${attId}`, { method: 'DELETE' });
  await loadBootstrap();
};

// ============================================================================
// MODAL 1: ➕ 새 할 일 등록 (큰 할 일 중첩 원천 차단)
// ============================================================================
function openNewTodoModal(opts = {}) {
  const bigTasks = state.todos.filter(t => t.is_milestone && t.status !== '완료');
  const parSel = document.getElementById('ntParentId');
  parSel.innerHTML = `<option value="">(상위 큰 할 일 없음 - 단독 건)</option>` +
    bigTasks.map(m => `<option value="${m.id}">🎯 #${m.id} ${esc(m.title)}</option>`).join('');

  document.getElementById('ntTitle').value = '';
  document.getElementById('ntNextAction').value = '';
  document.getElementById('ntHasFollowup').checked = false;
  document.getElementById('ntFollowupDate').disabled = true;
  document.getElementById('ntFollowupDate').value = state.today;
  document.getElementById('ntNoDue').checked = false;
  document.getElementById('ntDueDate').disabled = false;
  document.getElementById('ntDueDate').value = state.today;
  document.getElementById('ntUrgency').value = '보통';
  document.getElementById('ntDepartment').value = '';
  document.getElementById('ntRequester').value = '';
  document.getElementById('ntAssignee').value = '유철형';
  document.getElementById('ntProduct').value = '';
  document.getElementById('ntStep').value = '';
  document.getElementById('ntEquipment').value = '';
  document.getElementById('ntLotId').value = '';
  document.getElementById('ntRecipeId').value = '';
  document.getElementById('ntContent').value = '';
  state.newTodoPastedBlobs = [];
  document.getElementById('ntPastePreview').innerHTML = '';
  document.getElementById('ntPasteArm').checked = true;

  const lvlSel = document.getElementById('ntTaskLevel');
  if (opts.forceChildOf) {
    document.getElementById('newTodoModalTitle').textContent = '➕ 하위 상세 할 일 추가';
    lvlSel.value = '실행';
    lvlSel.disabled = true;
    parSel.value = String(opts.forceChildOf);
    parSel.disabled = true;
    document.getElementById('ntHierarchyHint').textContent =
      '※ 선택한 큰 할 일(프로젝트/큰 납기)의 하위 상세 할 일로 고정 등록됩니다.';
  } else {
    document.getElementById('newTodoModalTitle').textContent = '➕ 새 할 일 등록';
    lvlSel.value = '실행';
    lvlSel.disabled = false;
    parSel.value = '';
    parSel.disabled = false;
    document.getElementById('ntHierarchyHint').textContent =
      '※ 큰 할 일(프로젝트/큰 납기) 밑에는 상세 할 일만 들어갈 수 있습니다 (큰 할 일 중첩 불가).';
  }

  document.getElementById('newTodoModal').classList.remove('hidden');
  document.getElementById('ntTitle').focus();
}

function syncNewTodoHierarchyUi() {
  const lvlSel = document.getElementById('ntTaskLevel');
  const parSel = document.getElementById('ntParentId');
  const hint = document.getElementById('ntHierarchyHint');

  if (lvlSel.value === '납기') {
    parSel.value = '';
    parSel.disabled = true;
    hint.textContent = '※ 큰 할 일(프로젝트/큰 납기)은 최상위 항목으로 등록되며, 다른 큰 할 일의 하위로 들어갈 수 없습니다.';
  } else {
    parSel.disabled = false;
    if (parSel.value) {
      lvlSel.value = '실행';
      lvlSel.disabled = true;
      hint.textContent = '※ 상위 큰 할 일에 연결된 상세 할 일로 등록됩니다.';
    } else {
      lvlSel.disabled = false;
      hint.textContent = '※ 큰 할 일(프로젝트/큰 납기) 밑에는 상세 할 일만 들어갈 수 있습니다 (큰 할 일 중첩 불가).';
    }
  }
}

// ============================================================================
// 전역 Ctrl+V 클립보드 이미지 붙여넣기 핸들러
// ============================================================================
document.addEventListener('paste', async (e) => {
  const items = e.clipboardData?.items || [];
  const imgFiles = [];
  for (const it of items) {
    if (it.type.startsWith('image/')) {
      const f = it.getAsFile();
      if (f) imgFiles.push(f);
    }
  }
  if (imgFiles.length === 0) return;

  const newModalOpen = !document.getElementById('newTodoModal').classList.contains('hidden');
  if (newModalOpen && document.getElementById('ntPasteArm').checked) {
    e.preventDefault();
    for (const f of imgFiles) {
      state.newTodoPastedBlobs.push(f);
      const url = URL.createObjectURL(f);
      const div = document.createElement('div');
      div.className = 'thumb-item';
      div.innerHTML = `<img src="${url}" />`;
      document.getElementById('ntPastePreview').appendChild(div);
    }
    return;
  }

  if (state.detailPasteArmedForId) {
    e.preventDefault();
    for (const f of imgFiles) {
      const fd = new FormData();
      fd.append('file', f, 'clipboard_capture.png');
      await api(`/api/todos/${state.detailPasteArmedForId}/attachments`, { method: 'POST', body: fd });
    }
    await loadBootstrap();
  }
});

// ============================================================================
// TAB 2~5 렌더링 (레시피 확인 · 등록/매핑 · 횡전개/Diff · 기준정보/백업)
// ============================================================================
function renderRecipeCheckView() {
  const prods = state.autocomplete.product || [];
  const steps = state.autocomplete.step || [];
  const pSel = document.getElementById('rcFilterProd');
  const sSel = document.getElementById('rcFilterStep');
  const curP = pSel.value;
  const curS = sSel.value;
  pSel.innerHTML = `<option value="">Product 전체</option>` + prods.map(p => `<option value="${esc(p)}" ${curP === p ? 'selected' : ''}>${esc(p)}</option>`).join('');
  sSel.innerHTML = `<option value="">Step 전체</option>` + steps.map(s => `<option value="${esc(s)}" ${curS === s ? 'selected' : ''}>${esc(s)}</option>`).join('');

  const kw = (document.getElementById('rcSearchInput').value || '').trim().toLowerCase();
  const handlers = state.recipes.handlers.filter(h => {
    if (curP && h.product !== curP) return false;
    if (curS && h.step !== curS) return false;
    if (kw && !`${h.name} ${h.condition_desc || ''} ${h.product || ''}`.toLowerCase().includes(kw)) return false;
    return true;
  });

  if (handlers.length > 0 && !handlers.some(h => h.id === state.selectedHandlerId)) {
    state.selectedHandlerId = handlers[0].id;
  }

  const tbody = document.getElementById('handlerCheckTableBody');
  tbody.innerHTML = handlers.length === 0
    ? `<tr><td colspan="9" style="text-align:center; padding:16px;" class="muted">조건에 맞는 Handler Recipe가 없습니다.</td></tr>`
    : handlers.map(h => `
      <tr class="${h.id === state.selectedHandlerId ? 'row-selected' : ''}" onclick="selectHandlerCheck(${h.id})">
        <td>${h.id}</td>
        <td><b>${esc(h.name)}</b></td>
        <td>${esc(h.version)}</td>
        <td>${esc(h.product || '-')}</td>
        <td>${esc(h.step || '-')}</td>
        <td>${esc(h.module || '-')}</td>
        <td>${esc(h.equipment || '-')}</td>
        <td>${esc(h.condition_desc || '-')}</td>
        <td><button class="btn sm" onclick="event.stopPropagation(); openEditRecipeModal(${h.id})">✏️ 수정</button></td>
      </tr>
    `).join('');

  const selH = state.recipes.handlers.find(h => h.id === state.selectedHandlerId);
  const vHost = document.getElementById('linkedVisionsHost');
  if (!selH) {
    document.getElementById('selectedHandlerTitle').textContent = '🔗 연결된 Vision Recipe 구성';
    vHost.innerHTML = `<p class="muted">Handler를 선택하세요.</p>`;
    return;
  }

  document.getElementById('selectedHandlerTitle').textContent =
    `🔗 [${selH.name} (${selH.version})] 연결된 Vision Recipe (${(selH.linked_visions || []).length}개)`;

  if (!selH.linked_visions || selH.linked_visions.length === 0) {
    vHost.innerHTML = `<p class="muted">이 Handler에 연결된 Vision Recipe가 없습니다.</p>`;
    return;
  }

  vHost.innerHTML = selH.linked_visions.map(v => `
    <div class="vision-card">
      <div class="section-hdr">
        <div><strong>[순서 ${v.seq_order}] 📷 ${esc(v.name)} (${esc(v.version)})</strong><div class="muted">${esc(v.description || '')}</div></div>
        <button class="btn sm" onclick="openEditRecipeModal(${v.id})">✏️ Vision 수정</button>
      </div>
      <div class="two-col">
        <div>
          <div style="font-weight:700; font-size:11.5px; margin-bottom:4px;">🔧 주요 파라미터</div>
          ${(v.key_params || []).length === 0 ? `<div class="muted">없음</div>` : `
            <table class="clean-table">
              <thead><tr><th>파라미터</th><th>설정값</th></tr></thead>
              <tbody>${v.key_params.map(kp => `<tr><td>${esc(kp.param)}</td><td><b>${esc(kp.value)}</b></td></tr>`).join('')}</tbody>
            </table>
          `}
        </div>
        <div>
          <div style="font-weight:700; font-size:11.5px; margin-bottom:4px;">🕒 최근 변경점</div>
          ${(v.recent_changes || []).length === 0 ? `<div class="muted">변경 이력 없음</div>` : v.recent_changes.map(c => `
            <div style="font-size:11.5px; margin-bottom:4px;">
              • <b>${esc(c.change_type)}</b> (${esc(c.before_val)} → ${esc(c.after_val)})<br/>
              <span class="muted">${esc(c.change_reason || '-')} (${esc(c.created_at)})</span>
            </div>
          `).join('')}
        </div>
      </div>
    </div>
  `).join('');
}

window.selectHandlerCheck = (hid) => {
  state.selectedHandlerId = hid;
  renderRecipeCheckView();
};

function renderRecipeManageView() {
  const list = state.rmRecipeType === 'HANDLER' ? state.recipes.handlers : state.recipes.visions;
  const tbody = document.getElementById('recipeManageTableBody');
  tbody.innerHTML = list.map(r => `
    <tr>
      <td>${r.id}</td>
      <td>${esc(r.recipe_type)}</td>
      <td><b>${esc(r.name)}</b></td>
      <td>${esc(r.version)}</td>
      <td>${esc(r.equipment || '-')}</td>
      <td>${esc(r.setup_date || '-')}</td>
      <td>${esc(r.description || '-')}</td>
      <td>
        <button class="btn sm" onclick="openEditRecipeModal(${r.id})">✏️ 수정</button>
        <button class="btn sm danger" onclick="deleteRecipeItem(${r.id})">삭제</button>
      </td>
    </tr>
  `).join('');

  document.getElementById('mapHandlerSel').innerHTML = state.recipes.handlers.map(h => `<option value="${h.id}">${esc(h.name)} (${esc(h.version)})</option>`).join('');
  document.getElementById('mapVisionSel').innerHTML = state.recipes.visions.map(v => `<option value="${v.id}">${esc(v.name)} (${esc(v.version)})</option>`).join('');
  document.getElementById('mapListHost').innerHTML = state.recipes.maps.map(m => `
    <div class="child-mini-item">
      <span>🔗 <b>${esc(m.handler_name)}</b> → [순서 ${m.seq_order}] 📷 <b>${esc(m.vision_name)}</b></span>
      <button class="btn sm danger" onclick="unmapHV(${m.id})">연결 해제</button>
    </div>
  `).join('');
}

window.deleteRecipeItem = async (rid) => {
  if (!confirm('이 레시피를 삭제할까요?')) return;
  await api(`/api/recipes/${rid}`, { method: 'DELETE' });
  await loadBootstrap();
};

window.unmapHV = async (mid) => {
  await api(`/api/recipe-map/${mid}`, { method: 'DELETE' });
  await loadBootstrap();
};

function openNewRecipeModal() {
  document.getElementById('recipeModalTitle').textContent = `➕ 신규 ${state.rmRecipeType} Recipe 등록`;
  document.getElementById('rmEditId').value = '';
  document.getElementById('rmType').value = state.rmRecipeType;
  document.getElementById('rmType').disabled = false;
  document.getElementById('rmName').value = '';
  document.getElementById('rmVersion').value = 'v1.0';
  document.getElementById('rmEquipment').value = '';
  document.getElementById('rmSetupDate').value = state.today;
  document.getElementById('rmProduct').value = '';
  document.getElementById('rmStep').value = '';
  document.getElementById('rmModule').value = '';
  document.getElementById('rmPurpose').value = '';
  document.getElementById('rmDesc').value = '';
  document.getElementById('rmXml').value = '';
  document.getElementById('rmReason').value = '';
  document.getElementById('rmHandlerCondFields').style.display = state.rmRecipeType === 'HANDLER' ? 'grid' : 'none';
  document.getElementById('recipeModal').classList.remove('hidden');
}

window.openEditRecipeModal = (rid) => {
  const all = [...state.recipes.handlers, ...state.recipes.visions];
  const r = all.find(x => x.id === rid);
  if (!r) return;
  document.getElementById('recipeModalTitle').textContent = `✏️ Recipe 수정 (${r.name})`;
  document.getElementById('rmEditId').value = String(r.id);
  document.getElementById('rmType').value = r.recipe_type;
  document.getElementById('rmType').disabled = true;
  document.getElementById('rmName').value = r.name;
  document.getElementById('rmVersion').value = r.version || 'v1.0';
  document.getElementById('rmEquipment').value = r.equipment || '';
  document.getElementById('rmSetupDate').value = r.setup_date || state.today;
  document.getElementById('rmProduct').value = r.product || '';
  document.getElementById('rmStep').value = r.step || '';
  document.getElementById('rmModule').value = r.module || '';
  document.getElementById('rmPurpose').value = r.purpose || '';
  document.getElementById('rmDesc').value = r.description || '';
  document.getElementById('rmXml').value = r.xml_content || '';
  document.getElementById('rmReason').value = '';
  document.getElementById('rmHandlerCondFields').style.display = r.recipe_type === 'HANDLER' ? 'grid' : 'none';
  document.getElementById('recipeModal').classList.remove('hidden');
};

function renderDeployDiffView() {
  if (!document.getElementById('diffFolderA').value) {
    document.getElementById('diffFolderA').value = state.sampleFolderA;
    document.getElementById('diffFolderB').value = state.sampleFolderB;
  }
  const host = document.getElementById('rolloutsHost');
  if (state.rollouts.length === 0) {
    host.innerHTML = `<p class="muted">진행 중인 횡전개 프로젝트가 없습니다.</p>`;
    return;
  }
  host.innerHTML = state.rollouts.map(p => `
    <div class="big-task-card">
      <div class="big-task-top">
        <strong>🚀 ${esc(p.title)} (${esc(p.handler_name)} ${esc(p.target_version)})</strong>
        <button class="btn sm danger" onclick="deleteRolloutProj(${p.id})">삭제</button>
      </div>
      <div class="form-row" style="margin-top:8px;">
        ${(p.tasks || []).map(tk => `
          <div style="border:1px solid var(--border); padding:6px 10px; border-radius:4px; background:#FAF9F8;">
            <div style="font-weight:700; margin-bottom:4px;">${esc(tk.equipment)}</div>
            <select onchange="updateRolloutStatus(${tk.id}, this.value)">
              ${['대기', '진행중', '검증완료', '실패', '보류'].map(s => `<option value="${s}" ${tk.status === s ? 'selected' : ''}>${s}</option>`).join('')}
            </select>
          </div>
        `).join('')}
      </div>
    </div>
  `).join('');
}

window.updateRolloutStatus = async (taskId, status) => {
  await api(`/api/rollout-tasks/${taskId}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  await loadBootstrap();
};

window.deleteRolloutProj = async (pid) => {
  await api(`/api/rollouts/${pid}`, { method: 'DELETE' });
  await loadBootstrap();
};

function renderMasterBackupView() {
  const cat = document.getElementById('masterCatSel').value;
  const items = state.master.filter(m => m.category === cat);
  document.getElementById('masterListHost').innerHTML = items.map(m => `
    <div class="child-mini-item">
      <span>${esc(m.value)}</span>
      <button class="btn sm danger" onclick="deleteMasterItem(${m.id})">삭제</button>
    </div>
  `).join('');

  const logs = state.recipes.changes || [];
  document.getElementById('auditLogHost').innerHTML = logs.length === 0
    ? `<p class="muted">기록된 변경 감사 로그가 없습니다.</p>`
    : `<table class="clean-table">
        <thead><tr><th>일시</th><th>대상</th><th>유형</th><th>변경 전</th><th>변경 후</th><th>사유</th></tr></thead>
        <tbody>${logs.map(l => `<tr><td>${esc(l.created_at)}</td><td>${esc(l.target_name)}</td><td>${esc(l.change_type)}</td><td>${esc(l.before_val)}</td><td>${esc(l.after_val)}</td><td>${esc(l.change_reason)}</td></tr>`).join('')}</tbody>
      </table>`;
}

window.deleteMasterItem = async (id) => {
  await api(`/api/master/${id}`, { method: 'DELETE' });
  await loadBootstrap();
};

window.openLightbox = (src, caption) => {
  document.getElementById('lightboxImg').src = src;
  document.getElementById('lightboxCaption').textContent = caption;
  document.getElementById('lightboxModal').classList.remove('hidden');
};

// ============================================================================
// 이벤트 바인딩
// ============================================================================
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.nav-item').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('themeSelect').addEventListener('change', e => {
    document.body.className = e.target.value;
  });

  // 상단 KPI 바로가기
  document.getElementById('kpiUrgent').addEventListener('click', () => {
    switchTab('todos'); switchTodoSubview('table'); setQuickFilter('urgent');
  });
  document.getElementById('kpiOverdue').addEventListener('click', () => {
    switchTab('todos'); switchTodoSubview('table'); setQuickFilter('overdue');
  });
  document.getElementById('kpiFollowup').addEventListener('click', () => {
    switchTab('todos'); switchTodoSubview('table'); setQuickFilter('followup');
  });
  document.getElementById('kpiOpen').addEventListener('click', () => {
    switchTab('todos'); switchTodoSubview('table'); setQuickFilter('all');
  });
  document.getElementById('kpiHandler').addEventListener('click', () => {
    state.rmRecipeType = 'HANDLER'; switchTab('recipe-manage');
  });
  document.getElementById('kpiVision').addEventListener('click', () => {
    state.rmRecipeType = 'VISION'; switchTab('recipe-manage');
  });

  document.querySelectorAll('.sub-tab').forEach(btn => {
    btn.addEventListener('click', () => switchTodoSubview(btn.dataset.subview));
  });

  function setQuickFilter(qf) {
    state.quickFilter = qf;
    document.querySelectorAll('#quickFilterPills .pill').forEach(p => p.classList.toggle('active', p.dataset.qf === qf));
    renderTodoTable();
  }
  document.querySelectorAll('#quickFilterPills .pill').forEach(p => {
    p.addEventListener('click', () => setQuickFilter(p.dataset.qf));
  });

  document.getElementById('chkShowDone').addEventListener('change', e => {
    state.showDone = e.target.checked;
    renderTodoTable();
  });
  document.getElementById('todoSearchInput').addEventListener('input', e => {
    state.searchQuery = e.target.value;
    renderTodoTable();
  });

  // 우선순위 이동 버튼
  async function moveSelected(dir) {
    const list = getFilteredTodos();
    const ids = list.map(t => t.id);
    const idx = ids.indexOf(state.selectedTodoId);
    if (idx < 0) return;
    if (dir === 'up' && idx > 0) {
      [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
    } else if (dir === 'down' && idx < ids.length - 1) {
      [ids[idx + 1], ids[idx]] = [ids[idx], ids[idx + 1]];
    } else if (dir === 'top' && idx > 0) {
      const [item] = ids.splice(idx, 1);
      ids.unshift(item);
    } else return;
    await api('/api/todos/reorder', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ordered_ids: ids }),
    });
    await loadBootstrap();
  }
  document.getElementById('btnMoveUp').addEventListener('click', () => moveSelected('up'));
  document.getElementById('btnMoveDown').addEventListener('click', () => moveSelected('down'));
  document.getElementById('btnMoveTop').addEventListener('click', () => moveSelected('top'));

  // 새 할 일 모달
  document.getElementById('btnOpenNewTodo').addEventListener('click', () => openNewTodoModal());
  document.getElementById('btnCloseNewTodo').addEventListener('click', () => document.getElementById('newTodoModal').classList.add('hidden'));
  document.getElementById('btnCancelNewTodo').addEventListener('click', () => document.getElementById('newTodoModal').classList.add('hidden'));

  document.getElementById('ntHasFollowup').addEventListener('change', e => {
    document.getElementById('ntFollowupDate').disabled = !e.target.checked;
  });
  document.getElementById('ntNoDue').addEventListener('change', e => {
    document.getElementById('ntDueDate').disabled = e.target.checked;
  });
  document.getElementById('ntTaskLevel').addEventListener('change', syncNewTodoHierarchyUi);
  document.getElementById('ntParentId').addEventListener('change', syncNewTodoHierarchyUi);

  document.getElementById('btnSubmitNewTodo').addEventListener('click', async () => {
    try {
      const res = await api('/api/todos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: document.getElementById('ntTitle').value,
          next_action: document.getElementById('ntNextAction').value,
          follow_up_date: document.getElementById('ntHasFollowup').checked ? document.getElementById('ntFollowupDate').value : '',
          due_date: document.getElementById('ntNoDue').checked ? '' : document.getElementById('ntDueDate').value,
          task_level: document.getElementById('ntTaskLevel').value,
          parent_id: document.getElementById('ntParentId').value || null,
          urgency: document.getElementById('ntUrgency').value,
          department: document.getElementById('ntDepartment').value,
          requester: document.getElementById('ntRequester').value,
          assignee: document.getElementById('ntAssignee').value,
          product: document.getElementById('ntProduct').value,
          step: document.getElementById('ntStep').value,
          equipment: document.getElementById('ntEquipment').value,
          lot_id: document.getElementById('ntLotId').value,
          recipe_id: document.getElementById('ntRecipeId').value,
          content: document.getElementById('ntContent').value,
        }),
      });
      const newId = res.todo.id;
      for (const blob of state.newTodoPastedBlobs) {
        const fd = new FormData();
        fd.append('file', blob, 'clipboard_capture.png');
        await api(`/api/todos/${newId}/attachments`, { method: 'POST', body: fd });
      }
      state.selectedTodoId = newId;
      document.getElementById('newTodoModal').classList.add('hidden');
      await loadBootstrap();
    } catch (err) {
      alert(err.message);
    }
  });

  // 달력 내비게이션
  document.getElementById('btnCalPrev').addEventListener('click', () => {
    const d = new Date(state.calAnchor);
    if (state.calSpan === 'month') d.setMonth(d.getMonth() - 1);
    else d.setDate(d.getDate() - 7);
    state.calAnchor = d;
    renderCalendarView();
  });
  document.getElementById('btnCalToday').addEventListener('click', () => {
    state.calAnchor = new Date(state.today + 'T00:00:00');
    renderCalendarView();
  });
  document.getElementById('btnCalNext').addEventListener('click', () => {
    const d = new Date(state.calAnchor);
    if (state.calSpan === 'month') d.setMonth(d.getMonth() + 1);
    else d.setDate(d.getDate() + 7);
    state.calAnchor = d;
    renderCalendarView();
  });
  document.querySelectorAll('.cal-nav-opts .pill').forEach(p => {
    p.addEventListener('click', () => {
      state.calSpan = p.dataset.span;
      document.querySelectorAll('.cal-nav-opts .pill').forEach(x => x.classList.toggle('active', x.dataset.span === state.calSpan));
      renderCalendarView();
    });
  });
  document.getElementById('chkCalShowDone').addEventListener('change', e => {
    state.calShowDone = e.target.checked;
    renderCalendarView();
  });

  // 레시피 확인 & 관리
  document.getElementById('rcFilterProd').addEventListener('change', renderRecipeCheckView);
  document.getElementById('rcFilterStep').addEventListener('change', renderRecipeCheckView);
  document.getElementById('rcSearchInput').addEventListener('input', renderRecipeCheckView);
  document.getElementById('btnEditSelectedHandler').addEventListener('click', () => {
    if (state.selectedHandlerId) openEditRecipeModal(state.selectedHandlerId);
  });

  document.querySelectorAll('#rmTypeSwitch .pill').forEach(p => {
    p.addEventListener('click', () => {
      state.rmRecipeType = p.dataset.rtype;
      document.querySelectorAll('#rmTypeSwitch .pill').forEach(x => x.classList.toggle('active', x.dataset.rtype === state.rmRecipeType));
      renderRecipeManageView();
    });
  });
  document.getElementById('btnOpenNewRecipe').addEventListener('click', openNewRecipeModal);
  document.getElementById('btnCloseRecipeModal').addEventListener('click', () => document.getElementById('recipeModal').classList.add('hidden'));
  document.getElementById('btnCancelRecipeModal').addEventListener('click', () => document.getElementById('recipeModal').classList.add('hidden'));
  document.getElementById('btnSaveRecipeModal').addEventListener('click', async () => {
    const editId = document.getElementById('rmEditId').value;
    const body = {
      recipe_type: document.getElementById('rmType').value,
      name: document.getElementById('rmName').value,
      version: document.getElementById('rmVersion').value,
      equipment: document.getElementById('rmEquipment').value,
      setup_date: document.getElementById('rmSetupDate').value,
      product: document.getElementById('rmProduct').value,
      step: document.getElementById('rmStep').value,
      module: document.getElementById('rmModule').value,
      purpose: document.getElementById('rmPurpose').value,
      description: document.getElementById('rmDesc').value,
      xml_content: document.getElementById('rmXml').value,
      change_reason: document.getElementById('rmReason').value,
    };
    try {
      if (editId) {
        await api(`/api/recipes/${editId}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      } else {
        await api('/api/recipes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      }
      document.getElementById('recipeModal').classList.add('hidden');
      await loadBootstrap();
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('btnAddMap').addEventListener('click', async () => {
    await api('/api/recipe-map', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        handler_id: document.getElementById('mapHandlerSel').value,
        vision_id: document.getElementById('mapVisionSel').value,
        seq_order: document.getElementById('mapSeqInput').value,
      }),
    });
    await loadBootstrap();
  });

  // 횡전개 & Diff
  document.getElementById('btnOpenNewRollout').addEventListener('click', async () => {
    const title = prompt('횡전개 프로젝트 제목을 입력하세요:', 'Prod_Alpha Step01 조도 개선본 횡전개');
    if (!title) return;
    const eqps = state.autocomplete.equipment || ['EQP-01', 'EQP-02', 'EQP-03'];
    await api('/api/rollouts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, handler_name: 'HDL_ALPHA_ALIGN_01', target_version: 'v1.2', equipments: eqps }),
    });
    await loadBootstrap();
  });

  document.getElementById('btnRunFolderDiff').addEventListener('click', async () => {
    try {
      const res = await api('/api/diff/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          folder_a: document.getElementById('diffFolderA').value,
          folder_b: document.getElementById('diffFolderB').value,
        }),
      });
      document.getElementById('folderDiffResult').innerHTML = `
        <div style="margin-bottom:6px;">총 ${res.total}개 파일 중 <b>${res.diff_count}건</b> 차이 발견</div>
        <table class="clean-table">
          <thead><tr><th>상대 경로</th><th>상태</th><th>기준(A) SHA</th><th>대상(B) SHA</th></tr></thead>
          <tbody>${res.rows.map(r => `<tr><td>${esc(r.file)}</td><td><b>${esc(r.status)}</b></td><td>${esc(r.hash_a)}</td><td>${esc(r.hash_b)}</td></tr>`).join('')}</tbody>
        </table>
      `;
    } catch (err) {
      alert(err.message);
    }
  });

  document.getElementById('btnRunXmlDiff').addEventListener('click', async () => {
    const res = await api('/api/diff/texts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text_a: document.getElementById('diffXmlA').value,
        text_b: document.getElementById('diffXmlB').value,
      }),
    });
    document.getElementById('xmlDiffResult').textContent = res.identical ? '두 XML이 100% 동일합니다.' : res.diff_text;
  });

  document.getElementById('btnRunImgDiff').addEventListener('click', async () => {
    const fa = document.getElementById('diffImgFileA').files[0];
    const fb = document.getElementById('diffImgFileB').files[0];
    if (!fa || !fb) return alert('기준 이미지(A)와 비교 이미지(B)를 모두 선택하세요.');
    const fd = new FormData();
    fd.append('file_a', fa);
    fd.append('file_b', fb);
    fd.append('threshold', document.getElementById('diffImgThresh').value);
    const res = await api('/api/diff/images', { method: 'POST', body: fd });
    document.getElementById('imgDiffResult').innerHTML = `
      <div>픽셀 일치율: <b>${res.match_pct}%</b> (오차 픽셀: ${res.diff_pixels}px)</div>
      <img src="${res.mask_b64}" style="max-width:480px; margin-top:8px; border:1px solid #CCC;" />
    `;
  });

  // 기준정보 & 백업
  document.getElementById('masterCatSel').addEventListener('change', renderMasterBackupView);
  document.getElementById('btnAddMaster').addEventListener('click', async () => {
    await api('/api/master', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        category: document.getElementById('masterCatSel').value,
        value: document.getElementById('masterValInput').value,
      }),
    });
    document.getElementById('masterValInput').value = '';
    await loadBootstrap();
  });

  document.getElementById('btnRestoreZip').addEventListener('click', async () => {
    const f = document.getElementById('restoreZipInput').files[0];
    if (!f) return alert('복원할 백업 ZIP 파일을 선택하세요.');
    const fd = new FormData();
    fd.append('file', f);
    try {
      const res = await api('/api/backup/restore', { method: 'POST', body: fd });
      alert(res.message);
      await loadBootstrap();
    } catch (err) {
      alert(err.message);
    }
  });

  // 라이트박스 닫기
  document.getElementById('btnCloseLightbox').addEventListener('click', () => document.getElementById('lightboxModal').classList.add('hidden'));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') document.getElementById('lightboxModal').classList.add('hidden');
  });

  loadBootstrap();
});
