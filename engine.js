'use strict';

// Pure stacked-discount calculation engine (zero DOM / network dependencies).
const DiscountEngine = (() => {
  const VALID_TYPES = ['percent', 'threshold', 'fixed', 'gift'];
  const VALID_TAX = ['included', 'excluded', 'none'];
  const VALID_BASIS = ['current', 'original'];
  const VALID_CURRENCIES = ['$', 'NT$', '¥', '€', '£', '₩', 'HK$', 'S$', '฿', '₫', '₹', 'Rp'];
  const VALID_ROUNDING = ['auto', '0', '2'];
  const EPS = 1e-7;

  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const num = (v, fallback = 0) => {
    const n = typeof v === 'number' ? v : Number(String(v ?? '').replaceAll(',', '').trim());
    return Number.isFinite(n) ? n : fallback;
  };
  const round6 = n => Math.round((Number.isFinite(n) ? n : 0) * 1e6) / 1e6;

  function makeId(prefix = 'l') {
    return prefix + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }

  function sanitizeLayer(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const type = VALID_TYPES.includes(raw.type) ? raw.type : 'percent';
    const layer = {
      id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 40) : makeId(),
      type,
      enabled: raw.enabled !== false,
      label: typeof raw.label === 'string' ? raw.label.slice(0, 60) : '',
      value: clamp(num(raw.value, type === 'percent' ? 10 : 100), 0, type === 'percent' ? 100 : 1e9),
      threshold: clamp(num(raw.threshold, type === 'percent' || type === 'fixed' ? 0 : 1000), 0, 1e9),
      cap: clamp(num(raw.cap, 0), 0, 1e9),
      repeat: Boolean(raw.repeat),
      includeValue: Boolean(raw.includeValue)
    };
    return layer;
  }

  function localeDefaults(lang) {
    if (lang === 'zh-TW') return { currency: 'NT$', rounding: '0', taxMode: 'included', taxRate: 5 };
    if (lang === 'ja') return { currency: '¥', rounding: '0', taxMode: 'included', taxRate: 10 };
    if (lang === 'ko') return { currency: '₩', rounding: '0', taxMode: 'included', taxRate: 10 };
    if (lang === 'zh-CN') return { currency: '¥', rounding: '2', taxMode: 'included', taxRate: 0 };
    if (['de', 'fr', 'it', 'es', 'pt'].includes(lang)) {
      return { currency: '€', rounding: '2', taxMode: 'included', taxRate: 20 };
    }
    return { currency: '$', rounding: '2', taxMode: 'excluded', taxRate: 8 };
  }

  function presetState(kind, lang = 'en') {
    const d = localeDefaults(lang);
    const isTW = lang === 'zh-TW' || lang === 'zh-CN';
    if (kind === 'mega') {
      return {
        subtotal: 2800,
        taxMode: d.taxMode,
        taxRate: d.taxRate,
        thresholdBasis: 'original',
        currency: d.currency,
        rounding: d.rounding,
        layers: [
          { id: makeId(), type: 'threshold', enabled: true, label: isTW ? '滿千折百' : '', threshold: 1000, value: 100, cap: 0, repeat: true, includeValue: false },
          { id: makeId(), type: 'percent', enabled: true, label: isTW ? '全館折扣' : '', value: 15, threshold: 0, cap: 0, repeat: false, includeValue: false },
          { id: makeId(), type: 'fixed', enabled: true, label: isTW ? '回饋券' : '', value: 150, threshold: 2000, cap: 0, repeat: false, includeValue: false },
          { id: makeId(), type: 'gift', enabled: true, label: isTW ? '贈品旅行組' : '', threshold: 3000, value: 300, cap: 0, repeat: false, includeValue: false }
        ]
      };
    }
    if (kind === 'taxfree') {
      return {
        subtotal: 12000,
        taxMode: 'included',
        taxRate: 10,
        thresholdBasis: 'original',
        currency: lang === 'en' ? '¥' : d.currency,
        rounding: '0',
        layers: [
          { id: makeId(), type: 'percent', enabled: true, label: isTW ? '免稅折抵' : 'Tax-free', value: 9.09, threshold: 5000, cap: 0, repeat: false, includeValue: false },
          { id: makeId(), type: 'percent', enabled: true, label: isTW ? '藥妝優惠券' : 'Store coupon', value: 5, threshold: 10000, cap: 0, repeat: false, includeValue: false }
        ]
      };
    }
    // Default: Department store stack (clearly shows order difference & top-up gap!)
    return {
      subtotal: 1280,
      taxMode: d.taxMode,
      taxRate: d.taxRate,
      thresholdBasis: 'current',
      currency: d.currency,
      rounding: d.rounding,
      layers: [
        { id: makeId(), type: 'threshold', enabled: true, label: isTW ? '滿千折百' : '', threshold: 1000, value: 100, cap: 0, repeat: true, includeValue: false },
        { id: makeId(), type: 'percent', enabled: true, label: isTW ? '會員折扣' : '', value: 15, threshold: 0, cap: 0, repeat: false, includeValue: false },
        { id: makeId(), type: 'gift', enabled: true, label: isTW ? '滿額贈禮' : '', threshold: 1500, value: 200, cap: 0, repeat: false, includeValue: false }
      ]
    };
  }

  function sanitizeState(raw, fallbackLang = 'en') {
    const base = presetState('dept', fallbackLang);
    if (!raw || typeof raw !== 'object') return base;
    const layers = Array.isArray(raw.layers)
      ? raw.layers.map(sanitizeLayer).filter(Boolean).slice(0, 20)
      : base.layers;
    return {
      subtotal: clamp(num(raw.subtotal, base.subtotal), 0, 1e10),
      taxMode: VALID_TAX.includes(raw.taxMode) ? raw.taxMode : base.taxMode,
      taxRate: clamp(num(raw.taxRate, base.taxRate), 0, 100),
      thresholdBasis: VALID_BASIS.includes(raw.thresholdBasis) ? raw.thresholdBasis : base.thresholdBasis,
      currency: VALID_CURRENCIES.includes(raw.currency) ? raw.currency : base.currency,
      rounding: VALID_ROUNDING.includes(raw.rounding) ? raw.rounding : base.rounding,
      layers
    };
  }

  function evaluateSequence(subtotal, layers, thresholdBasis) {
    const basePrice = Math.max(0, round6(num(subtotal, 0)));
    let running = basePrice;
    const steps = [];
    const opportunities = [];
    let giftValueIncluded = 0;
    let giftValueTotal = 0;
    let giftsUnlocked = 0;

    for (const raw of layers) {
      const layer = raw;
      const before = running;
      const basisVal = thresholdBasis === 'original' ? basePrice : running;

      if (!layer.enabled) {
        steps.push({ id: layer.id, type: layer.type, label: layer.label, status: 'disabled', before, delta: 0, after: running, needed: 0, times: 0, capped: false, giftValue: layer.value });
        continue;
      }

      if (layer.type === 'percent') {
        const minSpend = Math.max(0, num(layer.threshold, 0));
        if (minSpend > 0 && basisVal + EPS < minSpend) {
          const needed = round6(minSpend - basisVal);
          const pct = clamp(num(layer.value, 0), 0, 100) / 100;
          const projected = round6(Math.min(running + needed, layer.cap > 0 ? Math.min(layer.cap, (running + needed) * pct) : (running + needed) * pct));
          steps.push({ id: layer.id, type: 'percent', label: layer.label, status: 'unmet', before, delta: 0, after: running, needed, minSpend, potentialSave: projected, times: 0, capped: false });
          opportunities.push({ id: layer.id, type: 'percent', label: layer.label, needed, threshold: minSpend, potentialSave: projected, isGift: false, isRepeatNext: false });
          continue;
        }
        const pct = clamp(num(layer.value, 0), 0, 100) / 100;
        const rawSave = running * pct;
        const capped = layer.cap > 0 && rawSave > layer.cap + EPS;
        const saved = round6(Math.min(running, capped ? layer.cap : rawSave));
        running = round6(Math.max(0, running - saved));
        steps.push({ id: layer.id, type: 'percent', label: layer.label, status: 'applied', before, delta: -saved, after: running, needed: 0, times: 1, capped, value: layer.value });
      } else if (layer.type === 'threshold') {
        const th = Math.max(0, num(layer.threshold, 0));
        const off = Math.max(0, num(layer.value, 0));
        if (th <= 0) {
          steps.push({ id: layer.id, type: 'threshold', label: layer.label, status: 'unmet', before, delta: 0, after: running, needed: 0, times: 0, capped: false });
          continue;
        }
        if (basisVal + EPS < th) {
          const needed = round6(th - basisVal);
          const pot = round6(layer.cap > 0 ? Math.min(off, layer.cap) : off);
          steps.push({ id: layer.id, type: 'threshold', label: layer.label, status: 'unmet', before, delta: 0, after: running, needed, threshold: th, potentialSave: pot, times: 0, capped: false });
          opportunities.push({ id: layer.id, type: 'threshold', label: layer.label, needed, threshold: th, potentialSave: pot, isGift: false, isRepeatNext: false });
          continue;
        }
        const times = layer.repeat ? Math.floor((basisVal + EPS) / th) : 1;
        const rawSave = times * off;
        const capped = layer.cap > 0 && rawSave > layer.cap + EPS;
        const saved = round6(Math.min(running, capped ? layer.cap : rawSave));
        running = round6(Math.max(0, running - saved));
        steps.push({ id: layer.id, type: 'threshold', label: layer.label, status: 'applied', before, delta: -saved, after: running, needed: 0, times, capped, threshold: th, value: off });
        if (layer.repeat && !capped && off > 0) {
          const nextTarget = round6((times + 1) * th);
          const needed = round6(nextTarget - basisVal);
          const remainingCap = layer.cap > 0 ? Math.max(0, round6(layer.cap - rawSave)) : off;
          const nextSave = round6(Math.min(off, remainingCap));
          if (needed > EPS && nextSave > EPS) {
            opportunities.push({ id: layer.id, type: 'threshold', label: layer.label, needed, threshold: nextTarget, potentialSave: nextSave, isGift: false, isRepeatNext: true });
          }
        }
      } else if (layer.type === 'fixed') {
        const minSpend = Math.max(0, num(layer.threshold, 0));
        const off = Math.max(0, num(layer.value, 0));
        if (minSpend > 0 && basisVal + EPS < minSpend) {
          const needed = round6(minSpend - basisVal);
          steps.push({ id: layer.id, type: 'fixed', label: layer.label, status: 'unmet', before, delta: 0, after: running, needed, minSpend, potentialSave: off, times: 0, capped: false });
          opportunities.push({ id: layer.id, type: 'fixed', label: layer.label, needed, threshold: minSpend, potentialSave: off, isGift: false, isRepeatNext: false });
          continue;
        }
        const saved = round6(Math.min(running, off));
        running = round6(Math.max(0, running - saved));
        steps.push({ id: layer.id, type: 'fixed', label: layer.label, status: 'applied', before, delta: -saved, after: running, needed: 0, times: 1, capped: false, value: off });
      } else if (layer.type === 'gift') {
        const th = Math.max(0, num(layer.threshold, 0));
        const gv = Math.max(0, num(layer.value, 0));
        if (th > 0 && basisVal + EPS < th) {
          const needed = round6(th - basisVal);
          steps.push({ id: layer.id, type: 'gift', label: layer.label, status: 'unmet', before, delta: 0, after: running, needed, threshold: th, giftValue: gv, includeValue: layer.includeValue });
          opportunities.push({ id: layer.id, type: 'gift', label: layer.label, needed, threshold: th, potentialSave: gv, isGift: true, isRepeatNext: false });
          continue;
        }
        giftsUnlocked++;
        giftValueTotal = round6(giftValueTotal + gv);
        if (layer.includeValue) giftValueIncluded = round6(giftValueIncluded + gv);
        steps.push({ id: layer.id, type: 'gift', label: layer.label, status: 'applied', before, delta: 0, after: running, needed: 0, unlocked: true, giftValue: gv, includeValue: layer.includeValue });
      }
    }

    opportunities.sort((a, b) => a.needed - b.needed);
    return { basePrice, discountedBase: running, steps, opportunities, giftValueIncluded, giftValueTotal, giftsUnlocked };
  }

  function permute(items) {
    if (items.length <= 1) return [items];
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const rest = items.slice(0, i).concat(items.slice(i + 1));
      for (const p of permute(rest)) out.push([items[i], ...p]);
    }
    return out;
  }

  function findBestOrder(subtotal, layers, thresholdBasis) {
    const activeIndices = [];
    for (let i = 0; i < layers.length; i++) {
      if (layers[i].enabled && layers[i].type !== 'gift') activeIndices.push(i);
    }
    if (activeIndices.length < 2) return null;

    const currentEval = evaluateSequence(subtotal, layers, thresholdBasis);
    let bestBase = currentEval.discountedBase;
    let bestOrder = null;

    const activeLayers = activeIndices.map(i => layers[i]);
    const otherLayers = layers.filter((_, i) => !activeIndices.includes(i));
    const candidates = activeLayers.length <= 6
      ? permute(activeLayers)
      : [[...activeLayers].reverse()];

    for (const perm of candidates) {
      const candidate = perm.concat(otherLayers);
      const res = evaluateSequence(subtotal, candidate, thresholdBasis);
      if (res.discountedBase + EPS < bestBase) {
        bestBase = res.discountedBase;
        bestOrder = perm.concat(otherLayers).map(l => l.id);
      }
    }
    if (!bestOrder) return null;
    return {
      orderIds: bestOrder,
      baseDelta: round6(currentEval.discountedBase - bestBase),
      bestDiscountedBase: bestBase
    };
  }

  function computeStack(state) {
    const basePrice = Math.max(0, round6(num(state.subtotal, 0)));
    const taxMode = VALID_TAX.includes(state.taxMode) ? state.taxMode : 'none';
    const taxRate = clamp(num(state.taxRate, 0), 0, 100) / 100;
    const basis = VALID_BASIS.includes(state.thresholdBasis) ? state.thresholdBasis : 'current';
    const layers = Array.isArray(state.layers) ? state.layers : [];

    const seq = evaluateSequence(basePrice, layers, basis);
    let originalTotal = basePrice;
    let originalPreTax = basePrice;
    let originalTax = 0;
    let finalPay = seq.discountedBase;
    let finalPreTax = seq.discountedBase;
    let finalTax = 0;

    if (taxMode === 'included') {
      originalTotal = basePrice;
      originalPreTax = round6(basePrice / (1 + taxRate));
      originalTax = round6(basePrice - originalPreTax);
      finalPay = seq.discountedBase;
      finalPreTax = round6(seq.discountedBase / (1 + taxRate));
      finalTax = round6(seq.discountedBase - finalPreTax);
    } else if (taxMode === 'excluded') {
      originalPreTax = basePrice;
      originalTax = round6(basePrice * taxRate);
      originalTotal = round6(basePrice + originalTax);
      finalPreTax = seq.discountedBase;
      finalTax = round6(seq.discountedBase * taxRate);
      finalPay = round6(seq.discountedBase + finalTax);
    }

    const cashSaved = round6(Math.max(0, originalTotal - finalPay));
    const effectiveSaved = round6(Math.min(originalTotal, cashSaved + seq.giftValueIncluded));
    const cashSavedRatio = originalTotal > EPS ? clamp(cashSaved / originalTotal, 0, 1) : 0;
    const effectiveSavedRatio = originalTotal > EPS ? clamp(effectiveSaved / originalTotal, 0, 1) : 0;
    const payFraction = round6(1 - effectiveSavedRatio);

    const best = findBestOrder(basePrice, layers, basis);
    let bestOrder = null;
    if (best) {
      const multiplier = taxMode === 'excluded' ? 1 + taxRate : 1;
      const savingsGain = round6(best.baseDelta * multiplier);
      const minMeaningful = state.rounding === '0' ? 0.5 : 0.01;
      if (savingsGain >= minMeaningful) {
        bestOrder = { orderIds: best.orderIds, savingsGain };
      }
    }

    return {
      basePrice,
      taxMode,
      taxRatePercent: num(state.taxRate, 0),
      originalTotal,
      originalPreTax,
      originalTax,
      finalPay,
      finalPreTax,
      finalTax,
      cashSaved,
      giftValueIncluded: seq.giftValueIncluded,
      giftValueTotal: seq.giftValueTotal,
      giftsUnlocked: seq.giftsUnlocked,
      effectiveSaved,
      cashSavedRatio,
      effectiveSavedRatio,
      payFraction,
      steps: seq.steps,
      opportunities: seq.opportunities,
      bestOrder
    };
  }

  function formatMoney(amount, currency = '$', rounding = 'auto') {
    const val = Number.isFinite(amount) ? amount : 0;
    const neg = val < -EPS;
    const abs = Math.abs(val);
    let decimals = 2;
    if (rounding === '0') decimals = 0;
    else if (rounding === '2') decimals = 2;
    else decimals = Math.abs(abs - Math.round(abs)) < 0.005 ? 0 : 2;
    const factor = 10 ** decimals;
    const rounded = Math.round(abs * factor) / factor;
    const formatted = rounded.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    return (neg ? '−' : '') + currency + formatted;
  }

  function encodeShareState(state) {
    const compact = {
      s: state.subtotal,
      tm: state.taxMode,
      tr: state.taxRate,
      b: state.thresholdBasis,
      c: state.currency,
      r: state.rounding,
      l: state.layers.map(x => ({
        t: x.type, e: x.enabled ? 1 : 0, n: x.label,
        v: x.value, th: x.threshold, cp: x.cap,
        rp: x.repeat ? 1 : 0, iv: x.includeValue ? 1 : 0
      }))
    };
    const json = JSON.stringify(compact);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (const byte of bytes) bin += String.fromCharCode(byte);
    return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  }

  function decodeShareState(encoded, fallbackLang = 'en') {
    if (!encoded || encoded.length > 6000 || !/^[A-Za-z0-9_-]+$/.test(encoded)) return null;
    try {
      const b64 = encoded.replaceAll('-', '+').replaceAll('_', '/');
      const bin = atob(b64);
      const bytes = Uint8Array.from(bin, c => c.charCodeAt(0));
      const data = JSON.parse(new TextDecoder().decode(bytes));
      if (!data || typeof data !== 'object') return null;
      return sanitizeState({
        subtotal: data.s,
        taxMode: data.tm,
        taxRate: data.tr,
        thresholdBasis: data.b,
        currency: data.c,
        rounding: data.r,
        layers: Array.isArray(data.l) ? data.l.map(x => ({
          type: x?.t, enabled: x?.e !== 0, label: x?.n,
          value: x?.v, threshold: x?.th, cap: x?.cp,
          repeat: x?.rp === 1, includeValue: x?.iv === 1
        })) : undefined
      }, fallbackLang);
    } catch {
      return null;
    }
  }

  return {
    VALID_TYPES, VALID_TAX, VALID_BASIS, VALID_CURRENCIES, VALID_ROUNDING,
    makeId, localeDefaults, presetState, sanitizeLayer, sanitizeState,
    computeStack, formatMoney, encodeShareState, decodeShareState
  };
})();

if (typeof module !== 'undefined') module.exports = DiscountEngine;
