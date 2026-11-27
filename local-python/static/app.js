const STATE = {
  version: "2.7.11-Local",
  today: "",
  todos: [],
  recipes: [],
  options: { Equipment: [], Product: [], Step: [], Department: [], Assignee: [] },
  master: [],
  selectedTodoId: null,
  selectedRecipeId: null,
  todoSub: "table",
  recipeCheckMode: "HANDLER",
  selectedRecipeCheckId: null,
  recFilterType: "ALL",
  recEditFilterType: "HANDLER",
  calYear: null,
  calMonth: null,
  draftTodoImgs: [],
  draftRecCreateImgs: [],
  draftRecEditImgs: [],
  draftParams: [
    { key: "Threshold", val: "128", note: "기본 임계값" }
  ],
  editingMasterId: null,
  defaultSrcDir: "",
  defaultDstDir: "",
};

function splitCsv(raw) {
  if (!raw) return [];
  const arr = Array.isArray(raw) ? raw : String(raw).replace(/;/g, ",").replace(/\n/g, ",").split(",");
  const seen = new Set();
  const out = [];
  for (const x of arr) {
    const s = String(x || "").trim();
    if (s && !seen.has(s.toLowerCase())) {
      seen.add(s.toLowerCase());
      out.push(s);
    }
  }
  return out;
}

function renderBadges(raw, kind = "eq") {
  const items = splitCsv(raw);
  if (!items.length) return "<span class='muted'>미지정</span>";
  const cls = kind === "eq" ? "chip-eq" : "chip-prod";
  return items.map(x => `<span class="${cls}">${escapeHtml(x)}</span>`).join("");
}

function escapeHtml(s) {
  return String(s || "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}


/* 통합 멀티 콤보박스 상태 및 제어 */
const MULTI_COMBOS = {
  newRecEq: {
    items: [], hiIdx: -1, category: "Equipment", single: false,
    inputId: "newRecEqInput", chipsId: "newRecEqChips", dropId: "newRecEqDropdown", hiddenId: "newRecEqCsv",
  },
  edRecEq: {
    items: [], hiIdx: -1, category: "Equipment", single: false,
    inputId: "edRecEqInput", chipsId: "edRecEqChips", dropId: "edRecEqDropdown", hiddenId: "edRecEqCsv",
  },
  newRecProd: {
    items: [], hiIdx: -1, category: "Product", single: false,
    inputId: "newRecProdInput", chipsId: "newRecProdChips", dropId: "newRecProdDropdown", hiddenId: "newRecProdCsv",
  },
  edRecProd: {
    items: [], hiIdx: -1, category: "Product", single: false,
    inputId: "edRecProdInput", chipsId: "edRecProdChips", dropId: "edRecProdDropdown", hiddenId: "edRecProdCsv",
  },
  newRecStep: {
    items: [], hiIdx: -1, category: "Step", single: true,
    inputId: "newRecStepInput", chipsId: "newRecStepChips", dropId: "newRecStepDropdown", hiddenId: "newRecStep",
  },
  edRecStep: {
    items: [], hiIdx: -1, category: "Step", single: true,
    inputId: "edRecStepInput", chipsId: "edRecStepChips", dropId: "edRecStepDropdown", hiddenId: "edRecStep",
  },
  mTodoEq: {
    items: [], hiIdx: -1, category: "Equipment", single: false,
    inputId: "mTodoEqInput", chipsId: "mTodoEqChips", dropId: "mTodoEqDropdown", hiddenId: "mTodoEq",
  },
  mTodoProd: {
    items: [], hiIdx: -1, category: "Product", single: false,
    inputId: "mTodoProdInput", chipsId: "mTodoProdChips", dropId: "mTodoProdDropdown", hiddenId: "mTodoProd",
  },
  mTodoStep: {
    items: [], hiIdx: -1, category: "Step", single: true,
    inputId: "mTodoStepInput", chipsId: "mTodoStepChips", dropId: "mTodoStepDropdown", hiddenId: "mTodoStep",
  },
  mTodoDept: {
    items: [], hiIdx: -1, category: "Department", single: true,
    inputId: "mTodoDeptInput", chipsId: "mTodoDeptChips", dropId: "mTodoDeptDropdown", hiddenId: "mTodoDept",
  },
  mTodoAssignee: {
    items: [], hiIdx: -1, category: "Assignee", single: true,
    inputId: "mTodoAssigneeInput", chipsId: "mTodoAssigneeChips", dropId: "mTodoAssigneeDropdown", hiddenId: "mTodoAssignee",
  },
  mTodoRecipeId: {
    items: [], hiIdx: -1, category: "RecipeId", single: true,
    inputId: "mTodoRecipeIdInput", chipsId: "mTodoRecipeIdChips", dropId: "mTodoRecipeIdDropdown", hiddenId: "mTodoRecipeId",
  },
  mTodoRequester: {
    items: [], hiIdx: -1, category: "Requester", single: true,
    inputId: "mTodoRequesterInput", chipsId: "mTodoRequesterChips", dropId: "mTodoRequesterDropdown", hiddenId: "mTodoRequester",
  },
  dTodoEq: {
    items: [], hiIdx: -1, category: "Equipment", single: false,
    inputId: "dTodoEqInput", chipsId: "dTodoEqChips", dropId: "dTodoEqDropdown", hiddenId: "dTodoEq",
  },
  dTodoProd: {
    items: [], hiIdx: -1, category: "Product", single: false,
    inputId: "dTodoProdInput", chipsId: "dTodoProdChips", dropId: "dTodoProdDropdown", hiddenId: "dTodoProd",
  },
  dTodoStep: {
    items: [], hiIdx: -1, category: "Step", single: true,
    inputId: "dTodoStepInput", chipsId: "dTodoStepChips", dropId: "dTodoStepDropdown", hiddenId: "dTodoStep",
  },
  dTodoDept: {
    items: [], hiIdx: -1, category: "Department", single: true,
    inputId: "dTodoDeptInput", chipsId: "dTodoDeptChips", dropId: "dTodoDeptDropdown", hiddenId: "dTodoDept",
  },
  dTodoAssignee: {
    items: [], hiIdx: -1, category: "Assignee", single: true,
    inputId: "dTodoAssigneeInput", chipsId: "dTodoAssigneeChips", dropId: "dTodoAssigneeDropdown", hiddenId: "dTodoAssignee",
  },
  dTodoRecipeId: {
    items: [], hiIdx: -1, category: "RecipeId", single: true,
    inputId: "dTodoRecipeIdInput", chipsId: "dTodoRecipeIdChips", dropId: "dTodoRecipeIdDropdown", hiddenId: "dTodoRecipeId",
  },
  dTodoRequester: {
    items: [], hiIdx: -1, category: "Requester", single: true,
    inputId: "dTodoRequesterInput", chipsId: "dTodoRequesterChips", dropId: "dTodoRequesterDropdown", hiddenId: "dTodoRequester",
  },
};

function getComboCategoryOptions(category) {
  if (category === "RecipeId") {
    const out = [];
    const seen = new Set();
    for (const r of (STATE.recipes || [])) {
      const nm = String(r.name || "").trim();
      if (nm && !seen.has(nm.toLowerCase())) { seen.add(nm.toLowerCase()); out.push(nm); }
    }
    for (const t of (STATE.todos || [])) {
      const rcid = String(t.recipe_id || "").trim();
      if (rcid && !seen.has(rcid.toLowerCase())) { seen.add(rcid.toLowerCase()); out.push(rcid); }
    }
    return out;
  }
  if (category === "Requester") {
    const out = [];
    const seen = new Set();
    for (const t of (STATE.todos || [])) {
      const rq = String(t.requester || "").trim();
      if (rq && !seen.has(rq.toLowerCase())) { seen.add(rq.toLowerCase()); out.push(rq); }
    }
    return out;
  }
  return STATE.options[category] || [];
}

function setMultiComboValues(key, rawCsv) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const parsed = splitCsv(rawCsv);
  cfg.items = cfg.single ? (parsed.length ? [parsed[0]] : []) : parsed;
  cfg.hiIdx = -1;
  const inp = document.getElementById(cfg.inputId);
  if (inp) inp.value = "";
  syncMultiComboHidden(key);
  renderMultiComboChips(key);
}

function syncMultiComboHidden(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const hid = document.getElementById(cfg.hiddenId);
  if (hid) hid.value = cfg.single ? (cfg.items[0] || "") : cfg.items.join(", ");
}

function renderMultiComboChips(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const box = document.getElementById(cfg.chipsId);
  if (!box) return;
  let extraCls = "";
  if (cfg.category === "Product") extraCls = " mc-chip-prod";
  else if (cfg.category === "Step") extraCls = " mc-chip-step";
  else if (cfg.category !== "Equipment") extraCls = " mc-chip-neutral";
  box.innerHTML = cfg.items.map((item, idx) =>
    `<span class="mc-chip${extraCls}">${escapeHtml(item)}<button type="button" title="제거" onclick="event.stopPropagation(); removeMultiComboItem('${key}', ${idx})">×</button></span>`
  ).join("");
}

function focusMultiCombo(inputId) {
  const inp = document.getElementById(inputId);
  if (inp) inp.focus();
}

function addMultiComboItem(key, rawVal) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const parts = splitCsv(rawVal);
  if (cfg.single) {
    if (parts.length) {
      cfg.items = [parts[0]];
    }
  } else {
    for (const p of parts) {
      if (!cfg.items.some(x => x.toLowerCase() === p.toLowerCase())) {
        cfg.items.push(p);
      }
    }
  }
  const inp = document.getElementById(cfg.inputId);
  if (inp) inp.value = "";
  cfg.hiIdx = -1;
  syncMultiComboHidden(key);
  renderMultiComboChips(key);
  renderMultiComboDropdown(key);
  if (cfg.single) closeMultiCombo(key);
}

function removeMultiComboItem(key, idx) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  cfg.items.splice(idx, 1);
  syncMultiComboHidden(key);
  renderMultiComboChips(key);
  renderMultiComboDropdown(key);
}

function getMultiComboCandidates(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return [];
  const inp = document.getElementById(cfg.inputId);
  const q = (inp?.value || "").trim().toLowerCase();
  const opts = getComboCategoryOptions(cfg.category);
  return opts.filter(o => {
    const already = cfg.items.some(x => x.toLowerCase() === o.toLowerCase());
    if (already) return false;
    return !q || o.toLowerCase().includes(q);
  });
}

function renderMultiComboDropdown(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const drop = document.getElementById(cfg.dropId);
  const inp = document.getElementById(cfg.inputId);
  if (!drop || !inp) return;
  const qRaw = (inp.value || "").trim();
  const cands = getMultiComboCandidates(key);
  const allOpts = getComboCategoryOptions(cfg.category);
  const exactExists = allOpts.some(o => o.toLowerCase() === qRaw.toLowerCase())
    || cfg.items.some(o => o.toLowerCase() === qRaw.toLowerCase());

  let html = cands.map((opt, idx) =>
    `<div class="mc-opt ${idx === cfg.hiIdx ? "hi" : ""}" onmousedown="event.preventDefault(); addMultiComboItem('${key}', '${escapeHtml(opt)}')">
      <span>${escapeHtml(opt)}</span>
      <span class="muted">선택</span>
    </div>`
  ).join("");

  if (qRaw && !exactExists) {
    const addHint = (cfg.category === "RecipeId" || cfg.category === "Requester") ? "직접 적용" : "저장 시 기준정보 등록";
    html += `<div class="mc-opt mc-opt-add" onmousedown="event.preventDefault(); addMultiComboItem('${key}', '${escapeHtml(qRaw)}')">
      <span>➕ "<b>${escapeHtml(qRaw)}</b>" 직접 추가</span>
      <span class="muted">${addHint}</span>
    </div>`;
  }

  if (!html) {
    html = `<div class="mc-opt muted" style="cursor:default;">선택 가능한 항목이 모두 추가되었거나 검색 결과가 없습니다.</div>`;
  }
  drop.innerHTML = html;
}

function openMultiCombo(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  cfg.hiIdx = -1;
  renderMultiComboDropdown(key);
  document.getElementById(cfg.dropId)?.classList.remove("hidden");
}

function closeMultiCombo(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  document.getElementById(cfg.dropId)?.classList.add("hidden");
}

function toggleMultiCombo(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const drop = document.getElementById(cfg.dropId);
  if (!drop) return;
  if (drop.classList.contains("hidden")) {
    focusMultiCombo(cfg.inputId);
    openMultiCombo(key);
  } else {
    closeMultiCombo(key);
  }
}

function onMultiComboInput(key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const inp = document.getElementById(cfg.inputId);
  if (!inp) return;
  if (inp.value.includes(",") || inp.value.includes(";")) {
    addMultiComboItem(key, inp.value);
    openMultiCombo(key);
    return;
  }
  cfg.hiIdx = -1;
  openMultiCombo(key);
}

