// node tools/i18n-check.js <lang>  — checks app/i18n/<lang>.js against tools/i18n-keys.json
const fs = require('fs'), path = require('path');
const lang = process.argv[2];
const keys = JSON.parse(fs.readFileSync(path.join(__dirname, 'i18n-keys.json'), 'utf8'));
require(path.join(__dirname, '..', 'app', 'i18n', lang + '.js'));
const d = (globalThis.SI_LOCALES || {})[lang] || {};
const probs = [];
const ph = s => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
const tags = s => (String(s).match(/<\/?[a-z][^>]*>/gi) || []).map(t => t.replace(/\s+/g, ' ')).sort().join('|');
for (const k of keys) {
  if (!(k in d)) { probs.push('MISSING: ' + k.slice(0, 80)); continue; }
  const v = d[k];
  if (typeof v !== 'string' || !v.trim()) probs.push('EMPTY: ' + k.slice(0, 80));
  else {
    if (ph(k) !== ph(v)) probs.push('PLACEHOLDERS ' + ph(k) + ' ≠ ' + ph(v) + ': ' + k.slice(0, 60));
    if (tags(k) !== tags(v)) probs.push('HTML TAGS differ: ' + k.slice(0, 60));
    if (lang !== 'uk' && /[А-Яа-яЁё]{3,}/.test(v.replace(/\{\w+\}/g, ''))) probs.push('CYRILLIC LEFT: ' + v.slice(0, 60));
    if (lang === 'uk' && /[ЁёЫыЭэЪъ]/.test(v)) probs.push('RUSSIAN LETTERS (ё/ы/э/ъ) in Ukrainian: ' + v.slice(0, 60));
    if (/^\s/.test(k) !== /^\s/.test(v) || /\s$/.test(k) !== /\s$/.test(v)) probs.push('SPACES at start/end differ: ' + JSON.stringify(k.slice(0, 40)));
  }
}
for (const k of Object.keys(d)) if (!keys.includes(k)) probs.push('EXTRA (not a key): ' + k.slice(0, 80));
console.log(probs.length ? probs.join('\n') + '\n' + probs.length + ' problems' : 'OK ' + keys.length + ' texts');
process.exitCode = probs.length ? 1 : 0;
