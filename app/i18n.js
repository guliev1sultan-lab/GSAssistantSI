/* GSAssistantSI — interface languages.
   The source texts are written in Russian in the code; every visible text goes through tt('Русский текст', {vars}).
   Translations live in app/i18n/<lang>.js as { 'Русский текст': 'Translation' }. Missing → English → the Russian source.
   Works in the window (<script src="i18n.js"> after the locale files) and in Node (require('./app/i18n')). */
(function (g) {
  const LANGS = [
    { id: 'en', name: 'English' },
    { id: 'ru', name: 'Русский' },
    { id: 'uk', name: 'Українська' },
    { id: 'tr', name: 'Türkçe' },
  ];
  const IDS = LANGS.map(l => l.id);
  let lang = 'en';
  const locales = () => g.SI_LOCALES || {};
  const norm = s => String(s).replace(/\s+/g, ' ').trim();

  function lookup(src) {
    if (lang === 'ru') return null;
    const L = locales(), a = L[lang] || {}, en = L.en || {};
    if (Object.prototype.hasOwnProperty.call(a, src)) return a[src];
    const n = norm(src);
    if (Object.prototype.hasOwnProperty.call(a, n)) return a[n];
    if (Object.prototype.hasOwnProperty.call(en, src)) return en[src];
    if (Object.prototype.hasOwnProperty.call(en, n)) return en[n];
    return null;
  }
  // tt('Видео готово за {s} с', { s: 12 })
  function tt(src, vars) {
    let r = lookup(String(src));
    if (r == null || r === '') r = String(src);
    if (vars) r = r.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
    return r;
  }
  function setLang(id) { if (IDS.includes(id)) lang = id; return lang; }
  const getLang = () => lang;
  const isRtl = (id = lang) => !!(LANGS.find(l => l.id === id) || {}).rtl;
  // Windows / browser locale («ru-RU», «az-Latn-AZ», «uk») → one of ours; everything else → English
  function detect(locale) {
    const two = String(locale || '').toLowerCase().slice(0, 2);
    if (IDS.includes(two)) return two;
    if (['be', 'kk', 'ky', 'tg'].includes(two)) return 'ru';
    return 'en';
  }
  // locale for numbers, dates and times (Arabic with western digits, like the rest of the window)
  const LOCALE = { en: 'en-US', ru: 'ru-RU', uk: 'uk-UA', tr: 'tr-TR', az: 'az-Latn-AZ', ar: 'ar-u-nu-latn' };
  const locale = () => LOCALE[lang] || 'en-US';
  const nameOf = (id = lang) => (LANGS.find(l => l.id === id) || LANGS[0]).name;

  /* static HTML: translate text nodes and title/placeholder/aria-label whose text is a known source text.
     The original is remembered, so the page can be switched to another language again. */
  const ORIG = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  const ATTRS = ['title', 'placeholder', 'aria-label'];
  const hasCyr = s => /[А-Яа-яЁёІіЇїЄє]/.test(s);
  function applyDom(root) {
    if (typeof document === 'undefined') return;
    root = root || document.body;
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtl() ? 'rtl' : 'ltr';
    document.documentElement.classList.toggle('rtl', isRtl());
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    const nodes = []; while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const n of nodes) {
      const p = n.parentNode; if (!p || /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE)$/.test(p.nodeName) || (p.closest && p.closest('[data-no-i18n],#log,#code'))) continue;
      let o = ORIG.get(n); if (o == null) { if (!hasCyr(n.nodeValue)) continue; o = n.nodeValue; ORIG.set(n, o); }
      const lead = o.match(/^\s*/)[0], tail = o.match(/\s*$/)[0], core = o.trim();
      n.nodeValue = lead + tt(core) + tail;
    }
    for (const el of root.querySelectorAll('*')) {
      if (el.closest && el.closest('[data-no-i18n],#log,#code')) continue;
      for (const a of ATTRS) {
        if (!el.hasAttribute(a)) continue;
        const key = 'i18n-' + a; let o = el.dataset[key.replace(/-(\w)/g, (m, c) => c.toUpperCase())];
        if (o == null) { const v = el.getAttribute(a); if (!hasCyr(v)) continue; o = v; el.dataset[key.replace(/-(\w)/g, (m, c) => c.toUpperCase())] = o; }
        el.setAttribute(a, tt(o));
      }
    }
    if (document.title && hasCyr(document.title)) document.title = tt(document.title);
  }

  const api = { LANGS, tt, setLang, getLang, isRtl, detect, nameOf, applyDom, locale };
  g.SI_I18N = api; g.tt = tt;
  if (typeof module !== 'undefined' && module.exports) {
    // Node side: load every locale file next to this one
    try { for (const l of IDS) if (l !== 'ru') require('./i18n/' + l + '.js'); } catch (e) { /* a missing locale = fallback to the source */ }
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