function onMultiComboKeydown(e, key) {
  const cfg = MULTI_COMBOS[key];
  if (!cfg) return;
  const inp = document.getElementById(cfg.inputId);
  const cands = getMultiComboCandidates(key);
  if (e.key === "ArrowDown") {
    e.preventDefault();
    openMultiCombo(key);
    if (cands.length) cfg.hiIdx = (cfg.hiIdx + 1) % cands.length;
    renderMultiComboDropdown(key);
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (cands.length) cfg.hiIdx = (cfg.hiIdx - 1 + cands.length) % cands.length;
    renderMultiComboDropdown(key);
  } else if (e.key === "Enter") {
    e.preventDefault();
    if (cfg.hiIdx >= 0 && cfg.hiIdx < cands.length) {
      addMultiComboItem(key, cands[cfg.hiIdx]);
    } else if (inp && inp.value.trim()) {
      addMultiComboItem(key, inp.value);
    }
  } else if (e.key === "Backspace" && inp && !inp.value && cfg.items.length) {
    removeMultiComboItem(key, cfg.items.length - 1);
  } else if (e.key === "Escape") {
    closeMultiCombo(key);
  }
}

document.addEventListener("click", e => {
  for (const key of Object.keys(MULTI_COMBOS)) {
    const wrap = document.getElementById(`${key}ComboWrap`);
    if (wrap && !wrap.contains(e.target)) {
      closeMultiCombo(key);
    }
  }
});

function renderCsvPreview(inputId, previewId, kind) {
  const val = document.getElementById(inputId)?.value || "";
  const items = splitCsv(val);
  const unit = kind === "eq" ? "대" : "개";
  const el = document.getElementById(previewId);
  if (!el) return;
  if (!items.length) {
    el.innerHTML = "<span class='muted'>콤마(,)로 구분해 입력하거나 우측 자동완성에서 선택하세요.</span>";
    return;
  }
  el.innerHTML = `<b>선택 (${items.length}${unit}):</b> ` + renderBadges(items, kind);
}

function appendCsvFromSelect(inputId, selectId, previewId, kind) {
  const sel = document.getElementById(selectId);
  const inp = document.getElementById(inputId);
  if (!sel || !inp || !sel.value) return;
  const cur = splitCsv(inp.value);
  if (!cur.some(x => x.toLowerCase() === sel.value.toLowerCase())) {
    cur.push(sel.value);
  }
  inp.value = cur.join(", ");
  sel.value = "";
  renderCsvPreview(inputId, previewId, kind);
}

function applyComboSelection(inputId, selectId) {
  const sel = document.getElementById(selectId);
  const inp = document.getElementById(inputId);
  if (!sel || !inp || !sel.value) return;
  inp.value = sel.value;
  sel.value = "";
  inp.focus();
}

function populateAutoSelects() {
  const eqOpts = STATE.options.Equipment || [];
  const prodOpts = STATE.options.Product || [];
  const stepOpts = STATE.options.Step || [];
  const deptOpts = STATE.options.Department || [];
  const assOpts = STATE.options.Assignee || [];

  for (const id of ["newRecEqAuto", "edRecEqAuto"]) {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = `<option value="">🔽 설비 자동완성 추가...</option>` + eqOpts.map(o => `<option value="${escapeHtml(o)}">➕ ${escapeHtml(o)}</option>`).join("");
    }
  }
  for (const id of ["newRecProdAuto", "edRecProdAuto"]) {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = `<option value="">🔽 Product 자동완성 추가...</option>` + prodOpts.map(o => `<option value="${escapeHtml(o)}">➕ ${escapeHtml(o)}</option>`).join("");
    }
  }
  for (const id of ["dTodoProdCombo", "mTodoProdCombo"]) {
    const el = document.getElementById(id);
    if (el) {
      el.innerHTML = `<option value="">기준정보에서 선택...</option>` + prodOpts.map(o => `<option value="${escapeHtml(o)}">${escapeHtml(o)}</option>`).join("");
    }
  }

  const pastRequesters = [];
  const pastRecipeIds = [];
  const seenReq = new Set();
  const seenRcp = new Set();
  for (const t of (STATE.todos || [])) {
    const rq = String(t.requester || "").trim();
    if (rq && !seenReq.has(rq.toLowerCase())) { seenReq.add(rq.toLowerCase()); pastRequesters.push(rq); }
    const rcid = String(t.recipe_id || "").trim();
    if (rcid && !seenRcp.has(rcid.toLowerCase())) { seenRcp.add(rcid.toLowerCase()); pastRecipeIds.push(rcid); }
  }
  for (const r of (STATE.recipes || [])) {
    const rnm = String(r.name || "").trim();
    if (rnm && !seenRcp.has(rnm.toLowerCase())) { seenRcp.add(rnm.toLowerCase()); pastRecipeIds.push(rnm); }
  }

  const dlMap = {
    productOptionsList: prodOpts,
    stepOptionsList: stepOpts,
    deptOptionsList: deptOpts,
    assigneeOptionsList: assOpts,
    requesterOptionsList: pastRequesters,
    recipeIdOptionsList: pastRecipeIds,
  };
  for (const [dlId, opts] of Object.entries(dlMap)) {
    const dl = document.getElementById(dlId);
    if (dl) {
      dl.innerHTML = opts.map(o => `<option value="${escapeHtml(o)}"></option>`).join("");
    }
  }
}

async function loadBootstrap() {
  const res = await fetch("/api/bootstrap");
  const data = await res.json();
  STATE.version = data.version;
  STATE.today = data.today;
  STATE.todos = data.todos || [];
  STATE.recipes = data.recipes || [];
  STATE.options = data.options || STATE.options;
  STATE.master = data.master || [];
  STATE.defaultSrcDir = data.default_src_dir || "";
  STATE.defaultDstDir = data.default_dst_dir || "";

  if (STATE.calYear === null) {
    const [y, m] = STATE.today.split("-").map(Number);
    STATE.calYear = y || 2026;
    STATE.calMonth = (m || 11) - 1;
  }
  const sEl = document.getElementById("diffSrcDir");
  const dEl = document.getElementById("diffDstDir");
  if (sEl && !sEl.value) sEl.value = STATE.defaultSrcDir;
  if (dEl && !dEl.value) dEl.value = STATE.defaultDstDir;
  const setupEl = document.getElementById("newRecSetupDate");
  if (setupEl && !setupEl.value) setupEl.value = STATE.today;

  updateKpis();
  populateAutoSelects();
  renderTodos();
  renderRecipeCheck();
  renderRecipes();
  renderRecipeEditMenu();
  renderEqMatrix();
  renderMasterList();
  applyDefaultNewRecipeVersion274();
}

function updateKpis() {
  const openTodos = STATE.todos.filter(t => t.status !== "완료");
  document.getElementById("kpiUrgent").textContent = openTodos.filter(t => t.priority === "긴급").length;
  document.getElementById("kpiFollowup").textContent = openTodos.filter(t => t.follow_up_date && t.follow_up_date <= STATE.today).length;
  document.getElementById("kpiOpen").textContent = openTodos.length;
  document.getElementById("kpiUnassigned").textContent = openTodos.filter(t => Number(t.is_unassigned) === 1).length;
  document.getElementById("kpiHandler").textContent = STATE.recipes.filter(r => r.recipe_type === "HANDLER").length;
  document.getElementById("kpiVision").textContent = STATE.recipes.filter(r => r.recipe_type === "VISION").length;
}

function switchMainTab(tab) {
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b.dataset.tab === tab));
  document.querySelectorAll(".tab-panel").forEach(p => p.classList.toggle("active", p.id === `tab-${tab}`));
  if (tab === "recipe-check") renderRecipeCheck();
  if (tab === "recipes") renderRecipes();
  if (tab === "recipe-edit") renderRecipeEditMenu();
  if (tab === "master") renderMasterList();
}

function switchTodoSub(sub) {
  STATE.todoSub = sub;
  document.querySelectorAll(".sub-btn").forEach(b => b.classList.toggle("active", b.dataset.sub === sub));
  document.querySelectorAll(".todo-subview").forEach(v => v.classList.toggle("active", v.id === `todoSub-${sub}`));
  if (sub === "table") renderTodoDetail();
  if (sub === "hierarchy") renderHierarchy();
  if (sub === "calendar") renderCalendar();
}

function applyQuickFilter(mode) {
  switchMainTab("todos");
  document.getElementById("todoFilter").value = mode;
  renderTodos();
}

function getFilteredTodos() {
  const q = (document.getElementById("todoSearch")?.value || "").trim().toLowerCase();
  const f = document.getElementById("todoFilter")?.value || "ALL";
  return STATE.todos.filter(t => {
    if (f === "OPEN" && t.status === "완료") return false;
    if (f === "DONE" && t.status !== "완료") return false;
    if (f === "URGENT" && !(t.status !== "완료" && t.priority === "긴급")) return false;
    if (f === "FOLLOWUP" && !(t.status !== "완료" && t.follow_up_date && t.follow_up_date <= STATE.today)) return false;
    if (f === "UNASSIGNED" && !(t.status !== "완료" && Number(t.is_unassigned) === 1)) return false;
    if (q) {
      const blob = [t.title, t.detail, t.next_action, t.lot_id, t.recipe_id, t.product, t.step, t.equipment, t.requester_dept, t.requester, t.assignee].join(" ").toLowerCase();
      if (!blob.includes(q)) return false;
    }
    return true;
  });
}

function normalizeTodoCsvSet274(str) {
  return String(str || "")
    .split(",")
    .map(s => s.trim().toLowerCase())
    .filter(Boolean)
    .sort()
    .join("|");
}

function onParentProjectSelectChange(mode) {
  const pEl = document.getElementById(mode === "create" ? "mTodoParent" : "dTodoParent");
  if (!pEl || !pEl.value) return;
  const parent = (STATE.todos || []).find(x => String(x.id) === String(pEl.value));
  if (!parent) return;

  if (mode === "create") {
    if (parent.product) setMultiComboValues("mTodoProd", parent.product);
    if (parent.step) setMultiComboValues("mTodoStep", parent.step);
  } else {
    if (parent.product) setMultiComboValues("dTodoProd", parent.product);
    if (parent.step) setMultiComboValues("dTodoStep", parent.step);
  }
}

function renderTodos() {
  const list = getFilteredTodos();
  if (!STATE.selectedTodoId && list.length) STATE.selectedTodoId = list[0].id;
  const rowsHtml = list.map(t => {
    const sel = t.id === STATE.selectedTodoId ? "row-sel" : "";
    const parent = t.parent_id ? (STATE.todos || []).find(x => String(x.id) === String(t.parent_id)) : null;

    const showProd = !parent
      ? Boolean(String(t.product || "").trim())
      : (Boolean(String(t.product || "").trim()) && normalizeTodoCsvSet274(t.product) !== normalizeTodoCsvSet274(parent.product));
    const showStep = !parent
      ? Boolean(String(t.step || "").trim())
      : (Boolean(String(t.step || "").trim()) && String(t.step || "").trim().toLowerCase() !== String(parent.step || "").trim().toLowerCase());

    const stepBadge = showStep ? `<span class="chip-eq">Step: ${escapeHtml(t.step)}</span>` : "";
    const prodHtml = showProd ? renderBadges(t.product, "prod") : "";

    const nextLine = t.next_action ? `<div class="muted">👉 ${escapeHtml(t.next_action)}</div>` : "";
    const metaLine = (t.lot_id || t.recipe_id || t.requester)
      ? `<div class="muted">LOT: ${escapeHtml(t.lot_id || "-")} · RCP: ${escapeHtml(t.recipe_id || "-")} · 의뢰: ${escapeHtml(t.requester || "-")}</div>`
      : "";
    const fuBadge = t.follow_up_date ? `<span class="chip-prod">🔔 ${escapeHtml(t.follow_up_date)}</span>` : "";
    const dueTxt = Number(t.is_unassigned) === 1 ? "📥 미배정" : (t.due_date || "-");
    return `<tr class="${sel}" onclick="selectTodo(${t.id})">
      <td><b>${escapeHtml(t.title)}</b>${stepBadge ? ` ${stepBadge}` : ""}${nextLine}${metaLine}</td>
      <td>${renderBadges(t.equipment, "eq")}</td>
      <td>${prodHtml}</td>
      <td>${escapeHtml(dueTxt)} ${fuBadge}</td>
      <td>${escapeHtml(t.priority)}</td>
      <td>${escapeHtml(t.status)}</td>
    </tr>`;
  }).join("");

  document.getElementById("todoTableContainer").innerHTML = `
    <table>
      <thead><tr><th>제목 / 다음 행동 / LOT·RCP·의뢰자</th><th>설비</th><th>PRODUCT</th><th>기한/확인일</th><th>우선순위</th><th>상태</th></tr></thead>
      <tbody>${rowsHtml || "<tr><td colspan='6' class='muted'>할 일이 없습니다.</td></tr>"}</tbody>
    </table>`;
  renderTodoDetail();
  if (STATE.todoSub === "hierarchy") renderHierarchy();
  if (STATE.todoSub === "calendar") renderCalendar();
}

function selectTodo(id) {
  STATE.selectedTodoId = id;
  renderTodos();
}

/* 텍스트 에디터 툴바 및 자동 높이 조절 */
function autoResizeTextarea(el, minH = 120, maxH = 520) {
  if (!el) return;
  el.style.height = "auto";
  const nextH = Math.max(minH, Math.min(maxH, el.scrollHeight + 6));
  el.style.height = `${nextH}px`;
}

