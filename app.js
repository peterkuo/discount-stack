'use strict';

const el = id => document.getElementById(id);
const langStorageKey = 'discount-stack.language';
const stateStorageKey = 'discount-stack.state';
const savedStorageKey = 'discount-stack.saved';
const language = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
let toastTimer = 0;
let undoTimer = 0;
let undoPayload = null;
let activePreset = 'dept';
let count = 0; // Guard hook for site.js canApplyUpdate()

function showToast(message, durationMs = 1800) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toast.textContent = String(message ?? '');
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }, durationMs);
}

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(langStorageKey)); } catch {}

function currentLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}
function tDict() {
  return messages[currentLang()] || messages.en;
}
function safeParse(str, fallback = null) {
  try { return JSON.parse(str); } catch { return fallback; }
}
function fmt(template, vars) {
  return String(template || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}
function escapeDisplayMoney(n) {
  return DiscountEngine.formatMoney(n, state.currency, state.rounding);
}

// Version display keeps version.js strictly 'v001' while showing Beta status in header.
el('version').textContent = RELEASE + ' · Beta';
language.add(new Option('', 'auto'));
for (const [code, text] of Object.entries(messages)) language.add(new Option(text.name, code));

function loadSavedList() {
  try {
    const raw = JSON.parse(localStorage.getItem(savedStorageKey) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw
      .filter(item => item && typeof item === 'object' && item.state)
      .slice(0, 20)
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id.slice(0, 40) : DiscountEngine.makeId('s' + idx),
        name: typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 60) : '#' + (idx + 1),
        state: DiscountEngine.sanitizeState(item.state, currentLang()),
        createdAt: typeof item.createdAt === 'string' ? item.createdAt : ''
      }));
  } catch {
    return [];
  }
}

function loadInitialState() {
  const hash = location.hash || '';
  if (hash.startsWith('#s=')) {
    const decoded = DiscountEngine.decodeShareState(hash.slice(3), currentLang());
    if (decoded) {
      activePreset = '';
      return decoded;
    }
  }
  try {
    const raw = localStorage.getItem(stateStorageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        activePreset = '';
        return DiscountEngine.sanitizeState(parsed, currentLang());
      }
    }
  } catch {}
  return DiscountEngine.presetState('dept', currentLang());
}

let state = loadInitialState();
let savedList = loadSavedList();
let lastResult = DiscountEngine.computeStack(state);

function persistState() {
  try { localStorage.setItem(stateStorageKey, JSON.stringify(state)); } catch {}
}
function persistSaved() {
  try { localStorage.setItem(savedStorageKey, JSON.stringify(savedList)); } catch {}
}

function formatEffectiveLabel(res, t) {
  const lang = currentLang();
  if (res.originalTotal <= 0 || res.effectiveSavedRatio <= 0.0005) return t.noDiscount;
  const pct = (res.effectiveSavedRatio * 100).toFixed(1).replace(/\.0$/, '');
  if (lang === 'zh-TW' || lang === 'zh-CN') {
    const zheRaw = (1 - res.effectiveSavedRatio) * 10;
    const zhe = zheRaw <= 0.01 ? '0' : (Math.abs(zheRaw - Math.round(zheRaw)) < 0.04 ? String(Math.round(zheRaw)) : zheRaw.toFixed(1));
    return fmt(t.offFmtZhe || t.offFmt, { zhe, pct });
  }
  return fmt(t.offFmt, { pct });
}

function formatPercentZhe(pctOff) {
  const rem = Math.max(0, 100 - pctOff);
  if (rem <= 0) return '0 折';
  const zhe10 = rem / 10;
  return (Math.abs(zhe10 - Math.round(zhe10)) < 0.01 ? String(Math.round(zhe10)) : zhe10.toFixed(1).replace(/\.0$/, '')) + ' 折';
}

function showUndo(message, restoreFn) {
  clearTimeout(undoTimer);
  undoPayload = restoreFn;
  el('undoText').textContent = message;
  el('undoBar').hidden = false;
  undoTimer = setTimeout(() => {
    el('undoBar').hidden = true;
    undoPayload = null;
  }, 6000);
}

el('undoAction').onclick = () => {
  if (!undoPayload) return;
  const fn = undoPayload;
  undoPayload = null;
  clearTimeout(undoTimer);
  el('undoBar').hidden = true;
  fn();
};

