/* ============================================================
   NARUTO カードゲーム 体験ファンGAME — i18n engine
   - 4 languages: ja / en / zh-CN / zh-TW
   - Message descriptors {k, p} for language-neutral sync (online play)
   ============================================================ */
(function (global) {
  'use strict';

  const LANGS = ['ja', 'en', 'zh-CN', 'zh-TW'];
  const LS_KEY = 'nc_lang';
  const LABEL = { ja: '日本語', en: 'English', 'zh-CN': '简体中文', 'zh-TW': '繁體中文' };
  const SHORT = { ja: '日', en: 'EN', 'zh-CN': '简', 'zh-TW': '繁' };
  const COL = { ja: 'ja', en: 'en', 'zh-CN': 'cn', 'zh-TW': 'tw' };

  const DATA = global.NC_I18N || { dict: {}, cards: {}, rules: {}, decks: {}, timing: {}, types: {}, tags: {} };
  const DICT = DATA.dict || {};

  function detectLang() {
    try {
      const saved = global.localStorage && global.localStorage.getItem(LS_KEY);
      if (saved && LANGS.includes(saved)) return saved;
    } catch (e) { /* ignore */ }
    const nav = String((global.navigator && global.navigator.language) || 'ja');
    const low = nav.toLowerCase();
    if (low.startsWith('zh')) {
      if (/^zh-(tw|hk|mo)/.test(low) || low.includes('hant')) return 'zh-TW';
      return 'zh-CN';
    }
    if (low.startsWith('en')) return 'en';
    return 'ja';
  }

  let current = detectLang();
  const listeners = [];

  function colOf(lang) { return COL[lang] || 'ja'; }

  function dictValue(key, lang) {
    const row = DICT[key];
    if (!row) return null;
    const c = colOf(lang);
    return row[c] != null ? row[c] : row.ja;
  }

  /* ---- card localization ---- */
  function cardLoc(defOrId, lang) {
    const id = typeof defOrId === 'string' ? defOrId : (defOrId && defOrId.id);
    const all = (DATA.cards && DATA.cards[id]) || null;
    if (!all) return null;
    const c = colOf(lang || current);
    return all[c] || all.ja || null;
  }
  function cardName(defOrId, ex, lang) {
    const L = lang || current;
    const id = typeof defOrId === 'string' ? defOrId : (defOrId && defOrId.id);
    if (id === '_hidden') return t('detail.hiddenCardName', null, { lang: L });
    const loc = cardLoc(defOrId, L);
    const useEx = ex != null ? ex : !!(defOrId && defOrId.exName);
    if (loc) {
      const name = useEx && loc.exName ? loc.exName : (loc.name || (defOrId && defOrId.name));
      if (name !== undefined) return name;
    }
    if (defOrId && defOrId.name) return defOrId.name;
    return String(id || '');
  }
  function supName(defOrId, lang) {
    const L = lang || current;
    const a = typeof defOrId === 'string' ? defOrId : (defOrId && defOrId.id);
    const loc = cardLoc(a, L);
    if (loc && loc.sup) return loc.sup;
    if (typeof defOrId === 'object' && defOrId && defOrId.sup && defOrId.sup.n) return defOrId.sup.n;
    return '';
  }
  function exCond(defOrId, lang) {
    const L = lang || current;
    const a = typeof defOrId === 'string' ? defOrId : (defOrId && defOrId.id);
    const loc = cardLoc(a, L);
    if (loc && loc.exCond) return loc.exCond;
    return (typeof defOrId === 'object' && defOrId && defOrId.ex && defOrId.ex.cond) || '';
  }
  function cardLines(def, lang) {
    const L = lang || current;
    const loc = cardLoc(def, L);
    const base = (def && def.lines) || [];
    if (loc && loc.lines) {
      return base.map((ln, i) => Object.assign({}, ln, { t: loc.lines[i] != null ? loc.lines[i] : (ln.t || '') }));
    }
    return base;
  }
  function lineLabel(jaLabel, lang) {
    const L = lang || current;
    const row = DICT['linelabel.' + jaLabel];
    if (row) { const c = colOf(L); return row[c] != null ? row[c] : row.ja; }
    return jaLabel;
  }
  function tag(jaTag, lang) {
    const L = lang || current;
    const c = colOf(L);
    const row = (DATA.tags && DATA.tags[jaTag]) || null;
    if (row) return row[c] != null ? row[c] : row.ja;
    return jaTag;
  }
  function timing(tKey, lang) {
    const L = lang || current;
    const c = colOf(L);
    const row = (DATA.timing && DATA.timing[tKey]) || null;
    if (row) return row[c] != null ? row[c] : row.ja;
    return tKey;
  }
  function typeLabel(type, lang) {
    const L = lang || current;
    const c = colOf(L);
    const row = (DATA.types && DATA.types[type]) || null;
    if (row) return row[c] != null ? row[c] : row.ja;
    return type;
  }
  function deck(dk, field, lang) {
    const L = lang || current;
    const c = colOf(L);
    const src = field === 'color' ? DATA.deckColors : field === 'catch' ? DATA.deckCatches : DATA.decks;
    const row = (src && src[dk]) || null;
    if (row && row[c] != null) return row[c];
    if (row && row.ja != null) return row.ja;
    return '';
  }
  function rules(lang) {
    const L = lang || current;
    const c = colOf(L);
    const R = DATA.rules || {};
    if (R[c]) return R[c];
    return R.ja || [];
  }

  /* ---- formatting ---- */
  function flipWords(s) {
    if (typeof s !== 'string') return s;
    return s.replace(/あなた|相手|对手|對手/g, w => ({ 'あなた': '相手', '相手': 'あなた', '对手': '你', '對手': '你' }[w]));
  }

  function whoWord(pi, opts) {
    const L = (opts && opts.lang) || current;
    const online = !!(opts && opts.online);
    let p = pi;
    if (typeof p === 'number' && opts && opts.flip) p = 1 - p;
    if (p === 0) return t('who.you', null, { lang: L });
    if (p === 'cpu') return t('who.cpu', null, { lang: L });
    return t(online ? 'who.opp' : 'who.cpu', null, { lang: L });
  }

  function fmtParam(v, opts) {
    if (v == null) return '';
    if (typeof v === 'string' || typeof v === 'number') return String(v);
    if (Array.isArray(v)) return v.map(x => fmt(x, opts)).join('');
    if (typeof v === 'object') {
      if ('k' in v && v.k) return fmt(v, opts);
      if ('W' in v) return whoWord(v.W, opts);
      if ('C' in v) return cardName(v.C, !!v.ex, (opts && opts.lang) || current);
      if ('S' in v) return supName(v.S, (opts && opts.lang) || current);
      if ('TG' in v) return tag(v.TG, (opts && opts.lang) || current);
      if ('TT' in v) return timing(v.TT, (opts && opts.lang) || current);
      if ('TY' in v) return typeLabel(v.TY, (opts && opts.lang) || current);
      if ('DK' in v) return deck(v.DK, v.f, (opts && opts.lang) || current);
      if ('EXC' in v) return exCond(v.EXC, (opts && opts.lang) || current);
      if ('N' in v) return String(v.N);
    }
    return String(v);
  }

  function fmt(v, opts) {
    opts = opts || {};
    if (v == null) return '';
    if (typeof v === 'string') return opts.flip ? flipWords(v) : v;
    if (typeof v === 'number') return String(v);
    if (Array.isArray(v)) return v.map(x => fmt(x, opts)).join('');
    if (typeof v === 'object') {
      if (v.k) {
        const lang = opts.lang || current;
        const key = (opts.flip && v.a) ? v.a : v.k;
        let tpl = dictValue(key, lang);
        if (tpl == null) tpl = key;
        const p = v.p || {};
        return String(tpl).replace(/\{(\w+)\}/g, (m, name) => {
          if (!(name in p)) return m;
          return fmtParam(p[name], opts);
        });
      }
      return fmtParam(v, opts);
    }
    return String(v);
  }

  function t(key, params, opts) {
    return fmt({ k: key, p: params || null }, opts);
  }
  function m(key, params) {
    return { k: key, p: params || null };
  }

  /* ---- language switching ---- */
  function onChange(fn) { listeners.push(fn); }
  function applyStatic() {
    const L = current;
    document.documentElement.lang = L;
    const title = t('meta.title');
    if (title) document.title = title;
    const md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', t('meta.desc'));
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      const val = dictValue(k, L);
      if (val != null) el.textContent = val;
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const k = el.getAttribute('data-i18n-html');
      const val = dictValue(k, L);
      if (val != null) el.innerHTML = val;
    });
    document.querySelectorAll('[data-i18n-title]').forEach(el => {
      const k = el.getAttribute('data-i18n-title');
      const val = dictValue(k, L);
      if (val != null) el.setAttribute('title', val);
    });
    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
      const k = el.getAttribute('data-i18n-aria');
      const val = dictValue(k, L);
      if (val != null) el.setAttribute('aria-label', val);
    });
    document.querySelectorAll('.lang-tabs [data-lang]').forEach(b => {
      const on = b.getAttribute('data-lang') === L;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    document.body.classList.remove('lang-ja', 'lang-en', 'lang-zh-CN', 'lang-zh-TW');
    document.body.classList.add('lang-' + L);
    document.body.setAttribute('data-lang', L);
  }
  function setLang(lang, opts) {
    if (!LANGS.includes(lang)) return;
    opts = opts || {};
    current = lang;
    if (opts.persist !== false) {
      try { global.localStorage && global.localStorage.setItem(LS_KEY, lang); } catch (e) { /* ignore */ }
    }
    applyStatic();
    for (const fn of listeners) { try { fn(lang); } catch (e) { console.error('[i18n listener]', e); } }
  }

  /* ---- language tab builder (home / game / settings) ---- */
  function buildLangTabs(el, opts) {
    if (!el) return;
    opts = opts || {};
    el.innerHTML = LANGS.map(l =>
      `<button type="button" class="lang-tab" data-lang="${l}" aria-pressed="${l === current ? 'true' : 'false'}">` +
        `<span class="lt-full">${LABEL[l]}</span>` +
        (opts.short ? `<span class="lt-short">${SHORT[l]}</span>` : '') +
      `</button>`).join('');
    el.setAttribute('role', 'group');
    el.setAttribute('aria-label', t('lang.aria'));
    if (!el.dataset.bound) {
      el.dataset.bound = '1';
      el.addEventListener('click', e => {
        const b = e.target.closest('[data-lang]');
        if (!b) return;
        const l = b.getAttribute('data-lang');
        if (l && l !== current) setLang(l);
      });
    }
    el.classList.toggle('active', true);
  }
  function refreshLangTabs() {
    document.querySelectorAll('.lang-tabs').forEach(el => {
      el.setAttribute('aria-label', t('lang.aria'));
      el.querySelectorAll('[data-lang]').forEach(b => {
        const on = b.getAttribute('data-lang') === current;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  }

  const NCI = {
    LANGS, LABEL, SHORT, COL,
    get lang() { return current; },
    detectLang, t, m, fmt,
    whoWord, cardName, supName, exCond, cardLines, lineLabel, tag, timing, typeLabel, deck, rules,
    applyStatic, setLang, onChange, buildLangTabs, refreshLangTabs,
    dict: DICT, data: DATA
  };
  global.NCI = NCI;
})(window);