function buildEditorToolbarHtml(textareaId, previewId) {
  return `
    <button type="button" class="ed-tool-btn" onclick="applyEditorFormat('${textareaId}', 'bold')"><b>B</b></button>
    <button type="button" class="ed-tool-btn" onclick="applyEditorFormat('${textareaId}', 'italic')"><i>I</i></button>
    <button type="button" class="ed-tool-btn" onclick="applyEditorFormat('${textareaId}', 'bullet')">• 목록</button>
    <button type="button" class="ed-tool-btn" onclick="applyEditorFormat('${textareaId}', 'check')">☐ 체크</button>
    <button type="button" class="ed-tool-btn" onclick="applyEditorFormat('${textareaId}', 'divider')">― 구분선</button>
    <button type="button" class="ed-tool-btn" onclick="applyEditorFormat('${textareaId}', 'time')">🕒 시각</button>
    <button type="button" class="ed-tool-btn" onclick="applyEditorFormat('${textareaId}', 'tpl')">📝 조치양식</button>
    <button type="button" class="ed-tool-btn" id="${previewId}_btn" onclick="toggleEditorPreview('${textareaId}', '${previewId}')">👁 미리보기</button>
  `;
}

function applyEditorFormat(textareaId, action) {
  const ta = document.getElementById(textareaId);
  if (!ta) return;
  const start = ta.selectionStart ?? ta.value.length;
  const end = ta.selectionEnd ?? ta.value.length;
  const selected = ta.value.slice(start, end);
  const before = ta.value.slice(0, start);
  const after = ta.value.slice(end);

  let insertion = "";
  if (action === "bold") insertion = `**${selected || "강조 텍스트"}**`;
  else if (action === "italic") insertion = `*${selected || "기울임 텍스트"}*`;
  else if (action === "bullet") insertion = `
- ${selected || "항목 입력"}`;
  else if (action === "check") insertion = `
- [ ] ${selected || "확인 항목"}`;
  else if (action === "divider") insertion = `
---
`;
  else if (action === "time") {
    const now = new Date();
    const pad = n => String(n).padStart(2, "0");
    const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
    insertion = `[${stamp}] ${selected}`;
  } else if (action === "tpl") {
    insertion = `
[현상]
- ${selected || ""}
[원인]
- 
[조치 및 결과]
- `;
  }

  ta.value = before + insertion + after;
  const newPos = before.length + insertion.length;
  ta.focus();
  ta.setSelectionRange(newPos, newPos);
  autoResizeTextarea(ta, 120, 520);
  const prevBox = document.getElementById("dTodoPreview");
  if (prevBox && !prevBox.classList.contains("hidden") && textareaId === "dTodoDetail") {
    renderFormattedPreview(ta.value, "dTodoPreview");
  }
}

function formatSimpleRichText(raw) {
  const escaped = escapeHtml(raw || "");
  return escaped
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/^---$/gm, "<hr style='border:none;border-top:1px solid #CBD5E1;margin:8px 0;' />")
    .replace(/^- \[ \] (.*)$/gm, "<div>☐ $1</div>")
    .replace(/^- (.*)$/gm, "<div>• $1</div>")
    .replace(/\n/g, "<br />");
}

function toggleEditorPreview(textareaId, previewId) {
  const ta = document.getElementById(textareaId);
  const prev = document.getElementById(previewId);
  const btn = document.getElementById(`${previewId}_btn`);
  if (!ta || !prev) return;
  const isHidden = prev.classList.toggle("hidden");
  if (btn) btn.classList.toggle("active", !isHidden);
  if (!isHidden) {
    prev.innerHTML = formatSimpleRichText(ta.value);
  }
}

function renderTodoDetail() {
  const t = STATE.todos.find(x => x.id === STATE.selectedTodoId);
  const box = document.getElementById("todoDetailBody");
  if (!t) {
    box.innerHTML = "<span class='muted'>항목을 선택하세요.</span>";
    return;
  }
  const bigTasks = STATE.todos.filter(x => (x.work_type || "").includes("프로젝트") || (x.work_type || "").includes("큰 납기"));
  const parentOpts = `<option value="">(상위 큰 할 일 없음)</option>` + bigTasks.filter(b => b.id !== t.id).map(b =>
    `<option value="${b.id}" ${Number(t.parent_id) === Number(b.id) ? "selected" : ""}>🎯 ${escapeHtml(b.title)}</option>`
  ).join("");

  

  const imgsHtml = (t.attachments || []).map(a => `<img src="${a.url}" alt="${escapeHtml(a.file_name)}" />`).join("");

  box.innerHTML = `
    <div><label>제목</label><input id="dTodoTitle" type="text" value="${escapeHtml(t.title)}" /></div>
    <div class="form-grid-2" style="margin-top:8px;">
      <div>
        <label>업무 성격</label>
        <select id="dTodoWorkType" onchange="syncHierarchyLock('detail')">
          <option value="일반/단독 실행" ${!(t.work_type||"").includes("프로젝트") ? "selected" : ""}>일반/단독 실행 (상세 할 일)</option>
          <option value="프로젝트/큰 납기" ${(t.work_type||"").includes("프로젝트") ? "selected" : ""}>🎯 프로젝트/큰 납기 (큰 할 일)</option>
        </select>
      </div>
      <div>
        <label>상위 큰 할 일</label>
        <select id="dTodoParent" onchange="syncHierarchyLock('detail'); onParentProjectSelectChange('detail')">${parentOpts}</select>
      </div>
    </div>
    <div class="form-grid-3" style="margin-top:8px;">
      <div><label>LOT ID</label><input id="dTodoLotId" type="text" value="${escapeHtml(t.lot_id || "")}" placeholder="예: LOT-2611A" /></div>
      <div>
        <label>RCP ID <span class="tip-badge" data-tip="등록된 레시피 및 과거 이력 선택 또는 직접 입력">ⓘ</span></label>
        <div id="dTodoRecipeIdComboWrap" class="multi-combo-wrap single-combo-wrap" onclick="focusMultiCombo('dTodoRecipeIdInput')">
          <div id="dTodoRecipeIdChips" class="multi-combo-chips"></div>
          <input id="dTodoRecipeIdInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="RCP ID 선택 또는 입력"
            onfocus="openMultiCombo('dTodoRecipeId')"
            oninput="onMultiComboInput('dTodoRecipeId')"
            onkeydown="onMultiComboKeydown(event, 'dTodoRecipeId')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('dTodoRecipeId')">▾</button>
          <div id="dTodoRecipeIdDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="dTodoRecipeId" type="hidden" value="${escapeHtml(t.recipe_id || "")}" />
      </div>
      <div>
        <label>의뢰자 <span class="tip-badge" data-tip="과거 의뢰자 선택 또는 직접 입력">ⓘ</span></label>
        <div id="dTodoRequesterComboWrap" class="multi-combo-wrap single-combo-wrap" onclick="focusMultiCombo('dTodoRequesterInput')">
          <div id="dTodoRequesterChips" class="multi-combo-chips"></div>
          <input id="dTodoRequesterInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="의뢰자 선택 또는 입력"
            onfocus="openMultiCombo('dTodoRequester')"
            oninput="onMultiComboInput('dTodoRequester')"
            onkeydown="onMultiComboKeydown(event, 'dTodoRequester')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('dTodoRequester')">▾</button>
          <div id="dTodoRequesterDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="dTodoRequester" type="hidden" value="${escapeHtml(t.requester || "")}" />
      </div>
    </div>
    <div class="form-grid-3" style="margin-top:8px;">
      <div>
        <label>의뢰부서 <span class="tip-badge" data-tip="부서 선택 또는 직접 입력 (저장 시 기준정보 추가)">ⓘ</span></label>
        <div id="dTodoDeptComboWrap" class="multi-combo-wrap single-combo-wrap" onclick="focusMultiCombo('dTodoDeptInput')">
          <div id="dTodoDeptChips" class="multi-combo-chips"></div>
          <input id="dTodoDeptInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="부서 선택 또는 입력"
            onfocus="openMultiCombo('dTodoDept')"
            oninput="onMultiComboInput('dTodoDept')"
            onkeydown="onMultiComboKeydown(event, 'dTodoDept')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('dTodoDept')">▾</button>
          <div id="dTodoDeptDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="dTodoDept" type="hidden" value="${escapeHtml(t.requester_dept || "")}" />
      </div>
      <div>
        <label>담당자 <span class="tip-badge" data-tip="담당자 선택 또는 직접 입력 (저장 시 기준정보 추가)">ⓘ</span></label>
        <div id="dTodoAssigneeComboWrap" class="multi-combo-wrap single-combo-wrap" onclick="focusMultiCombo('dTodoAssigneeInput')">
          <div id="dTodoAssigneeChips" class="multi-combo-chips"></div>
          <input id="dTodoAssigneeInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="담당자 선택 또는 입력"
            onfocus="openMultiCombo('dTodoAssignee')"
            oninput="onMultiComboInput('dTodoAssignee')"
            onkeydown="onMultiComboKeydown(event, 'dTodoAssignee')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('dTodoAssignee')">▾</button>
          <div id="dTodoAssigneeDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="dTodoAssignee" type="hidden" value="${escapeHtml(t.assignee || "유철형")}" />
      </div>
      <div>
        <label>Step <span class="tip-badge" data-tip="공정 Step 선택 또는 직접 입력 (저장 시 기준정보 추가)">ⓘ</span></label>
        <div id="dTodoStepComboWrap" class="multi-combo-wrap single-combo-wrap" onclick="focusMultiCombo('dTodoStepInput')">
          <div id="dTodoStepChips" class="multi-combo-chips"></div>
          <input id="dTodoStepInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="Step 선택 또는 입력"
            onfocus="openMultiCombo('dTodoStep')"
            oninput="onMultiComboInput('dTodoStep')"
            onkeydown="onMultiComboKeydown(event, 'dTodoStep')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('dTodoStep')">▾</button>
          <div id="dTodoStepDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="dTodoStep" type="hidden" value="${escapeHtml(t.step || "")}" />
      </div>
    </div>
    <div style="margin-top:8px;"><label>👉 다음 행동</label><input id="dTodoNext" type="text" value="${escapeHtml(t.next_action || "")}" /></div>
    <div class="form-grid-3" style="margin-top:8px;">
      <div><label>🎯 목표 기한</label><input id="dTodoDue" type="date" value="${escapeHtml(t.due_date || "")}" ${Number(t.is_unassigned)===1 ? "disabled" : ""} /></div>
      <div><label>🔔 다음 확인일</label><input id="dTodoFollowup" type="date" value="${escapeHtml(t.follow_up_date || "")}" /></div>
      <div>
        <label>상태</label>
        <select id="dTodoStatus">
          ${["미완료", "진행중", "완료"].map(s => `<option ${t.status===s?"selected":""}>${s}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="form-grid-2" style="margin-top:8px;">
      <div>
        <label>설비 <span class="tip-badge" data-tip="콤보박스 선택 / 콤마·Enter로 연속 추가">ⓘ</span></label>
        <div id="dTodoEqComboWrap" class="multi-combo-wrap" onclick="focusMultiCombo('dTodoEqInput')">
          <div id="dTodoEqChips" class="multi-combo-chips"></div>
          <input id="dTodoEqInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="설비 선택 또는 입력 후 Enter / 콤마(,)"
            onfocus="openMultiCombo('dTodoEq')"
            oninput="onMultiComboInput('dTodoEq')"
            onkeydown="onMultiComboKeydown(event, 'dTodoEq')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('dTodoEq')">▾</button>
          <div id="dTodoEqDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="dTodoEq" type="hidden" value="${escapeHtml(t.equipment || "")}" />
      </div>
      <div>
        <label>PRODUCT <span class="tip-badge" data-tip="콤보박스 선택 / 콤마·Enter로 연속 추가 · 직접 입력 시 기준정보 추가">ⓘ</span></label>
        <div id="dTodoProdComboWrap" class="multi-combo-wrap" onclick="focusMultiCombo('dTodoProdInput')">
          <div id="dTodoProdChips" class="multi-combo-chips"></div>
          <input id="dTodoProdInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="Product 선택 또는 입력 후 Enter / 콤마(,)"
            onfocus="openMultiCombo('dTodoProd')"
            oninput="onMultiComboInput('dTodoProd')"
            onkeydown="onMultiComboKeydown(event, 'dTodoProd')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('dTodoProd')">▾</button>
          <div id="dTodoProdDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="dTodoProd" type="hidden" value="${escapeHtml(t.product || "")}" />
      </div>
    </div>
    <div style="margin-top:8px;">
      <label><input type="checkbox" id="dTodoUnassigned" ${Number(t.is_unassigned)===1?"checked":""} onchange="toggleUnassignedDue('detail')" /> 📥 기한 미정 (미배정 보관함)</label>
    </div>
    <div style="margin-top:8px;">
      <label>세부 내용 (입력 시 자동 높이 조절)</label>
      <div class="editor-toolbar">${buildEditorToolbarHtml("dTodoDetail", "dTodoPreview")}</div>
      <textarea id="dTodoDetail" oninput="autoResizeTextarea(this, 120, 520)">${escapeHtml(t.detail || "")}</textarea>
      <div id="dTodoPreview" class="detail-preview-box hidden"></div>
    </div>
    <div class="thumb-row">${imgsHtml}</div>
    <div class="inline-actions" style="margin-top:12px;">
      <button class="btn primary" onclick="saveTodoDetail(${t.id})">저장</button>
      <button class="btn danger" onclick="removeTodo(${t.id})">삭제</button>
    </div>`;
  syncHierarchyLock("detail");
  setMultiComboValues("dTodoEq", t.equipment || "");
  setMultiComboValues("dTodoProd", t.product || "");
  setMultiComboValues("dTodoStep", t.step || "");
  setMultiComboValues("dTodoDept", t.requester_dept || "");
  setMultiComboValues("dTodoAssignee", t.assignee || "유철형");
  setMultiComboValues("dTodoRecipeId", t.recipe_id || "");
  setMultiComboValues("dTodoRequester", t.requester || "");
  autoResizeTextarea(document.getElementById("dTodoDetail"), 120, 520);
}

function syncHierarchyLock(mode) {
  const wtEl = document.getElementById(mode === "create" ? "mTodoWorkType" : "dTodoWorkType");
  const pEl = document.getElementById(mode === "create" ? "mTodoParent" : "dTodoParent");
  if (!wtEl || !pEl) return;
  const isBig = wtEl.value.includes("프로젝트") || wtEl.value.includes("큰 납기");
  if (isBig) {
    pEl.value = "";
    pEl.disabled = true;
  } else {
    pEl.disabled = false;
    if (pEl.value) {
      wtEl.value = "일반/단독 실행";
    }
  }
}

function toggleUnassignedDue(mode) {
  const chk = document.getElementById(mode === "create" ? "mTodoUnassigned" : "dTodoUnassigned");
  const due = document.getElementById(mode === "create" ? "mTodoDue" : "dTodoDue");
  if (!chk || !due) return;
  due.disabled = chk.checked;
  if (chk.checked) due.value = "";
  else if (!due.value) due.value = STATE.today;
}

function openNewTodoModal(presetParentId = null) {
  STATE.draftTodoImgs = [];
  document.getElementById("mTodoTitle").value = "";
  document.getElementById("mTodoDetail").value = "";
  document.getElementById("mTodoNext").value = "";
  document.getElementById("mTodoLotId").value = "";
  setMultiComboValues("mTodoRecipeId", "");
  setMultiComboValues("mTodoRequester", "");
  setMultiComboValues("mTodoDept", "");
  setMultiComboValues("mTodoAssignee", "유철형");
  setMultiComboValues("mTodoStep", "");
  document.getElementById("mTodoDue").value = STATE.today;
  document.getElementById("mTodoFollowup").value = "";
  setMultiComboValues("mTodoEq", "");
  setMultiComboValues("mTodoProd", "");
  document.getElementById("mTodoUnassigned").checked = false;
  document.getElementById("mTodoDue").disabled = false;
  document.getElementById("todoCreateImgs").innerHTML = "";
  document.getElementById("mTodoEditorToolbar").innerHTML = buildEditorToolbarHtml("mTodoDetail", "mTodoPreview");

  const bigTasks = STATE.todos.filter(x => (x.work_type || "").includes("프로젝트") || (x.work_type || "").includes("큰 납기"));
  const pSel = document.getElementById("mTodoParent");
  pSel.innerHTML = `<option value="">(상위 큰 할 일 없음)</option>` + bigTasks.map(b => `<option value="${b.id}">🎯 ${escapeHtml(b.title)}</option>`).join("");
  if (presetParentId) {
    pSel.value = String(presetParentId);
    document.getElementById("mTodoWorkType").value = "일반/단독 실행";
    onParentProjectSelectChange("create");
  } else {
    document.getElementById("mTodoWorkType").value = "일반/단독 실행";
  }
  syncHierarchyLock("create");
  autoResizeTextarea(document.getElementById("mTodoDetail"), 90, 420);
  document.getElementById("newTodoModal").classList.remove("hidden");
}

function closeNewTodoModal() {
  document.getElementById("newTodoModal").classList.add("hidden");
}

function flushComboKeys(keys) {
  for (const k of keys) {
    const cfg = MULTI_COMBOS[k];
    if (!cfg) continue;
    const inp = document.getElementById(cfg.inputId);
    if (inp && inp.value.trim()) addMultiComboItem(k, inp.value);
  }
}

async function submitNewTodo() {
  flushComboKeys(["mTodoEq", "mTodoProd", "mTodoStep", "mTodoDept", "mTodoAssignee", "mTodoRecipeId", "mTodoRequester"]);
  const payload = {
    title: document.getElementById("mTodoTitle").value,
    detail: document.getElementById("mTodoDetail").value,
    next_action: document.getElementById("mTodoNext").value,
    lot_id: document.getElementById("mTodoLotId").value,
    recipe_id: document.getElementById("mTodoRecipeId").value,
    requester: document.getElementById("mTodoRequester").value,
    requester_dept: document.getElementById("mTodoDept").value,
    assignee: document.getElementById("mTodoAssignee").value,
    step: document.getElementById("mTodoStep").value,
    work_type: document.getElementById("mTodoWorkType").value,
    parent_id: document.getElementById("mTodoParent").value || null,
    due_date: document.getElementById("mTodoDue").value,
    follow_up_date: document.getElementById("mTodoFollowup").value,
    is_unassigned: document.getElementById("mTodoUnassigned").checked,
    priority: document.getElementById("mTodoPrio").value,
    equipment: document.getElementById("mTodoEq").value,
    product: document.getElementById("mTodoProd").value,
    images_base64: STATE.draftTodoImgs,
  };
  const res = await fetch("/api/todos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) {
    const err = await res.json();
    alert(err.detail || "저장 실패");
    return;
  }
  closeNewTodoModal();
  await loadBootstrap();
}

async function saveTodoDetail(id) {
  flushComboKeys(["dTodoEq", "dTodoProd", "dTodoStep", "dTodoDept", "dTodoAssignee", "dTodoRecipeId", "dTodoRequester"]);
  const payload = {
    title: document.getElementById("dTodoTitle").value,
    detail: document.getElementById("dTodoDetail").value,
    next_action: document.getElementById("dTodoNext").value,
    lot_id: document.getElementById("dTodoLotId").value,
    recipe_id: document.getElementById("dTodoRecipeId").value,
    requester: document.getElementById("dTodoRequester").value,
    requester_dept: document.getElementById("dTodoDept").value,
    assignee: document.getElementById("dTodoAssignee").value,
    step: document.getElementById("dTodoStep").value,
    work_type: document.getElementById("dTodoWorkType").value,
    parent_id: document.getElementById("dTodoParent").value || null,
    due_date: document.getElementById("dTodoDue").value,
    follow_up_date: document.getElementById("dTodoFollowup").value,
    is_unassigned: document.getElementById("dTodoUnassigned").checked,
    status: document.getElementById("dTodoStatus").value,
    equipment: document.getElementById("dTodoEq").value,
    product: document.getElementById("dTodoProd").value,
  };
  const res = await fetch(`/api/todos/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) {
    const err = await res.json();
    alert(err.detail || "수정 실패");
    return;
  }
  await loadBootstrap();
}