function makeEl(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function layerTypeName(type, t) {
  if (type === 'percent') return t.typePercent;
  if (type === 'threshold') return t.typeThreshold;
  if (type === 'fixed') return t.typeFixed;
  return t.typeGift;
}

function stepLabelText(step, layer, t) {
  if (layer.label && layer.label.trim()) return layer.label.trim();
  if (step.type === 'percent') return fmt(t.offFmtZhe || t.offFmt, { pct: layer.value, zhe: formatPercentZhe(layer.value).replace(' 折', '') }).replace('（）', '');
  if (step.type === 'threshold') {
    const base = `${t.spendLabel} ${escapeDisplayMoney(layer.threshold)} ${t.saveLabel} ${escapeDisplayMoney(layer.value)}`;
    return layer.repeat ? `${base} (${t.repeatLabel})` : base;
  }
  if (step.type === 'fixed') return `${t.typeFixed} ${escapeDisplayMoney(layer.value)}`;
  return `${t.typeGift} (${escapeDisplayMoney(layer.threshold)})`;
}

function renderImpactTag(node, step, t) {
  if (!step) return;
  node.className = 'impact-tag';
  if (step.status === 'disabled') {
    node.classList.add('impact-off');
    node.textContent = t.skippedLabel;
  } else if (step.status === 'unmet') {
    node.classList.add('impact-warn');
    node.textContent = fmt(t.needMoreFmt, { amt: escapeDisplayMoney(step.needed) });
  } else if (step.type === 'gift') {
    node.classList.add('impact-gift');
    node.textContent = t.unlockedLabel;
  } else {
    node.classList.add('impact-save');
    let text = '−' + escapeDisplayMoney(Math.abs(step.delta));
    if (step.times > 1) text += ' ' + fmt(t.timesFmt, { n: step.times });
    if (step.capped) text += ' · ' + t.cappedTag;
    node.textContent = text;
  }
}

function renderResult() {
  const t = tDict();
  const res = DiscountEngine.computeStack(state);
  lastResult = res;

  el('finalPay').textContent = escapeDisplayMoney(res.finalPay);
  el('effectiveBadge').textContent = formatEffectiveLabel(res, t);
  el('youSave').textContent = res.cashSaved > 0 ? '−' + escapeDisplayMoney(res.cashSaved) : escapeDisplayMoney(0);
  el('originalTotal').textContent = escapeDisplayMoney(res.originalTotal);
  el('taxAmount').textContent = escapeDisplayMoney(res.finalTax);

  const totalBar = Math.max(res.originalTotal, 0.0001);
  const payNetPct = Math.max(0, Math.min(100, (res.finalPreTax / totalBar) * 100));
  const savePct = Math.max(0, Math.min(100 - payNetPct, (res.cashSaved / totalBar) * 100));
  const taxPct = Math.max(0, Math.min(100 - payNetPct - savePct, (res.finalTax / totalBar) * 100));
  el('barPay').style.width = res.originalTotal > 0 ? payNetPct + '%' : '0%';
  el('barSave').style.width = res.originalTotal > 0 ? savePct + '%' : '0%';
  el('barTax').style.width = res.originalTotal > 0 ? taxPct + '%' : '0%';
  el('legendTaxWrap').hidden = res.taxMode === 'none';

  const giftNote = el('giftIncludedNote');
  if (res.giftValueIncluded > 0) {
    giftNote.hidden = false;
    giftNote.textContent = fmt(t.giftIncludedFmt, { val: escapeDisplayMoney(res.giftValueIncluded) });
  } else {
    giftNote.hidden = true;
  }

  const banner = el('bestOrderBanner');
  if (res.bestOrder) {
    banner.hidden = false;
    el('bestOrderText').textContent = fmt(t.betterOrderFmt, { gain: escapeDisplayMoney(res.bestOrder.savingsGain) });
  } else {
    banner.hidden = true;
  }

  // Update breakdown ledger
  const list = el('breakdownList');
  list.replaceChildren();
  const addRow = (left, right, cls = '') => {
    const li = makeEl('li', 'ledger-row' + (cls ? ' ' + cls : ''));
    li.append(makeEl('span', '', left), makeEl('span', '', right));
    list.append(li);
  };
  addRow(res.taxMode === 'excluded' ? t.stepPreTax : t.stepStart, escapeDisplayMoney(res.basePrice));
  for (let i = 0; i < state.layers.length; i++) {
    const layer = state.layers[i];
    const step = res.steps[i];
    const title = `${i + 1}. ${stepLabelText(step, layer, t)}`;
    if (step.status === 'disabled') addRow(title, t.skippedLabel, 'is-muted');
    else if (step.status === 'unmet') addRow(title, fmt(t.needMoreFmt, { amt: escapeDisplayMoney(step.needed) }), 'is-muted');
    else if (step.type === 'gift') addRow(title, t.unlockedLabel + (step.giftValue > 0 ? ` (${escapeDisplayMoney(step.giftValue)})` : ''), '');
    else addRow(title, '−' + escapeDisplayMoney(Math.abs(step.delta)), 'is-save');
  }
  if (res.taxMode === 'excluded') {
    addRow(fmt(t.stepTaxAdd, { rate: res.taxRatePercent }), '+' + escapeDisplayMoney(res.finalTax));
  } else if (res.taxMode === 'included' && res.taxRatePercent > 0) {
    addRow(fmt(t.stepTaxIncl, { rate: res.taxRatePercent }), escapeDisplayMoney(res.finalTax), 'is-muted');
  }
  addRow(t.stepFinal, escapeDisplayMoney(res.finalPay), 'is-final');

  // Update each layer card's status pill & zhe hint without destroying focused inputs
  const layerCards = el('layersList').children;
  for (let i = 0; i < state.layers.length && i < layerCards.length; i++) {
    const card = layerCards[i];
    const step = res.steps[i];
    card.classList.toggle('is-disabled', step.status === 'disabled');
    card.classList.toggle('is-unmet', step.status === 'unmet');
    const impact = card.querySelector('.impact-tag');
    if (impact) renderImpactTag(impact, step, t);
    const zheEl = card.querySelector('.zhe-hint');
    if (zheEl && state.layers[i].type === 'percent') {
      zheEl.textContent = '= ' + formatPercentZhe(state.layers[i].value);
    }
  }

  // Update threshold radar
  renderRadar(res, t);
  // Update saved list highlights in case currency/rounding changed
  renderSaved();
}

function renderRadar(res, t) {
  const container = el('radarList');
  container.replaceChildren();
  if (!res.opportunities.length) {
    container.append(makeEl('div', 'radar-ok', t.radarAllReached));
    return;
  }
  for (const op of res.opportunities.slice(0, 5)) {
    const item = makeEl('div', 'radar-item');
    const head = makeEl('div', 'radar-head');
    const titlePrefix = op.isRepeatNext ? `${t.radarNextTier} · ` : '';
    const titleText = op.label ? `${titlePrefix}${op.label}` : `${titlePrefix}${layerTypeName(op.type, t)}`;
    const targetAmt = op.threshold;
    const progressPct = targetAmt > 0 ? Math.max(4, Math.min(100, ((targetAmt - op.needed) / targetAmt) * 100)) : 0;

    head.append(makeEl('span', '', titleText));
    head.append(makeEl('span', 'radar-meta', fmt(t.radarAddFmt, { amt: undefined, need: escapeDisplayMoney(op.needed) })));
    item.append(head);

    const bar = makeEl('div', 'radar-bar');
    const fill = makeEl('div', 'radar-fill' + (op.isGift ? ' gift' : ''));
    fill.style.width = progressPct + '%';
    bar.append(fill);
    item.append(bar);

    const desc = op.isGift
      ? fmt(t.radarUnlockGiftFmt, { save: escapeDisplayMoney(op.potentialSave) })
      : fmt(t.radarUnlockSaveFmt, { save: escapeDisplayMoney(op.potentialSave) });
    const metaRow = makeEl('div', 'radar-meta');
    if (!op.isGift && op.potentialSave > 0) {
      const net = op.needed - op.potentialSave;
      metaRow.textContent = net <= 0
        ? `${desc} · ${t.radarFreeOrBetter}`
        : `${desc} · ${fmt(t.radarNetCostFmt, { net: escapeDisplayMoney(net) })}`;
    } else {
      metaRow.textContent = desc;
    }
    item.append(metaRow);
    container.append(item);
  }
}

function renderLayers() {
  const t = tDict();
  const lang = currentLang();
  const isChinese = lang === 'zh-TW' || lang === 'zh-CN';
  const container = el('layersList');
  container.replaceChildren();
  el('emptyLayers').hidden = state.layers.length > 0;

  state.layers.forEach((layer, idx) => {
    const card = makeEl('div', 'layer-card');
    card.dataset.type = layer.type;

    const top = makeEl('div', 'layer-top');
    const left = makeEl('div', 'layer-left');

    const numBadge = makeEl('span', 'step-num', String(idx + 1));
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.className = 'toggle-check';
    chk.checked = layer.enabled;
    chk.setAttribute('aria-label', t.toggleLayer);
    chk.onchange = () => {
      layer.enabled = chk.checked;
      activePreset = '';
      syncPresetButtons();
      persistState();
      renderResult();
    };

    const badge = makeEl('span', 'type-badge', layerTypeName(layer.type, t));

    const labelInput = document.createElement('input');
    labelInput.type = 'text';
    labelInput.className = 'layer-label-input';
    labelInput.maxLength = 60;
    labelInput.value = layer.label;
    labelInput.placeholder = layer.type === 'gift' ? t.giftNamePlaceholder : t.layerLabelPlaceholder;
    labelInput.setAttribute('aria-label', layer.type === 'gift' ? t.giftNamePlaceholder : t.layerLabelPlaceholder);
    labelInput.oninput = () => {
      layer.label = labelInput.value;
      persistState();
      renderResult();
    };

    left.append(numBadge, chk, badge, labelInput);

    const controls = makeEl('div', 'layer-controls');
    const impact = makeEl('span', 'impact-tag');

    const upBtn = makeEl('button', 'mini-icon-btn', '↑');
    upBtn.type = 'button';
    upBtn.disabled = idx === 0;
    upBtn.setAttribute('aria-label', t.moveUp);
    upBtn.onclick = () => moveLayer(idx, idx - 1);

    const downBtn = makeEl('button', 'mini-icon-btn', '↓');
    downBtn.type = 'button';
    downBtn.disabled = idx === state.layers.length - 1;
    downBtn.setAttribute('aria-label', t.moveDown);
    downBtn.onclick = () => moveLayer(idx, idx + 1);

    const delBtn = makeEl('button', 'mini-icon-btn del', '×');
    delBtn.type = 'button';
    delBtn.setAttribute('aria-label', t.removeLayer);
    delBtn.onclick = () => {
      const removed = layer;
      const prevIdx = idx;
      state.layers.splice(idx, 1);
      activePreset = '';
      syncPresetButtons();
      persistState();
      renderLayers();
      renderResult();
      showUndo(t.removedLayerMsg, () => {
        state.layers.splice(prevIdx, 0, removed);
        persistState();
        renderLayers();
        renderResult();
      });
    };

    controls.append(impact, upBtn, downBtn, delBtn);
    top.append(left, controls);

    const fields = makeEl('div', 'layer-fields');
    const makeNumField = (labelText, value, opts, onVal) => {
      const wrap = makeEl('label', 'inline-field');
      wrap.append(makeEl('span', '', labelText));
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.inputMode = 'decimal';
      inp.min = '0';
      if (opts.max !== undefined) inp.max = String(opts.max);
      inp.step = opts.step || 'any';
      inp.value = value === 0 && opts.blankZero ? '' : String(value);
      inp.placeholder = opts.placeholder || '0';
      inp.dir = 'ltr';
      inp.oninput = () => {
        const parsed = Number(inp.value);
        onVal(Number.isFinite(parsed) && parsed >= 0 ? Math.min(parsed, opts.max ?? 1e9) : 0);
        activePreset = '';
        syncPresetButtons();
        persistState();
        renderResult();
      };
      wrap.append(inp);
      if (opts.suffix) wrap.append(makeEl('span', '', opts.suffix));
      return { wrap, inp };
    };

    if (layer.type === 'percent') {
      const pctField = makeNumField(t.pctLabel, layer.value, { max: 100, suffix: '%' }, v => { layer.value = v; });
      fields.append(pctField.wrap);
      if (isChinese) {
        fields.append(makeEl('span', 'zhe-hint', '= ' + formatPercentZhe(layer.value)));
      }
      fields.append(makeNumField(t.minSpendLabel, layer.threshold, { blankZero: true }, v => { layer.threshold = v; }).wrap);
      fields.append(makeNumField(t.capLabel, layer.cap, { blankZero: true }, v => { layer.cap = v; }).wrap);

      const quickWrap = makeEl('div', 'quick-pct');
      const presets = isChinese
        ? [[5, '95折'], [10, '9折'], [15, '85折'], [20, '8折'], [25, '75折']]
        : [[5, '5%'], [10, '10%'], [15, '15%'], [20, '20%'], [25, '25%']];
      for (const [val, lbl] of presets) {
        const qb = makeEl('button', 'tiny-chip', lbl);
        qb.type = 'button';
        qb.onclick = () => {
          layer.value = val;
          pctField.inp.value = String(val);
          activePreset = '';
          syncPresetButtons();
          persistState();
          renderResult();
        };
        quickWrap.append(qb);
      }
      fields.append(quickWrap);
    } else if (layer.type === 'threshold') {
      fields.append(makeNumField(t.spendLabel, layer.threshold, {}, v => { layer.threshold = v; }).wrap);
      fields.append(makeNumField(t.saveLabel, layer.value, {}, v => { layer.value = v; }).wrap);
      fields.append(makeNumField(t.capLabel, layer.cap, { blankZero: true }, v => { layer.cap = v; }).wrap);
      const repWrap = makeEl('label', 'inline-field');
      const repChk = document.createElement('input');
      repChk.type = 'checkbox';
      repChk.checked = layer.repeat;
      repChk.onchange = () => {
        layer.repeat = repChk.checked;
        activePreset = '';
        syncPresetButtons();
        persistState();
        renderResult();
      };
      repWrap.append(repChk, makeEl('span', '', t.repeatLabel));
      fields.append(repWrap);
    } else if (layer.type === 'fixed') {
      fields.append(makeNumField(t.fixedValLabel, layer.value, {}, v => { layer.value = v; }).wrap);
      fields.append(makeNumField(t.minSpendLabel, layer.threshold, { blankZero: true }, v => { layer.threshold = v; }).wrap);
    } else if (layer.type === 'gift') {
      fields.append(makeNumField(t.spendLabel, layer.threshold, {}, v => { layer.threshold = v; }).wrap);
      fields.append(makeNumField(t.giftValLabel, layer.value, { blankZero: true }, v => { layer.value = v; }).wrap);
      const incWrap = makeEl('label', 'inline-field');
      const incChk = document.createElement('input');
      incChk.type = 'checkbox';
      incChk.checked = layer.includeValue;
      incChk.onchange = () => {
        layer.includeValue = incChk.checked;
        persistState();
        renderResult();
      };
      incWrap.append(incChk, makeEl('span', '', t.includeGiftLabel));
      fields.append(incWrap);
    }

    card.append(top, fields);
    container.append(card);
  });
}

function moveLayer(from, to) {
  if (to < 0 || to >= state.layers.length || from === to) return;
  const [item] = state.layers.splice(from, 1);
  state.layers.splice(to, 0, item);
  activePreset = '';
  syncPresetButtons();
  persistState();
  renderLayers();
  renderResult();
}

function addLayer(type) {
  const defaults = {
    percent: { value: 10, threshold: 0, cap: 0, repeat: false },
    threshold: { value: 100, threshold: 1000, cap: 0, repeat: true },
    fixed: { value: 100, threshold: 0, cap: 0, repeat: false },
    gift: { value: 200, threshold: 1500, cap: 0, repeat: false }
  }[type];
  state.layers.push({
    id: DiscountEngine.makeId(),
    type,
    enabled: true,
    label: '',
    includeValue: false,
    ...defaults
  });
  activePreset = '';
  syncPresetButtons();
  persistState();
  renderLayers();
  renderResult();
  el('layersList').lastElementChild?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function renderSaved() {
  const t = tDict();
  const container = el('savedList');
  container.replaceChildren();
  el('emptySaved').hidden = savedList.length > 0;
  el('clearSaved').hidden = savedList.length === 0;
  if (!savedList.length) return;

  const computed = savedList.map(item => ({
    item,
    res: DiscountEngine.computeStack(item.state)
  }));
  const minPay = Math.min(...computed.map(c => c.res.finalPay));

  for (const { item, res } of computed) {
    const isBest = computed.length > 1 && Math.abs(res.finalPay - minPay) < 0.005;
    const row = makeEl('div', 'saved-item' + (isBest ? ' is-best' : ''));
    const info = makeEl('div', 'saved-info');
    const title = makeEl('div', 'saved-title', item.name);
    if (isBest) title.append(makeEl('span', 'best-badge', t.bestBadge));
    const sub = makeEl('div', 'saved-sub', `${formatEffectiveLabel(res, t)} · ${t.youSave} ${DiscountEngine.formatMoney(res.cashSaved, item.state.currency, item.state.rounding)}`);
    info.append(title, sub);

    const right = makeEl('div', 'layer-controls');
    right.append(makeEl('span', 'saved-price', DiscountEngine.formatMoney(res.finalPay, item.state.currency, item.state.rounding)));

    const loadBtn = makeEl('button', 'pill-btn', t.loadBtn);
    loadBtn.type = 'button';
    loadBtn.onclick = () => {
      const prev = JSON.stringify(state);
      state = DiscountEngine.sanitizeState(safeParse(JSON.stringify(item.state), state), currentLang());
      activePreset = '';
      syncInputsFromState();
      persistState();
      renderLayers();
      renderResult();
      showUndo(item.name, () => {
        const parsed = safeParse(prev);
        if (parsed) state = DiscountEngine.sanitizeState(parsed, currentLang());
        syncInputsFromState();
        persistState();
        renderLayers();
        renderResult();
      });
    };

    const rmBtn = makeEl('button', 'mini-icon-btn del', '×');
    rmBtn.type = 'button';
    rmBtn.setAttribute('aria-label', t.deleteBtn);
    rmBtn.onclick = () => {
      const prev = [...savedList];
      savedList = savedList.filter(s => s.id !== item.id);
      persistSaved();
      renderSaved();
      showUndo(t.deleteBtn, () => {
        savedList = prev;
        persistSaved();
        renderSaved();
      });
    };

    right.append(loadBtn, rmBtn);
    row.append(info, right);
    container.append(row);
  }
}

function syncPresetButtons() {
  el('presetDept').setAttribute('aria-pressed', String(activePreset === 'dept'));
  el('presetMega').setAttribute('aria-pressed', String(activePreset === 'mega'));
  el('presetTaxFree').setAttribute('aria-pressed', String(activePreset === 'taxfree'));
}

function syncInputsFromState() {
  el('subtotalInput').value = state.subtotal > 0 ? String(state.subtotal) : '';
  el('currencyPrefix').textContent = state.currency;
  el('taxRateInput').value = String(state.taxRate);
  el('taxRateWrap').hidden = state.taxMode === 'none';
  el('taxIncludedBtn').setAttribute('aria-checked', String(state.taxMode === 'included'));
  el('taxExcludedBtn').setAttribute('aria-checked', String(state.taxMode === 'excluded'));
  el('taxNoneBtn').setAttribute('aria-checked', String(state.taxMode === 'none'));
  el('thresholdBasis').value = state.thresholdBasis;
  el('currencySelect').value = state.currency;
  el('roundingSelect').value = state.rounding;
  syncPresetButtons();
}

function translate() {
  const code = currentLang();
  const t = messages[code] || messages.en;
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  language.options[0].textContent = t.auto;
  language.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) el(id).setAttribute('aria-label', t[id]);
  for (const node of document.querySelectorAll('[data-text]')) {
    const val = t[node.dataset.text];
    if (val !== undefined) node.textContent = val;
  }
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'discount-stack', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  renderLayers();
  renderResult();
}

// Copy helper that works on http/https and file://
async function copyText(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

function buildSummaryText() {
  const t = tDict();
  const res = lastResult;
  const lines = [
    `${t.appTitle} — ${t.finalPay}: ${escapeDisplayMoney(res.finalPay)} (${formatEffectiveLabel(res, t)})`,
    `${t.originalTotal}: ${escapeDisplayMoney(res.originalTotal)} | ${t.youSave}: ${escapeDisplayMoney(res.cashSaved)}`
  ];
  if (res.taxMode === 'excluded') lines.push(`${fmt(t.stepTaxAdd, { rate: res.taxRatePercent })}: +${escapeDisplayMoney(res.finalTax)}`);
  else if (res.taxMode === 'included' && res.taxRatePercent > 0) lines.push(`${fmt(t.stepTaxIncl, { rate: res.taxRatePercent })}: ${escapeDisplayMoney(res.finalTax)}`);
  for (let i = 0; i < state.layers.length; i++) {
    const step = res.steps[i];
    if (step.status !== 'applied') continue;
    const label = stepLabelText(step, state.layers[i], t);
    lines.push(step.type === 'gift' ? `• ${label}: ${t.unlockedLabel}` : `• ${label}: −${escapeDisplayMoney(Math.abs(step.delta))}`);
  }
  return lines.join('\n');
}

// Wire controls
language.onchange = () => {
  choice = matchLanguage(language.value);
  try {
    if (choice) localStorage.setItem(langStorageKey, choice);
    else localStorage.removeItem(langStorageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
};
window.addEventListener('languagechange', () => { if (!choice) translate(); });

el('help').onclick = () => dialog.showModal();

el('subtotalInput').oninput = () => {
  const v = Number(el('subtotalInput').value);
  state.subtotal = Number.isFinite(v) && v >= 0 ? Math.min(v, 1e10) : 0;
  activePreset = '';
  syncPresetButtons();
  persistState();
  renderResult();
};

for (const [id, add] of [['quickPlus100', 100], ['quickPlus500', 500], ['quickPlus1000', 1000]]) {
  el(id).onclick = () => {
    state.subtotal = Math.min(1e10, Math.round((state.subtotal + add) * 100) / 100);
    el('subtotalInput').value = String(state.subtotal);
    activePreset = '';
    syncPresetButtons();
    persistState();
    renderResult();
  };
}

for (const [id, mode] of [['taxIncludedBtn', 'included'], ['taxExcludedBtn', 'excluded'], ['taxNoneBtn', 'none']]) {
  el(id).onclick = () => {
    state.taxMode = mode;
    syncInputsFromState();
    persistState();
    renderResult();
  };
}

el('taxRateInput').oninput = () => {
  const v = Number(el('taxRateInput').value);
  state.taxRate = Number.isFinite(v) && v >= 0 ? Math.min(v, 100) : 0;
  persistState();
  renderResult();
};

el('thresholdBasis').onchange = () => {
  state.thresholdBasis = el('thresholdBasis').value === 'original' ? 'original' : 'current';
  activePreset = '';
  syncPresetButtons();
  persistState();
  renderResult();
};

el('currencySelect').onchange = () => {
  if (DiscountEngine.VALID_CURRENCIES.includes(el('currencySelect').value)) {
    state.currency = el('currencySelect').value;
    el('currencyPrefix').textContent = state.currency;
    persistState();
    renderLayers();
    renderResult();
  }
};

el('roundingSelect').onchange = () => {
  if (DiscountEngine.VALID_ROUNDING.includes(el('roundingSelect').value)) {
    state.rounding = el('roundingSelect').value;
    persistState();
    renderResult();
  }
};

el('addPercent').onclick = () => addLayer('percent');
el('addThreshold').onclick = () => addLayer('threshold');
el('addFixed').onclick = () => addLayer('fixed');
el('addGift').onclick = () => addLayer('gift');

for (const [id, preset] of [['presetDept', 'dept'], ['presetMega', 'mega'], ['presetTaxFree', 'taxfree']]) {
  el(id).onclick = () => {
    const prev = JSON.stringify(state);
    const prevPreset = activePreset;
    state = DiscountEngine.presetState(preset, currentLang());
    activePreset = preset;
    syncInputsFromState();
    persistState();
    renderLayers();
    renderResult();
    showUndo(tDict().presetLoadedMsg, () => {
      const parsed = safeParse(prev);
      if (parsed) state = DiscountEngine.sanitizeState(parsed, currentLang());
      activePreset = prevPreset;
      syncInputsFromState();
      persistState();
      renderLayers();
      renderResult();
    });
  };
}

el('applyBestOrder').onclick = () => {
  if (!lastResult.bestOrder) return;
  const prevOrder = state.layers.map(l => l.id);
  const byId = new Map(state.layers.map(l => [l.id, l]));
  const next = lastResult.bestOrder.orderIds.map(id => byId.get(id)).filter(Boolean);
  if (next.length !== state.layers.length) return;
  state.layers = next;
  persistState();
  renderLayers();
  renderResult();
  showToast(tDict().orderAppliedMsg);
  showUndo(tDict().orderAppliedMsg, () => {
    const map = new Map(state.layers.map(l => [l.id, l]));
    state.layers = prevOrder.map(id => map.get(id)).filter(Boolean);
    persistState();
    renderLayers();
    renderResult();
  });
};

el('copySummary').onclick = async () => {
  const ok = await copyText(buildSummaryText());
  showToast(ok ? tDict().copiedSummary : tDict().copyFailed);
};

el('shareLink').onclick = async () => {
  const encoded = DiscountEngine.encodeShareState(state);
  const base = location.href.split('#')[0];
  const url = `${base}#s=${encoded}`;
  const ok = await copyText(url);
  showToast(ok ? tDict().linkCopied : tDict().copyFailed);
};

el('saveScenario').onclick = () => {
  const t = tDict();
  const nextNum = savedList.length + 1;
  const snapName = fmt(t.snapshotDefaultFmt, { n: nextNum });
  savedList.unshift({
    id: DiscountEngine.makeId('cmp'),
    name: snapName,
    state: JSON.parse(JSON.stringify(state)),
    createdAt: new Date().toISOString()
  });
  if (savedList.length > 20) savedList.length = 20;
  persistSaved();
  renderSaved();
  showToast(t.savedMsg);
};

el('clearSaved').onclick = () => {
  const prev = [...savedList];
  savedList = [];
  persistSaved();
  renderSaved();
  showUndo(tDict().clearedSavedMsg, () => {
    savedList = prev;
    persistSaved();
    renderSaved();
  });
};

el('resetAll').onclick = () => {
  const prev = JSON.stringify(state);
  const prevPreset = activePreset;
  const d = DiscountEngine.localeDefaults(currentLang());
  state = {
    subtotal: 0,
    taxMode: d.taxMode,
    taxRate: d.taxRate,
    thresholdBasis: 'current',
    currency: state.currency,
    rounding: state.rounding,
    layers: []
  };
  activePreset = '';
  syncInputsFromState();
  persistState();
  renderLayers();
  renderResult();
  showUndo(tDict().clearedMsg, () => {
    const parsed = safeParse(prev);
    if (parsed) state = DiscountEngine.sanitizeState(parsed, currentLang());
    activePreset = prevPreset;
    syncInputsFromState();
    persistState();
    renderLayers();
    renderResult();
  });
};

el('exportJson').onclick = () => {
  const payload = {
    app: 'discount-stack',
    version: RELEASE,
    exportedAt: new Date().toISOString(),
    state,
    savedList
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = `discount-stack-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(tDict().exportedMsg);
};

el('importJsonBtn').onclick = () => el('importJsonFile').click();
el('importJsonFile').onchange = async () => {
  const file = el('importJsonFile').files?.[0];
  el('importJsonFile').value = '';
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || typeof data !== 'object' || !data.state) throw Error('Invalid');
    state = DiscountEngine.sanitizeState(data.state, currentLang());
    if (Array.isArray(data.savedList)) {
      savedList = data.savedList
        .filter(item => item && typeof item === 'object' && item.state)
        .slice(0, 20)
        .map((item, idx) => ({
          id: typeof item.id === 'string' && item.id ? item.id.slice(0, 40) : DiscountEngine.makeId('imp' + idx),
          name: typeof item.name === 'string' && item.name.trim() ? item.name.trim().slice(0, 60) : '#' + (idx + 1),
          state: DiscountEngine.sanitizeState(item.state, currentLang()),
          createdAt: typeof item.createdAt === 'string' ? item.createdAt : ''
        }));
      persistSaved();
    }
    activePreset = '';
    syncInputsFromState();
    persistState();
    renderLayers();
    renderResult();
    showToast(tDict().importedMsg);
  } catch {
    showToast(tDict().importFailedMsg);
  }
};

syncInputsFromState();
translate();
