// Collects every text to translate: the first argument of tt('…') in the code + Russian text in the HTML pages.
// node tools/i18n-extract.js  → tools/i18n-keys.json  (array of Russian source texts)
// node tools/i18n-extract.js --missing  → prints, per language, how many keys have no translation yet
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const JS = ['main.js', 'telegram.js', 'cloud.js', 'watchdog.js', 'app/app.js', 'app/pult.js', 'app/pyramid.js', 'app/music.js', 'app/orbita.js',
  'app/premium.js', 'app/viewer.js', 'app/settings.js', 'app/lang-pick.js'];
const HTML = ['app/index.html', 'app/settings.html', 'app/viewer.html'];
const keys = new Map();   // key → files
const add = (k, f) => { k = String(k); if (!/[А-Яа-яЁё]/.test(k)) return; if (!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(f); };

// read one JS string literal starting at s[i] (quote char) → [value, endIndex] or null
function literal(s, i) {
  const q = s[i]; if (!`'"\``.includes(q)) return null;
  let j = i + 1;
  for (; j < s.length; j++) {
    if (s[j] === '\\') { j++; continue; }
    if (q === '`' && s[j] === '$' && s[j + 1] === '{') return null;   // template with code inside — not a fixed key
    if (s[j] === q) break;
  }
  try { return [Function('return ' + s.slice(i, j + 1))(), j + 1]; } catch { return null; }
}
const unfinished = [];
for (const f of JS) {
  const p = path.join(ROOT, f); if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  const re = /\btt\(\s*/g; let m;
  while ((m = re.exec(s))) {
    const at = m.index + m[0].length;
    let r = literal(s, at);
    if (!r) { if (/[А-Яа-яЁё]/.test(s.slice(at, at + 80))) unfinished.push(f + ': ' + s.slice(at, at + 70).replace(/\n/g, ' ')); continue; }
    // 'a' + 'b' + 'c' — a long text split over lines, all literals
    let [val, end] = r;
    for (;;) {
      const mm = /^\s*\+\s*/.exec(s.slice(end)); if (!mm) break;
      const r2 = literal(s, end + mm[0].length); if (!r2) break;
      val += r2[0]; end = r2[1];
    }
    add(val, f);
  }
}
for (const f of HTML) {
  const s = fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  const ent = t => t.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  for (const m of s.matchAll(/>([^<>]+)</g)) add(ent(m[1]).replace(/\s+/g, ' ').trim(), f);
  for (const m of s.matchAll(/\b(?:title|placeholder|aria-label)="([^"]*)"/g)) add(ent(m[1]), f);
  const t = /<title>([^<]*)<\/title>/.exec(s); if (t) add(t[1], f);
}
// keys used through a variable (watchdog.js tt(L.name))
for (const k of ['программа', 'служба Claude']) add(k, 'watchdog.js');
const list = [...keys.keys()].sort();
fs.writeFileSync(path.join(__dirname, 'i18n-keys.json'), JSON.stringify(list, null, 1));
console.log('keys:', list.length, ' chars:', list.join('').length);
if (unfinished.length) console.log('tt() with a computed first argument (not translatable as is):\n  ' + unfinished.join('\n  '));
if (process.argv.includes('--missing')) {
  global.window = undefined;
  for (const l of ['en', 'uk', 'tr']) {
    delete require.cache[require.resolve('../app/i18n/' + l + '.js')];
    require('../app/i18n/' + l + '.js');
    const d = (globalThis.SI_LOCALES || {})[l] || {};
    const miss = list.filter(k => !(k in d));
    console.log(l, 'missing', miss.length);
  }
}