async function removeTodo(id) {
  await fetch(`/api/todos/${id}`, { method: "DELETE" });
  if (STATE.selectedTodoId === id) STATE.selectedTodoId = null;
  await loadBootstrap();
}

async function moveSelectedTodo(delta) {
  const ids = getFilteredTodos().map(t => t.id);
  const idx = ids.indexOf(STATE.selectedTodoId);
  if (idx < 0) return;
  const target = idx + delta;
  if (target < 0 || target >= ids.length) return;
  [ids[idx], ids[target]] = [ids[target], ids[idx]];
  await fetch("/api/todos/reorder", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ordered_ids: ids }) });
  await loadBootstrap();
}

function compareTodoDueAsc274(a, b) {
  const aUn = Number(a.is_unassigned) === 1 || !String(a.due_date || "").trim();
  const bUn = Number(b.is_unassigned) === 1 || !String(b.due_date || "").trim();
  if (aUn && !bUn) return 1;
  if (!aUn && bUn) return -1;
  if (!aUn && !bUn) {
    const da = String(a.due_date).trim();
    const db = String(b.due_date).trim();
    if (da !== db) return da.localeCompare(db);
  }
  return Number(a.id || 0) - Number(b.id || 0);
}

function renderHierarchy() {
  const bigs = STATE.todos
    .filter(t => (t.work_type || "").includes("프로젝트") || (t.work_type || "").includes("큰 납기"))
    .slice()
    .sort(compareTodoDueAsc274);

  const childrenMap = {};
  for (const t of STATE.todos) {
    if (t.parent_id) {
      childrenMap[t.parent_id] = childrenMap[t.parent_id] || [];
      childrenMap[t.parent_id].push(t);
    }
  }
  for (const pid of Object.keys(childrenMap)) {
    childrenMap[pid].sort(compareTodoDueAsc274);
  }

  const html = bigs.map(b => {
    const kids = childrenMap[b.id] || [];
    const doneCnt = kids.filter(k => k.status === "완료").length;
    const pct = kids.length ? Math.round((doneCnt / kids.length) * 100) : (b.status === "완료" ? 100 : 0);
    const bigDue = Number(b.is_unassigned) === 1 ? "미배정" : (b.due_date || "-");
    const bigStepBadge = b.step ? `<span class="chip-eq">Step: ${escapeHtml(b.step)}</span>` : "";

    const kidsHtml = kids.map(k => {
      const kDue = Number(k.is_unassigned) === 1 ? "미배정" : (k.due_date || "-");
      const showProd = Boolean(String(k.product || "").trim()) && normalizeTodoCsvSet274(k.product) !== normalizeTodoCsvSet274(b.product);
      const showStep = Boolean(String(k.step || "").trim()) && String(k.step || "").trim().toLowerCase() !== String(b.step || "").trim().toLowerCase();
      return `
      <div class="child-task-item">
        <div>
          <b>⚡ ${escapeHtml(k.title)}</b> <span class="muted">(${escapeHtml(k.status)} · 기한: ${escapeHtml(kDue)})</span>
          ${k.next_action ? `<div class="muted">👉 ${escapeHtml(k.next_action)}</div>` : ""}
        </div>
        <div>
          ${renderBadges(k.equipment, "eq")}
          ${showProd ? renderBadges(k.product, "prod") : ""}
          ${showStep ? `<span class="chip-eq">Step: ${escapeHtml(k.step)}</span>` : ""}
        </div>
      </div>`;
    }).join("");

    return `
      <div class="big-task-card">
        <div class="panel-header">
          <span>🎯 ${escapeHtml(b.title)} <span class="muted">(${pct}% · ${doneCnt}/${kids.length} 완료 · 마감: ${escapeHtml(bigDue)})</span></span>
          <button class="btn sm primary" onclick="openNewTodoModal(${b.id})">➕ 하위 상세 할 일 추가</button>
        </div>
        <div>${renderBadges(b.equipment, "eq")} ${renderBadges(b.product, "prod")} ${bigStepBadge}</div>
        ${kidsHtml || "<div class='muted' style='margin-top:6px;'>연결된 하위 상세 할 일이 없습니다.</div>"}
      </div>`;
  }).join("");
  document.getElementById("hierarchyBoard").innerHTML = html || "<div class='panel muted'>등록된 큰 할 일(프로젝트)이 없습니다.</div>";
}

function shiftMonth(delta) {
  STATE.calMonth += delta;
  while (STATE.calMonth < 0) { STATE.calMonth += 12; STATE.calYear -= 1; }
  while (STATE.calMonth > 11) { STATE.calMonth -= 12; STATE.calYear += 1; }
  renderCalendar();
}

function renderCalendar() {
  const y = STATE.calYear, m = STATE.calMonth;
  document.getElementById("calMonthLabel").textContent = `${y}년 ${m + 1}월`;
  const firstDay = new Date(y, m, 1).getDay();
  const daysInMonth = new Date(y, m + 1, 0).getDate();

  let sunHasWork = false;
  let satHasWork = false;
  const dayData = {};

  for (let d = 1; d <= daysInMonth; d++) {
    const dow = (firstDay + d - 1) % 7;
    const ds = `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dueItems = STATE.todos.filter(t => !Number(t.is_unassigned) && t.due_date === ds);
    const fuItems = STATE.todos.filter(t => t.follow_up_date === ds);
    dayData[d] = { dow, ds, dueItems, fuItems };
    if (dueItems.length > 0 || fuItems.length > 0) {
      if (dow === 0) sunHasWork = true;
      if (dow === 6) satHasWork = true;
    }
  }

  const colDefs = [
    sunHasWork ? "minmax(0, 1fr)" : "38px",
    "minmax(0, 1fr)",
    "minmax(0, 1fr)",
    "minmax(0, 1fr)",
    "minmax(0, 1fr)",
    "minmax(0, 1fr)",
    satHasWork ? "minmax(0, 1fr)" : "38px",
  ];
  const colsCss = colDefs.join(" ");
  const headerEl = document.getElementById("calendarHeader");
  const gridEl = document.getElementById("calendarGrid");
  if (headerEl) headerEl.style.setProperty("--cal-cols", colsCss);
  if (gridEl) gridEl.style.setProperty("--cal-cols", colsCss);

  const dowNames = ["일", "월", "화", "수", "목", "금", "토"];
  if (headerEl) {
    headerEl.innerHTML = dowNames.map((label, idx) => {
      const isMini = (idx === 0 && !sunHasWork) || (idx === 6 && !satHasWork);
      const cls = idx === 0 ? "sun" : (idx === 6 ? "sat" : "");
      return `<div class="cal-dow ${cls}${isMini ? " wknd-mini" : ""}">${label}</div>`;
    }).join("");
  }

  const totalSlots = Math.ceil((firstDay + daysInMonth) / 7) * 7;
  let cells = "";
  for (let slot = 0; slot < totalSlots; slot++) {
    const dow = slot % 7;
    const isMini = (dow === 0 && !sunHasWork) || (dow === 6 && !satHasWork);
    const wkndCls = dow === 0 ? " sun" : (dow === 6 ? " sat" : "");
    const d = slot - firstDay + 1;

    if (d < 1 || d > daysInMonth) {
      cells += `<div class="cal-cell outside${wkndCls}${isMini ? " wknd-mini" : ""}"></div>`;
      continue;
    }

    const { dueItems, fuItems } = dayData[d];
    const chips = [
      ...dueItems.map(x => `<span class="cal-chip" title="🎯 ${escapeHtml(x.title)}" onclick="selectTodo(${x.id});switchMainTab('todos');switchTodoSub('table')">🎯 ${escapeHtml(x.title)}</span>`),
      ...fuItems.map(x => `<span class="cal-chip followup" title="🔔 ${escapeHtml(x.title)}" onclick="selectTodo(${x.id});switchMainTab('todos');switchTodoSub('table')">🔔 ${escapeHtml(x.title)}</span>`),
    ].join("");
    cells += `<div class="cal-cell${wkndCls}${isMini ? " wknd-mini" : ""}"><span class="cal-day-num">${d}</span>${chips}</div>`;
  }
  if (gridEl) gridEl.innerHTML = cells;

  const unas = STATE.todos.filter(t => Number(t.is_unassigned) === 1);
  document.getElementById("unassignedShelf").innerHTML = unas.length
    ? unas.map(u => `<div class="child-task-item" style="margin-left:0;"><span>📥 <b>${escapeHtml(u.title)}</b></span><button class="btn sm" onclick="selectTodo(${u.id});switchMainTab('todos');switchTodoSub('table')">기한 지정</button></div>`).join("")
    : "<span class='muted'>미배정 할 일이 없습니다.</span>";
}

/* 3. 레시피 확인 (핸들러 / 비전 분리 보기) */
function syncRadioGroupValue(groupName, val) {
  const inputs = document.querySelectorAll(`input[type="radio"][name="${groupName}"]`);
  inputs.forEach(inp => { inp.checked = (inp.value === val); });
}

function setRecipeCheckMode(mode) {
  STATE.recipeCheckMode = mode || "HANDLER";
  STATE.selectedRecipeCheckId = null;
  STATE.inspectedLinkedRecipeId = null;
  syncRadioGroupValue("rcCheckFilterType", STATE.recipeCheckMode);
  renderRecipeCheck();
}

function jumpToEditRecipe(recipeId) {
  STATE.selectedRecipeId = recipeId;
  STATE.draftRecEditImgs = [];
  switchMainTab("recipe-edit");
}

function selectRecipeCheckItem(id) {
  STATE.selectedRecipeCheckId = Number(STATE.selectedRecipeCheckId) === Number(id) ? null : id;
  STATE.inspectedLinkedRecipeId = null;
  renderRecipeCheck();
}

function inspectLinkedRecipeOnRight(linkedId) {
  const target = (STATE.recipes || []).find(r => Number(r.id) === Number(linkedId));
  if (!target) return;
  // Keep left list selection if already selected, or select the parent handler if available; display target on right!
  STATE.inspectedLinkedRecipeId = Number(linkedId);
  renderRecipeCheck();
}

function returnToParentRecipeCheckDetail() {
  STATE.inspectedLinkedRecipeId = null;
  renderRecipeCheck();
}

function renderLinkedRecipeChipsHtml(rec, clickable = true) {
  const isHandler = rec.recipe_type === "HANDLER";
  if (isHandler) {
    const vs = rec.linked_visions || [];
    if (!vs.length) return "<span class='muted'>연결된 Vision 없음</span>";
    return vs.map(v => {
      const clickAttr = clickable
        ? ` onclick="event.stopPropagation(); inspectLinkedRecipeOnRight(${v.vision_id})" title="클릭 시 우측에 해당 Vision 레시피 상세 정보 표시"`
        : "";
      return `<span class="chip-prod${clickable ? " chip-link-btn" : ""}"${clickAttr}>📷 ${escapeHtml(v.vision_name)}</span>`;
    }).join(" ");
  } else {
    const hs = rec.linked_handlers || [];
    if (!hs.length) return "<span class='muted'>참조 중인 Handler 없음</span>";
    return hs.map(h => {
      const clickAttr = clickable
        ? ` onclick="event.stopPropagation(); inspectLinkedRecipeOnRight(${h.handler_id})" title="클릭 시 우측에 해당 Handler 레시피 상세 정보 표시"`
        : "";
      return `<span class="chip-eq${clickable ? " chip-link-btn" : ""}"${clickAttr}>🧩 ${escapeHtml(h.handler_name)}</span>`;
    }).join(" ");
  }
}

function renderRecipeCheckDetail(rec) {
  const detailBox = document.getElementById("recipeCheckDetailPanel");
  const hdrBadge = document.getElementById("rcDetailHeaderBadge");
  if (!detailBox) return;
  if (!rec) {
    if (hdrBadge) hdrBadge.textContent = "";
    detailBox.innerHTML = `
      <div class="rc-empty-state">
        <div class="rc-empty-icon">✦</div>
        <div class="rc-empty-title">왼쪽 목록에서 레시피를 선택하시면 상세 정보를 확인하실 수 있습니다.</div>
        <div class="rc-empty-sub">연결된 레시피 구성(비전 레시피 클릭 포함), 파라미터 설정표 및 변경 이력이 이곳에 표시됩니다.</div>
      </div>
    `;
    return;
  }

  const isHandler = rec.recipe_type === "HANDLER";
  const parentRec = STATE.inspectedLinkedRecipeId && STATE.selectedRecipeCheckId && Number(STATE.selectedRecipeCheckId) !== Number(rec.id)
    ? (STATE.recipes || []).find(r => Number(r.id) === Number(STATE.selectedRecipeCheckId))
    : null;

  if (hdrBadge) {
    hdrBadge.textContent = `${isHandler ? "🧩 HANDLER" : "📷 VISION"} · ${rec.version || "-"}`;
  }

  const backBannerHtml = parentRec
    ? `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 10px;border-radius:8px;background:#EFF6FF;border:1px solid #BFDBFE;font-size:0.82rem;">
        <span>🔗 <b>${escapeHtml(parentRec.name)}</b>에 연결된 하위 레시피 상세 조회 중</span>
        <button type="button" class="btn sm" onclick="returnToParentRecipeCheckDetail()">← ${escapeHtml(parentRec.name)}로 돌아가기</button>
      </div>`
    : "";

  const linksHtml = renderLinkedRecipeChipsHtml(rec, true);

  const imgsHtml = (rec.images || []).length
    ? `<div class="thumb-row" style="margin-top:8px;">` + (rec.images || []).map(im => `<img src="${escapeHtml(im.url || im)}" alt="${escapeHtml(im.file_name || "recipe img")}" style="max-height:110px;border-radius:6px;border:1px solid #CBD5E1;" />`).join("") + `</div>`
    : "";

  detailBox.innerHTML = `
    <div class="rc-detail-box">
      ${backBannerHtml}
      <div class="panel-header" style="padding-bottom:8px;border-bottom:1px solid #E2E8F0;">
        <span>${isHandler ? "🧩" : "📷"} <b>${escapeHtml(rec.name)}</b></span>
        <div class="inline-actions">
          <button type="button" class="btn sm" onclick="openRecipeHistoryModal(${rec.id})">📜 이력</button>
          <button type="button" class="btn sm" onclick="copyRecipeItem(${rec.id}, false)">📋 Copy</button>
          <button type="button" class="btn sm primary" onclick="jumpToEditRecipe(${rec.id})">✏️ 레시피 수정</button>
          <button type="button" class="btn sm danger" onclick="deleteRecipeItem(${rec.id}, '${escapeHtml(rec.name || "")}')">🗑️ 삭제</button>
        </div>
      </div>
      <div class="form-grid-4" style="gap:8px;margin-top:4px;">
        <div><b>버전:</b> ${escapeHtml(rec.version || "-")}</div>
        <div><b>Step:</b> ${escapeHtml(rec.step || "-")}</div>
        <div><b>셋업일:</b> ${escapeHtml(rec.setup_date || "-")}</div>
        <div><b>구분:</b> ${escapeHtml(rec.recipe_type || "-")}</div>
      </div>
      <div><b>설비:</b> ${renderBadges(rec.equipments, "eq")}</div>
      <div><b>PRODUCT:</b> ${renderBadges(rec.products, "prod")}</div>
      <div><b>${isHandler ? "연결된 Vision (클릭 시 상세 조회):" : "연결된 Handler (클릭 시 상세 조회):"}</b> ${linksHtml}</div>
      <div><b>설명:</b> ${escapeHtml(rec.description || "설명 없음")}</div>
      <div style="margin-top:6px;">
        <b>파라미터 설정표</b>
        <div style="margin-top:4px;">${renderParamTableHtml(rec.xml_content, "등록된 파라미터가 없습니다.")}</div>
      </div>
      ${imgsHtml}
    </div>
  `;
}

function buildUnifiedRecipeCardHtml(r, opts = {}) {
  const isHandler = r.recipe_type === "HANDLER";
  const typeIcon = isHandler ? "🧩" : "📷";
  const isSel = Boolean(opts.selected);
  const selStyle = isSel ? "border:2px solid #2563EB;background:#EFF6FF;" : "";
  const onCardClick = opts.onCardClick || "";
  const clickableLinks = Boolean(opts.clickableLinks);
  const linksHtml = renderLinkedRecipeChipsHtml(r, clickableLinks);

  const actionsHtml = opts.mode === "check"
    ? `
      <div class="inline-actions">
        <button type="button" class="btn sm" onclick="event.stopPropagation(); openRecipeHistoryModal(${r.id})">📜 이력</button>
        <button type="button" class="btn sm" onclick="event.stopPropagation(); copyRecipeItem(${r.id}, false)">📋 Copy</button>
        <button type="button" class="btn sm primary" onclick="event.stopPropagation(); jumpToEditRecipe(${r.id})">✏️ 수정</button>
        <button type="button" class="btn sm danger" onclick="event.stopPropagation(); deleteRecipeItem(${r.id}, '${escapeHtml(r.name || "")}')">🗑️ 삭제</button>
      </div>
    `
    : `
      <div class="inline-actions">
        <button type="button" class="btn sm" onclick="event.stopPropagation(); openRecipeHistoryModal(${r.id})">📜 이력</button>
        <button type="button" class="btn sm" onclick="event.stopPropagation(); copyRecipeItem(${r.id}, true)">📋 Copy</button>
        <button type="button" class="btn sm danger" onclick="event.stopPropagation(); deleteRecipeItem(${r.id}, '${escapeHtml(r.name || "")}')">🗑️ 삭제</button>
      </div>
    `;

  return `
    <div class="rc-card" style="cursor:pointer;${selStyle}" onclick="${onCardClick}">
      <div class="panel-header" style="margin-bottom:6px;">
        <span>${typeIcon} <b>${escapeHtml(r.name)}</b> <span class="muted">(${escapeHtml(r.version || "-")}) · Step: ${escapeHtml(r.step || "-")} · 셋업일: ${escapeHtml(r.setup_date || "-")}</span></span>
        ${actionsHtml}
      </div>
      <div style="margin-bottom:4px;"><b>설비:</b> ${renderBadges(r.equipments, "eq")} &nbsp; <b>PRODUCT:</b> ${renderBadges(r.products, "prod")}</div>
      <div><b>${isHandler ? "연결된 Vision:" : "연결된 Handler:"}</b> ${linksHtml}</div>
    </div>
  `;
}

function renderRecipeCheck() {
  const box = document.getElementById("recipeCheckContainer");
  if (!box) return;
  const mode = STATE.recipeCheckMode || "HANDLER";
  syncRadioGroupValue("rcCheckFilterType", mode);
  const q = (document.getElementById("rcCheckSearch")?.value || "").trim().toLowerCase();

  const items = STATE.recipes.filter(r => {
    if (mode !== "ALL" && r.recipe_type !== mode) return false;
    if (!q) return true;
    const blob = [r.name, r.version, r.product, r.equipment, r.step, r.description, r.xml_content].join(" ").toLowerCase();
    return blob.includes(q);
  });

  if (!items.length) {
    STATE.selectedRecipeCheckId = null;
    STATE.inspectedLinkedRecipeId = null;
    box.innerHTML = `<div class="muted">표시할 레시피가 없습니다.</div>`;
    renderRecipeCheckDetail(null);
    return;
  }

  const selectedCard = STATE.selectedRecipeCheckId != null
    ? (items.find(r => Number(r.id) === Number(STATE.selectedRecipeCheckId)) || null)
    : null;
  if (!selectedCard && !STATE.inspectedLinkedRecipeId) {
    STATE.selectedRecipeCheckId = null;
  }

  const rightTarget = STATE.inspectedLinkedRecipeId != null
    ? ((STATE.recipes || []).find(r => Number(r.id) === Number(STATE.inspectedLinkedRecipeId)) || selectedCard)
    : selectedCard;

  box.innerHTML = items.map(r => buildUnifiedRecipeCardHtml(r, {
    mode: "check",
    selected: Boolean(selectedCard && Number(r.id) === Number(selectedCard.id)),
    clickableLinks: true,
    onCardClick: `selectRecipeCheckItem(${r.id})`,
  })).join("");

  renderRecipeCheckDetail(rightTarget);
}

/* 4. 파라미터 직접 등록 & XML 가져오기 */
function renderParamRows() {
  const wrap = document.getElementById("paramRowsContainer");
  if (!wrap) return;
  if (!STATE.draftParams.length) {
    wrap.innerHTML = "<div class='muted'>등록할 파라미터 행이 없습니다. [➕ 행 추가]를 눌러주세요.</div>";
    return;
  }
  const trs = STATE.draftParams.map((p, idx) => `
    <tr>
      <td><input type="text" placeholder="파라미터" value="${escapeHtml(p.key)}" oninput="updateParamRow(${idx}, 'key', this.value); syncXmlFromParamRows();" /></td>
      <td><input type="text" placeholder="설정값" value="${escapeHtml(p.val)}" oninput="updateParamRow(${idx}, 'val', this.value); syncXmlFromParamRows();" /></td>
      <td><input type="text" placeholder="비고" value="${escapeHtml(p.note || "")}" oninput="updateParamRow(${idx}, 'note', this.value); syncXmlFromParamRows();" /></td>
      <td style="text-align:center;"><button type="button" class="btn sm danger" onclick="removeParamRow(${idx}); syncXmlFromParamRows();">삭제</button></td>
    </tr>
  `).join("");
  wrap.innerHTML = `
    <table class="param-view-table param-edit-table">
      <thead>
        <tr>
          <th style="width:30%;">파라미터</th>
          <th style="width:24%;">설정값</th>
          <th>비고</th>
          <th style="width:64px;">관리</th>
        </tr>
      </thead>
      <tbody>${trs}</tbody>
    </table>
  `;
}

function addParamRow(key = "", val = "", note = "") {
  STATE.draftParams.push({ key, val, note });
  renderParamRows();
}

function removeParamRow(idx) {
  STATE.draftParams.splice(idx, 1);
  renderParamRows();
}

function updateParamRow(idx, field, value) {
  if (!STATE.draftParams[idx]) return;
  STATE.draftParams[idx][field] = value;
}

function buildXmlFromParams(params) {
  const valid = (params || []).filter(p => String(p.key || "").trim());
  if (!valid.length) return "<Recipe></Recipe>";
  const lines = valid.map(p => {
    const tag = String(p.key).trim().replace(/[^a-zA-Z0-9_-]/g, "_") || "Param";
    const v = escapeHtml(p.val || "");
    const noteAttr = p.note ? ` note="${escapeHtml(p.note)}"` : "";
    return `  <${tag}${noteAttr}>${v}</${tag}>`;
  });
  return `<Recipe>
${lines.join("\n")}
</Recipe>`;
}

function parseParamsFromXmlString(xmlStr) {
  const raw = (xmlStr || "").trim();
  if (!raw) return [];
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(raw, "text/xml");
    if (doc.querySelector("parsererror")) return [];
    const out = [];
    const all = Array.from(doc.getElementsByTagName("*"));
    for (const el of all) {
      if (el.children.length === 0) {
        const k = el.tagName;
        const v = (el.textContent || "").trim();
        const note = el.getAttribute("note") || "";
        if (k) out.push({ key: k, val: v, note });
      }
    }
    return out;
  } catch (_) {
    return [];
  }
}

function importParamsFromNewXml() {
  const xmlEl = document.getElementById("newRecXml");
  if (!xmlEl) return;
  const parsed = parseParamsFromXmlString(xmlEl.value);
  if (!parsed.length) {
    alert("XML에서 추출할 파라미터 태그를 찾지 못했거나 XML 형식이 올바르지 않습니다.");
    return;
  }
  STATE.draftParams = parsed;
  renderParamRows();
}

function syncXmlFromParamRows() {
  const xmlEl = document.getElementById("newRecXml");
  if (!xmlEl) return;
  xmlEl.value = buildXmlFromParams(STATE.draftParams);
}

function syncParamsFromXmlText(xmlVal) {
  const parsed = parseParamsFromXmlString(xmlVal);
  if (parsed.length) {
    STATE.draftParams = parsed;
    renderParamRows();
  }
}

function renderRecipeLinkSelectors() {
  const rtype = document.getElementById("newRecType")?.value || "HANDLER";
  const box = document.getElementById("newRecLinkBox");
  if (!box) return;
  if (rtype === "HANDLER") {
    const visions = STATE.recipes.filter(r => r.recipe_type === "VISION");
    box.innerHTML = `<label>연결할 Vision Recipe (복수 선택)</label><select id="newRecLinkIds" multiple size="3" style="width:100%;">${visions.map(v => `<option value="${v.id}">${escapeHtml(v.name)} (${escapeHtml(v.version)})</option>`).join("")}</select>`;
  } else {
    const handlers = STATE.recipes.filter(r => r.recipe_type === "HANDLER");
    box.innerHTML = `<label>등록/연결할 Handler Recipe (복수 선택)</label><select id="newRecLinkIds" multiple size="3" style="width:100%;">${handlers.map(h => `<option value="${h.id}">${escapeHtml(h.name)} (${escapeHtml(h.version)}) [설비: ${escapeHtml(h.equipment)}]</option>`).join("")}</select>`;
  }
}

async function submitNewRecipe() {
  flushComboKeys(["newRecEq", "newRecProd", "newRecStep"]);
  const rtype = document.getElementById("newRecType").value;
  const selEl = document.getElementById("newRecLinkIds");
  const linkedIds = selEl ? Array.from(selEl.selectedOptions).map(o => Number(o.value)) : [];
  const xmlEl = document.getElementById("newRecXml");
  const xmlContent = buildXmlFromParams(STATE.draftParams || []);
  if (xmlEl) xmlEl.value = xmlContent;

  const payload = {
    recipe_type: rtype,
    name: document.getElementById("newRecName").value,
    version: document.getElementById("newRecVer").value,
    step: document.getElementById("newRecStep").value,
    equipments: document.getElementById("newRecEqCsv").value,
    products: document.getElementById("newRecProdCsv").value,
    setup_date_unknown: Boolean(document.getElementById("newRecSetupUnknown")?.checked),
    setup_date: document.getElementById("newRecSetupDate").value,
    history_note: document.getElementById("newRecHistNote").value,
    description: document.getElementById("newRecDesc").value,
    xml_content: xmlContent,
    linked_vision_ids: rtype === "HANDLER" ? linkedIds : [],
    linked_handler_ids: rtype === "VISION" ? linkedIds : [],
    images_base64: STATE.draftRecCreateImgs,
  };
  const res = await fetch("/api/recipes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) {
    const err = await res.json();
    alert(err.detail || "등록 실패");
    return;
  }
  const created = await res.json();
  STATE.selectedRecipeId = created.id;
  STATE.draftRecCreateImgs = [];
  document.getElementById("newRecName").value = "";
  setMultiComboValues("newRecEq", "");
  setMultiComboValues("newRecProd", "");
  document.getElementById("recCreateImgs").innerHTML = "";
  const unkEl = document.getElementById("newRecSetupUnknown");
  if (unkEl) unkEl.checked = false;
  const dtEl = document.getElementById("newRecSetupDate");
  if (dtEl) { dtEl.disabled = false; dtEl.value = STATE.today || ""; }
  renderMultiComboChips("newRecProd");
  await loadBootstrap();
  applyDefaultNewRecipeVersion274();
}

function setRecFilterType(val) {
  STATE.recFilterType = val || "ALL";
  renderRecipes();
}

function renderRecipes() {
  renderRecipeLinkSelectors();
  renderParamRows();
  renderMultiComboChips("newRecEq");
  renderMultiComboChips("newRecProd");

  const q = (document.getElementById("recSearch")?.value || "").trim().toLowerCase();
  const fType = STATE.recFilterType || "ALL";
  const list = STATE.recipes.filter(r => {
    if (fType !== "ALL" && r.recipe_type !== fType) return false;
    if (!q) return true;
    const blob = [r.name, r.version, r.product, r.equipment, r.step, r.description].join(" ").toLowerCase();
    return blob.includes(q);
  });
  if (!STATE.selectedRecipeId && list.length) STATE.selectedRecipeId = list[0].id;

  document.getElementById("recipeListContainer").innerHTML = list.map(r => {
    const badge = r.recipe_type === "HANDLER" ? "🧩 HANDLER" : "📷 VISION";
    const active = r.id === STATE.selectedRecipeId ? "active" : "";
    const linksTxt = r.recipe_type === "VISION"
      ? (r.linked_handlers || []).map(x => x.handler_name).join(", ")
      : (r.linked_visions || []).map(x => x.vision_name).join(", ");
    return `
      <div class="rec-item ${active}" onclick="selectRecipe(${r.id}, false)">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;">
          <div><b>${badge} | ${escapeHtml(r.name)}</b> <span class="muted">(${escapeHtml(r.version)})</span></div>
          <div class="inline-actions">
            <button type="button" class="btn sm" onclick="event.stopPropagation(); openRecipeHistoryModal(${r.id})">📜 이력</button>
            <button type="button" class="btn sm" onclick="event.stopPropagation(); copyRecipeItem(${r.id}, false)">📋 Copy</button>
            <button type="button" class="btn sm" onclick="event.stopPropagation(); jumpToEditRecipe(${r.id})">✏️ 수정 메뉴로</button>
            <div class="inline-actions">
            <button type="button" class="btn sm" onclick="event.stopPropagation(); openRecipeHistoryModal(${r.id})">📜 이력</button>
            <button type="button" class="btn sm danger" onclick="event.stopPropagation(); deleteRecipeItem(${r.id}, '${escapeHtml(r.name || "")}')">🗑️ 삭제</button>
          </div>
          </div>
        </div>
        <div style="margin-top:4px;"><b>설비(${(r.equipments||[]).length}대):</b> ${renderBadges(r.equipments, "eq")}</div>
        <div style="margin-top:2px;"><b>Product(${(r.products||[]).length}개):</b> ${renderBadges(r.products, "prod")} <span class="muted">| 셋업일: ${escapeHtml(r.setup_date || "-")}</span></div>
        ${linksTxt ? `<div class="muted" style="margin-top:2px;">↳ 연결: ${escapeHtml(linksTxt)}</div>` : ""}
      </div>`;
  }).join("") || "<span class='muted'>등록된 레시피가 없습니다.</span>";
}

function setRecEditFilterType(val) {
  STATE.recEditFilterType = val || "ALL";
  renderRecipeEditMenu();
}

function renderRecipeEditMenu() {
  const listBox = document.getElementById("recipeEditListContainer");
  if (!listBox) return;
  const fType = STATE.recEditFilterType || "HANDLER";
  syncRadioGroupValue("recEditFilterType", fType);
  const q = (document.getElementById("recEditSearch")?.value || "").trim().toLowerCase();
  const list = STATE.recipes.filter(r => {
    if (fType !== "ALL" && r.recipe_type !== fType) return false;
    if (!q) return true;
    const blob = [r.name, r.version, r.product, r.equipment, r.step, r.description].join(" ").toLowerCase();
    return blob.includes(q);
  });
  if (!STATE.selectedRecipeId && list.length) STATE.selectedRecipeId = list[0].id;

  listBox.innerHTML = list.map(r => buildUnifiedRecipeCardHtml(r, {
    mode: "edit",
    selected: Number(r.id) === Number(STATE.selectedRecipeId),
    clickableLinks: false,
    onCardClick: `selectRecipe(${r.id}, true)`,
  })).join("") || "<span class='muted'>대상 레시피가 없습니다.</span>";

  renderRecipeEdit();
}

function selectRecipe(id, fromEditMenu = false) {
  STATE.selectedRecipeId = id;
  STATE.draftRecEditImgs = [];
  if (fromEditMenu) renderRecipeEditMenu();
  else renderRecipes();
}

function renderRecipeEdit() {
  const r = STATE.recipes.find(x => x.id === STATE.selectedRecipeId);
  const box = document.getElementById("recipeEditBody");
  if (!r) {
    box.innerHTML = "<span class='muted'>수정할 레시피를 선택하세요.</span>";
    return;
  }
  const imgs = (r.images || []).map(im => `<img src="${im.url}" alt="${escapeHtml(im.file_name)}" />`).join("");
  box.innerHTML = `
    <div class="form-grid-3">
      <div><label>명칭</label><input id="edRecName" type="text" value="${escapeHtml(r.name)}" /></div>
      <div><label>버전</label><input id="edRecVer" type="text" value="${escapeHtml(r.version || "")}" /></div>
      <div>
        <label>Step <span class="tip-badge" data-tip="Step 선택 또는 직접 입력 (저장 시 기준정보 추가)">ⓘ</span></label>
        <div id="edRecStepComboWrap" class="multi-combo-wrap single-combo-wrap" onclick="focusMultiCombo('edRecStepInput')">
          <div id="edRecStepChips" class="multi-combo-chips"></div>
          <input id="edRecStepInput" class="multi-combo-input" type="text" autocomplete="off"
            placeholder="Step 선택 또는 입력"
            onfocus="openMultiCombo('edRecStep')"
            oninput="onMultiComboInput('edRecStep')"
            onkeydown="onMultiComboKeydown(event, 'edRecStep')" />
          <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('edRecStep')">▾</button>
          <div id="edRecStepDropdown" class="multi-combo-dropdown hidden"></div>
        </div>
        <input id="edRecStep" type="hidden" value="${escapeHtml(r.step || "")}" />
      </div>
    </div>
    <div class="multi-field-box">
      <label>셋업 설비 <span class="tip-badge" data-tip="콤보박스 선택 / 콤마·Enter로 연속 추가">ⓘ</span></label>
      <div id="edRecEqComboWrap" class="multi-combo-wrap" onclick="focusMultiCombo('edRecEqInput')">
        <div id="edRecEqChips" class="multi-combo-chips"></div>
        <input id="edRecEqInput" class="multi-combo-input" type="text" autocomplete="off"
          placeholder="설비 선택 또는 입력"
          onfocus="openMultiCombo('edRecEq')"
          oninput="onMultiComboInput('edRecEq')"
          onkeydown="onMultiComboKeydown(event, 'edRecEq')" />
        <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('edRecEq')">▾</button>
        <div id="edRecEqDropdown" class="multi-combo-dropdown hidden"></div>
      </div>
      <input id="edRecEqCsv" type="hidden" value="${escapeHtml(r.equipment || "")}" />
    </div>
    <div class="multi-field-box">
      <label>사용 PRODUCT <span class="tip-badge" data-tip="콤보박스 선택 / 콤마·Enter로 연속 추가 · 직접 입력 시 기준정보 추가">ⓘ</span></label>
      <div id="edRecProdComboWrap" class="multi-combo-wrap" onclick="focusMultiCombo('edRecProdInput')">
        <div id="edRecProdChips" class="multi-combo-chips"></div>
        <input id="edRecProdInput" class="multi-combo-input" type="text" autocomplete="off"
          placeholder="PRODUCT 선택 또는 입력"
          onfocus="openMultiCombo('edRecProd')"
          oninput="onMultiComboInput('edRecProd')"
          onkeydown="onMultiComboKeydown(event, 'edRecProd')" />
        <button type="button" class="multi-combo-toggle" tabindex="-1" onclick="event.stopPropagation(); toggleMultiCombo('edRecProd')">▾</button>
        <div id="edRecProdDropdown" class="multi-combo-dropdown hidden"></div>
      </div>
      <input id="edRecProdCsv" type="hidden" value="${escapeHtml(r.product || "")}" />
    </div>
    <div class="form-grid-3" style="margin-top:8px;">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
          <label style="margin-bottom:0;">셋업일</label>
          <label style="display:inline-flex;align-items:center;gap:4px;font-size:0.78rem;font-weight:600;color:#475569;cursor:pointer;margin-bottom:0;">
            <input type="checkbox" id="edRecSetupUnknown" ${r.setup_date === "미상" ? "checked" : ""} onchange="toggleSetupDateUnknown('edit')" /> 셋업날짜 모름
          </label>
        </div>
        <input id="edRecSetupDate" type="date" style="margin-top:4px;" value="${escapeHtml(r.setup_date === "미상" ? "" : (r.setup_date || STATE.today))}" ${r.setup_date === "미상" ? "disabled" : ""} />
      </div>
      <div><label>작업자</label><input id="edRecActor" type="text" value="유철형" list="assigneeOptionsList" placeholder="작업자명" /></div>
      <div><label>수정 내용 (이력 기록)</label><input id="edRecHistNote" type="text" value="" placeholder="변경 사유/내용 입력" /></div>
    </div>
    <div style="margin-top:8px;"><label>설명</label><input id="edRecDesc" type="text" value="${escapeHtml(r.description || "")}" /></div>
    <div class="sub-box" style="margin-top:10px;">
      <div class="panel-header" style="margin-bottom:6px;">
        <span>⚙️ 파라미터 설정표</span>
        <button type="button" class="btn sm" onclick="addEditParamRow()">➕ 행 추가</button>
      </div>
      <div id="editParamRowsContainer"></div>
      <textarea id="edRecXml" class="hidden">${escapeHtml(r.xml_content || "")}</textarea>
    </div>
    <div class="paste-zone armed" id="recEditPasteZone" style="margin-top:8px;">
      <label><input type="checkbox" id="recEditPasteArmed" checked onchange="togglePasteZone('recEditPasteZone', this.checked)" /> ✓ Ctrl+V 이미지 추가 <span class="tip-badge" data-tip="체크 후 Ctrl+V를 누르면 캡처 이미지가 즉시 첨부됩니다">ⓘ</span></label>
      <div id="recEditImgs" class="thumb-row">${imgs}</div>
    </div>
    <div class="inline-actions" style="margin-top:12px;">
      <button class="btn primary" onclick="saveRecipeEdit(${r.id})">수정사항 저장</button>
      <button type="button" class="btn" onclick="openRecipeHistoryModal(${r.id})">📜 이력 보기</button>
      <button type="button" class="btn" onclick="copyRecipeItem(${r.id}, true)">📋 Copy</button>
      <button type="button" class="btn danger" onclick="deleteRecipeItem(${r.id}, '${escapeHtml(r.name || "")}')">🗑️ 삭제</button>
    </div>`;
  populateAutoSelects();
  setMultiComboValues("edRecEq", r.equipment || "");
  setMultiComboValues("edRecProd", r.product || "");
  setMultiComboValues("edRecStep", r.step || "");
  const parsedEd = parseParamsFromXmlString(r.xml_content || "");
  STATE.draftEditParams = parsedEd.length ? parsedEd : [];
  renderEditParamRows();
}

function renderEditParamRows() {
  const wrap = document.getElementById("editParamRowsContainer");
  if (!wrap) return;
  const rows = STATE.draftEditParams || [];
  if (!rows.length) {
    wrap.innerHTML = "<div class='muted'>등록된 파라미터가 없습니다. [➕ 행 추가]로 항목을 추가하세요.</div>";
    return;
  }
  const trs = rows.map((p, idx) => `
    <tr>
      <td><input type="text" placeholder="파라미터" value="${escapeHtml(p.key || "")}" oninput="updateEditParamRow(${idx}, 'key', this.value)" /></td>
      <td><input type="text" placeholder="설정값" value="${escapeHtml(p.val || "")}" oninput="updateEditParamRow(${idx}, 'val', this.value)" /></td>
      <td><input type="text" placeholder="비고" value="${escapeHtml(p.note || "")}" oninput="updateEditParamRow(${idx}, 'note', this.value)" /></td>
      <td style="text-align:center;"><button type="button" class="btn sm danger" onclick="removeEditParamRow(${idx})">삭제</button></td>
    </tr>
  `).join("");
  wrap.innerHTML = `
    <table class="param-view-table param-edit-table">
      <thead>
        <tr>
          <th style="width:30%;">파라미터</th>
          <th style="width:24%;">설정값</th>
          <th>비고</th>
          <th style="width:64px;">관리</th>
        </tr>
      </thead>
      <tbody>${trs}</tbody>
    </table>
  `;
}

function addEditParamRow(key = "", val = "", note = "") {
  STATE.draftEditParams = STATE.draftEditParams || [];
  STATE.draftEditParams.push({ key, val, note });
  renderEditParamRows();
}

function removeEditParamRow(idx) {
  if (!STATE.draftEditParams) return;
  STATE.draftEditParams.splice(idx, 1);
  renderEditParamRows();
}

function updateEditParamRow(idx, field, value) {
  if (!STATE.draftEditParams || !STATE.draftEditParams[idx]) return;
  STATE.draftEditParams[idx][field] = value;
}

async function saveRecipeEdit(id) {
  flushComboKeys(["edRecEq", "edRecProd", "edRecStep"]);
  const payload = {
    name: document.getElementById("edRecName").value,
    version: document.getElementById("edRecVer").value,
    step: document.getElementById("edRecStep").value,
    equipments: document.getElementById("edRecEqCsv").value,
    products: document.getElementById("edRecProdCsv").value,
    setup_date_unknown: Boolean(document.getElementById("edRecSetupUnknown")?.checked),
    setup_date: document.getElementById("edRecSetupDate").value,
    actor: (document.getElementById("edRecActor")?.value || "").trim() || "유철형",
    history_note: document.getElementById("edRecHistNote").value,
    description: document.getElementById("edRecDesc").value,
    xml_content: buildXmlFromParams(STATE.draftEditParams || []),
    images_base64: STATE.draftRecEditImgs,
  };
  const res = await fetch(`/api/recipes/${id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
  if (!res.ok) {
    const err = await res.json();
    alert(err.detail || "수정 실패");
    return;
  }
  STATE.draftRecEditImgs = [];
  await loadBootstrap();
}

async function deleteRecipeItem(id, recName = "") {
  const label = recName ? `"${recName}" 레시피` : "선택한 레시피";
  if (!confirm(`${label}를 삭제하시겠습니까? 연결 정보 및 이미지도 함께 삭제됩니다.`)) return;
  const res = await fetch(`/api/recipes/${id}`, { method: "DELETE" });
  if (!res.ok) {
    let msg = "레시피 삭제 실패";
    try {
      const err = await res.json();
      if (err.detail) msg = err.detail;
    } catch (_) {}
    alert(msg);
    return;
  }
  if (Number(STATE.selectedRecipeId) === Number(id)) STATE.selectedRecipeId = null;
  if (Number(STATE.selectedRecipeCheckId) === Number(id)) STATE.selectedRecipeCheckId = null;
  await loadBootstrap();
}

async function removeRecipe(id) {
  await deleteRecipeItem(id, "");
}

function renderEqMatrix() {
  const eqs = STATE.options.Equipment || [];
  const rows = eqs.map(eq => {
    const hs = STATE.recipes.filter(r => r.recipe_type === "HANDLER" && (r.equipments || []).some(x => x.toLowerCase() === eq.toLowerCase())).map(x => x.name);
    const vs = STATE.recipes.filter(r => r.recipe_type === "VISION" && (r.equipments || []).some(x => x.toLowerCase() === eq.toLowerCase())).map(x => x.name);
    const prods = [...new Set(STATE.recipes.filter(r => (r.equipments || []).some(x => x.toLowerCase() === eq.toLowerCase())).flatMap(r => r.products || []))];
    return `<tr><td><b>${escapeHtml(eq)}</b></td><td>${hs.length}개 (${escapeHtml(hs.join(", ") || "-")})</td><td>${vs.length}개 (${escapeHtml(vs.join(", ") || "-")})</td><td>${renderBadges(prods, "prod")}</td></tr>`;
  }).join("");
  document.getElementById("eqMatrixContainer").innerHTML = `<table><thead><tr><th>설비</th><th>Handler</th><th>Vision</th><th>적용 Product</th></tr></thead><tbody>${rows}</tbody></table>`;
}

async function runFolderDiff() {
  const src_dir = document.getElementById("diffSrcDir").value;
  const dst_dir = document.getElementById("diffDstDir").value;
  const res = await fetch("/api/diff", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ src_dir, dst_dir }) });
  const data = await res.json();
  if (data.error) {
    document.getElementById("diffResultContainer").innerHTML = `<span class="muted">${escapeHtml(data.error)}</span>`;
    return;
  }
  const rows = (data.rows || []).map(r => `<tr><td>${escapeHtml(r.path)}</td><td><b>${escapeHtml(r.status)}</b></td><td>${escapeHtml(r.src_hash)}</td><td>${escapeHtml(r.dst_hash)}</td></tr>`).join("");
  document.getElementById("diffResultContainer").innerHTML = `<table><thead><tr><th>파일 경로</th><th>상태</th><th>기준 해시</th><th>대상 해시</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/* 2. 기준정보 추가 / 수정 / 삭제 */
async function submitMasterItems() {
  const category = document.getElementById("masterCat").value;
  const items = document.getElementById("masterItemsInput").value;
  if (!String(items || "").trim()) return;
  await fetch("/api/master", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ category, items }) });
  document.getElementById("masterItemsInput").value = "";
  await loadBootstrap();
}

function startEditMaster(id) {
  STATE.editingMasterId = id;
  renderMasterList();
}

function cancelEditMaster() {
  STATE.editingMasterId = null;
  renderMasterList();
}

async function saveEditMaster(id) {
  const nameEl = document.getElementById(`mEditName_${id}`);
  const descEl = document.getElementById(`mEditDesc_${id}`);
  if (!nameEl) return;
  const res = await fetch(`/api/master/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: nameEl.value, description: descEl ? descEl.value : "" }),
  });
  if (!res.ok) {
    const err = await res.json();
    alert(err.detail || "기준정보 수정 실패");
    return;
  }
  STATE.editingMasterId = null;
  await loadBootstrap();
}

async function deleteMaster(id, name, force = false) {
  const url = force ? `/api/master/${id}?force=true` : `/api/master/${id}`;
  const res = await fetch(url, { method: "DELETE" });
  if (!res.ok) {
    const err = await res.json();
    alert(err.detail || "기준정보 삭제 실패");
    return;
  }
  const data = await res.json();
  if (data.needs_confirm && !force) {
    if (confirm(data.message)) {
      await deleteMaster(id, name, true);
    }
    return;
  }
  if (STATE.editingMasterId === id) STATE.editingMasterId = null;
  await loadBootstrap();
}

function renderMasterList() {
  const container = document.getElementById("masterListContainer");
  if (!container) return;
  const selectedCat = document.getElementById("masterCat")?.value || "";
  const categories = ["Equipment", "Product", "Step", "Department", "Assignee"];

  const orderedCats = selectedCat
    ? [selectedCat, ...categories.filter(c => c !== selectedCat)]
    : categories;

  container.innerHTML = orderedCats.map(cat => {
    const rows = STATE.master.filter(m => m.category === cat);
    const isFocus = cat === selectedCat;
    const rowsHtml = rows.length
      ? rows.map(m => {
          if (STATE.editingMasterId === m.id) {
            return `
              <div class="master-row">
                <div class="master-edit-inline">
                  <input id="mEditName_${m.id}" type="text" value="${escapeHtml(m.name)}" />
                  <input id="mEditDesc_${m.id}" type="text" value="${escapeHtml(m.description || "")}" placeholder="설명" />
                </div>
                <div class="inline-actions">
                  <button class="btn sm primary" onclick="saveEditMaster(${m.id})">저장</button>
                  <button class="btn sm" onclick="cancelEditMaster()">취소</button>
                </div>
              </div>`;
          }
          return `
            <div class="master-row">
              <div>
                <b>${escapeHtml(m.name)}</b>
                ${m.description ? `<span class="muted"> · ${escapeHtml(m.description)}</span>` : ""}
              </div>
              <div class="inline-actions">
                <button class="btn sm" onclick="startEditMaster(${m.id})">✏️ 수정</button>
                <button class="btn sm danger" onclick="deleteMaster(${m.id}, '${escapeHtml(m.name)}', false)">🗑️ 삭제</button>
              </div>
            </div>`;
        }).join("")
      : `<div class="muted" style="margin-top:6px;">등록된 항목이 없습니다.</div>`;

    return `
      <div class="master-group" style="${isFocus ? "border-color:#93C5FD;" : ""}">
        <div class="panel-header" style="margin-bottom:4px;">
          <span>${escapeHtml(cat)} (${rows.length})</span>
        </div>
        ${rowsHtml}
      </div>`;
  }).join("");
}

function togglePasteZone(zoneId, armed) {
  const z = document.getElementById(zoneId);
  if (z) z.classList.toggle("armed", !!armed);
}

document.addEventListener("paste", e => {
  const items = (e.clipboardData && e.clipboardData.items) || [];
  for (const it of items) {
    if (it.type && it.type.startsWith("image/")) {
      const file = it.getAsFile();
      if (!file) continue;
      const reader = new FileReader();
      reader.onload = ev => {
        const b64 = ev.target.result;
        if (!document.getElementById("newTodoModal").classList.contains("hidden") && document.getElementById("todoCreatePasteArmed")?.checked) {
          STATE.draftTodoImgs.push(b64);
          document.getElementById("todoCreateImgs").innerHTML += `<img src="${b64}" />`;
          return;
        }
        if (document.getElementById("tab-recipes").classList.contains("active")) {
          if (document.getElementById("recEditPasteArmed")?.checked && STATE.selectedRecipeId) {
            STATE.draftRecEditImgs.push(b64);
            document.getElementById("recEditImgs").innerHTML += `<img src="${b64}" />`;
          } else if (document.getElementById("recCreatePasteArmed")?.checked) {
            STATE.draftRecCreateImgs.push(b64);
            document.getElementById("recCreateImgs").innerHTML += `<img src="${b64}" />`;
          }
        }
      };
      reader.readAsDataURL(file);
    }
  }
});

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("/static/sw.js").catch(() => {});
}

loadBootstrap();


document.addEventListener("mouseover", e => {
  const badge = e.target.closest(".tip-badge");
  if (!badge) return;
  const rect = badge.getBoundingClientRect();
  badge.style.setProperty("--tip-x", `${Math.round(rect.left + rect.width / 2)}px`);
  badge.style.setProperty("--tip-y", `${Math.round(rect.top)}px`);
  badge.classList.add("tip-show");
});
document.addEventListener("mouseout", e => {
  const badge = e.target.closest(".tip-badge");
  if (!badge) return;
  badge.classList.remove("tip-show");
});


// --- [v2.7.11-Local] 날짜 기반 레시피 버전 기본값 (v.YYYYMMDD_1, 2, 3) ---
function getTodayYmdStamp274() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}${m}${d}`;
}

function computeNextRecipeDateVersion274(recName = "") {
  const stamp = getTodayYmdStamp274();
  const prefix = `v.${stamp}_`;
  const cleanName = String(recName || "").trim().toLowerCase();
  const list = Array.isArray(STATE.recipes) ? STATE.recipes : [];
  let maxSeq = 0;

  for (const r of list) {
    const ver = String(r.version || "").trim();
    if (!ver.startsWith(prefix)) continue;
    if (cleanName && String(r.name || "").trim().toLowerCase() !== cleanName) continue;
    const num = parseInt(ver.slice(prefix.length), 10);
    if (!Number.isNaN(num) && num > maxSeq) maxSeq = num;
  }
  return `${prefix}${maxSeq + 1}`;
}

function applyDefaultNewRecipeVersion274() {
  const verEl = document.getElementById("newRecVer");
  if (!verEl) return;
  const nameEl = document.getElementById("newRecName");
  verEl.value = computeNextRecipeDateVersion274(nameEl ? nameEl.value : "");
}

// --- [v2.7.11-Local] Recipe Copy 기능 ---
async function copyRecipeItem(recipeId, openInEdit = false) {
  const res = await fetch(`/api/recipes/${recipeId}/copy`, { method: "POST" });
  if (!res.ok) {
    let msg = "레시피 복사 실패";
    try {
      const err = await res.json();
      if (err.detail) msg = err.detail;
    } catch (_) {}
    alert(msg);
    return;
  }
  const copied = await res.json();
  STATE.selectedRecipeId = copied.id;
  STATE.selectedRecipeCheckId = copied.id;
  await loadBootstrap();
  if (openInEdit) {
    switchMainTab("recipe-edit");
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setMultiComboValues("newRecStep", document.getElementById("newRecStep")?.value || "Step01_Align");
  setTimeout(applyDefaultNewRecipeVersion274, 120);
  const recNameEl = document.getElementById("newRecName");
  if (recNameEl) {
    recNameEl.addEventListener("change", applyDefaultNewRecipeVersion274);
  }
});


// --- [v2.7.11-Local] XML/파라미터 표 렌더링 헬퍼 (파라미터 | 설정값 | 비고) ---
function renderParamTableHtml(xmlOrParams, emptyText = "등록된 파라미터가 없습니다.") {
  const rows = Array.isArray(xmlOrParams) ? xmlOrParams : parseParamsFromXmlString(xmlOrParams);
  if (!rows.length) {
    return `<div class="muted" style="padding:8px 0;">${escapeHtml(emptyText)}</div>`;
  }
  const bodyHtml = rows.map(p => `
    <tr>
      <td><b>${escapeHtml(p.key || "-")}</b></td>
      <td><code>${escapeHtml(p.val || "-")}</code></td>
      <td class="muted">${escapeHtml(p.note || "-")}</td>
    </tr>
  `).join("");
  return `
    <div class="param-table-wrap">
      <table class="param-view-table">
        <thead>
          <tr>
            <th style="width:32%;">파라미터</th>
            <th style="width:26%;">설정값</th>
            <th>비고</th>
          </tr>
        </thead>
        <tbody>${bodyHtml}</tbody>
      </table>
    </div>
  `;
}


// --- [v2.7.11-Local] 레시피 수정 이력 팝업 모달 (일시 | 작업자 | 구분 | 내용) ---
function getNowKstDateTimeStr279() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

function openRecipeHistoryModal(recipeId) {
  const rec = (STATE.recipes || []).find(r => Number(r.id) === Number(recipeId));
  if (!rec) return;
  STATE.historyModalRecipeId = Number(recipeId);

  const titleEl = document.getElementById("recHistModalTitle");
  const subEl = document.getElementById("recHistModalSubtitle");
  const timeEl = document.getElementById("recHistNewTime");
  const actorEl = document.getElementById("recHistNewActor");
  const detailEl = document.getElementById("recHistNewDetail");

  if (titleEl) titleEl.textContent = `📜 레시피 수정 이력 — ${rec.name}`;
  if (subEl) subEl.textContent = `유형: ${rec.recipe_type || "-"} · 현재 버전: ${rec.version || "-"} · Step: ${rec.step || "-"}`;
  if (timeEl) timeEl.value = getNowKstDateTimeStr279();
  if (actorEl && !actorEl.value.trim()) actorEl.value = "유철형";
  if (detailEl) detailEl.value = "";

  renderRecipeHistoryModalTable(rec);
  document.getElementById("recipeHistoryModal")?.classList.remove("hidden");
}

function closeRecipeHistoryModal() {
  STATE.historyModalRecipeId = null;
  document.getElementById("recipeHistoryModal")?.classList.add("hidden");
}

function renderRecipeHistoryModalTable(rec) {
  const wrap = document.getElementById("recHistTableContainer");
  if (!wrap || !rec) return;

  const logs = (STATE.audit_logs || []).filter(lg =>
    Number(lg.recipe_id) === Number(rec.id) ||
    (lg.recipe_id == null && String(lg.recipe_name || "") === String(rec.name || ""))
  );

  if (!logs.length) {
    wrap.innerHTML = `<div class="muted" style="padding:12px 0;">기록된 수정/변경 이력이 없습니다.</div>`;
    return;
  }

  const rowsHtml = logs.map(lg => `
    <tr>
      <td style="white-space:nowrap;">${escapeHtml(lg.created_at || "-")}</td>
      <td style="white-space:nowrap;"><b>${escapeHtml(lg.actor || "유철형")}</b></td>
      <td style="white-space:nowrap;"><span class="badge">${escapeHtml(lg.action || "-")}</span></td>
      <td>${escapeHtml(lg.detail || "-")}</td>
    </tr>
  `).join("");

  wrap.innerHTML = `
    <div class="param-table-wrap" style="max-height:360px;overflow-y:auto;">
      <table class="param-view-table">
        <thead>
          <tr>
            <th style="width:165px;">일시</th>
            <th style="width:95px;">작업자</th>
            <th style="width:82px;">구분</th>
            <th>내용</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
}

async function submitRecipeHistoryEntry() {
  const rid = STATE.historyModalRecipeId;
  if (!rid) return;
  const created_at = (document.getElementById("recHistNewTime")?.value || "").trim() || getNowKstDateTimeStr279();
  const actor = (document.getElementById("recHistNewActor")?.value || "").trim() || "유철형";
  const detail = (document.getElementById("recHistNewDetail")?.value || "").trim();
  if (!detail) {
    alert("이력 내용을 입력해 주세요.");
    return;
  }
  const res = await fetch(`/api/recipes/${rid}/history`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ detail, actor, created_at }),
  });
  if (!res.ok) {
    let msg = "이력 저장 실패";
    try {
      const err = await res.json();
      if (err.detail) msg = err.detail;
    } catch (_) {}
    alert(msg);
    return;
  }
  await loadBootstrap();
  const updatedRec = (STATE.recipes || []).find(r => Number(r.id) === Number(rid));
  if (updatedRec) {
    document.getElementById("recHistNewTime").value = getNowKstDateTimeStr279();
    document.getElementById("recHistNewDetail").value = "";
    renderRecipeHistoryModalTable(updatedRec);
  }
}


// --- [v2.7.11-Local] 셋업날짜 모름 체크박스 토글 ---
function toggleSetupDateUnknown(mode) {
  const isEdit = mode === "edit";
  const chk = document.getElementById(isEdit ? "edRecSetupUnknown" : "newRecSetupUnknown");
  const dateEl = document.getElementById(isEdit ? "edRecSetupDate" : "newRecSetupDate");
  if (!chk || !dateEl) return;
  if (chk.checked) {
    dateEl.disabled = true;
    dateEl.value = "";
  } else {
    dateEl.disabled = false;
    if (!dateEl.value) dateEl.value = STATE.today || "";
  }
}
