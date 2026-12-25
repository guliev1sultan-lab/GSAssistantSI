// GSAssistantSI — window logic: chat with Claude Code, live panels, conversation tree.
(() => {
const $ = id => document.getElementById(id);
const PALETTE = ['#F2B34C', '#7aa2ff', '#a98bff', '#ff7fb0', '#5be38f', '#3ee6c9', '#FBE3A6'];   // «Золото GSSI»: gold first
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let PROJECTS = '';   // the real projects folder comes from main (info.cwd / info.projects) at startup

/* ---------- state ---------- */
const S = {
  cwd: PROJECTS, busy: false, seedWord: '', seed: 0, trunk: 0, trunkTarget: 0,
  topics: [], active: null, flow: false, particles: [], mode: 'idle',
  tokChat: 0, byTopic: {}, seen: [], here: null, tools: {}, turnTopic: null,
  view: { z: 1, x: 0, y: 0 }, pick: null, model: null, ctx: 0, ctxMax: 0, nodePulse: {},
};
const MODEL_NAMES = { 'claude-opus-4-8': 'Opus 4.8', 'claude-opus-4-5': 'Opus 4.5', 'claude-opus-5-5': 'Opus 5.5',
  'claude-sonnet-4-5': 'Sonnet 4.5', 'claude-sonnet-5-5': 'Sonnet 5.5', 'claude-haiku-4-5': 'Haiku 4.5', 'claude-haiku-5-5': 'Haiku 5.5' };
function modelName(id){ return id ? (MODEL_NAMES[id] || id.replace(/^claude-/, '').replace(/-/g, ' ')) : '—'; }
const topicOf = key => S.topics.find(t => t.key === key);

/* ---------- small helpers ---------- */
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const fmt = n => Math.round(n).toLocaleString(SI_I18N.locale());
const sleep = ms => new Promise(r => setTimeout(r, ms));
function rel(p){ return p && p.toLowerCase().startsWith(S.cwd.toLowerCase() + '\\') ? p.slice(S.cwd.length + 1) : p; }
function projectOf(p){
  if (!p || /\\\.claude(\\|$)/i.test(p)) return null;
  const pre = PROJECTS.toLowerCase() + '\\';
  if (!p.toLowerCase().startsWith(pre)) return null;
  const rest = p.slice(pre.length), seg = rest.split('\\')[0];
  // a file lying right in the projects folder (CLAUDE.md…) is not a project
  if (!seg || (!rest.includes('\\') && /\.[a-z0-9]{1,8}$/i.test(seg))) return null;
  return seg;
}
function absPath(p){
  if (!p) return p;
  p = p.replace(/\//g, '\\');
  return /^[a-z]:\\/i.test(p) ? p : S.cwd + '\\' + p;
}

/* ---------- header / modes ---------- */
function setMode(mode, text){
  S.mode = mode; S.flow = mode !== 'idle';
  const el = $('stNow'); el.style.setProperty('--c', (topicOf(S.active) || {}).color || PALETTE[0]);
  el.innerHTML = tt('сейчас: <b></b>'); el.querySelector('b').textContent = text;
  $('sysLine').textContent = mode === 'idle' ? tt('Claude Code · простаивает') : 'Claude Code · ' + text;
  $('dot').className = 'dot' + (mode === 'idle' ? '' : ' on');
}
function setTopicStatus(){ const t = topicOf(S.active); $('stTopic').textContent = t ? t.name : (S.seedWord ? tt('начало') : '—'); }

/* ---------- folders ---------- */
let projectList = [];
async function loadProjects(){ projectList = (await window.si.list(PROJECTS)).filter(d => d.dir).map(d => PROJECTS + '\\' + d.name); renderFolders(); }
function renderFolders(){
  if (!$('ftree')) return;   // panel «ПАПКИ НА КОМПЬЮТЕРЕ» removed
  const ul = $('ftree'); const prev = new Set([...ul.children].map(li => li.dataset.p));
  ul.innerHTML = '';
  const open = S.active && PROJECTS + '\\' + S.active;
  const extra = S.seen.filter(p => open && p.toLowerCase().startsWith(open.toLowerCase() + '\\'));
  const nodes = [];
  const add = (p, depth) => { if (!nodes.some(n => n.p.toLowerCase() === p.toLowerCase())) nodes.push({ p, depth }); };
  add(PROJECTS, 0);
  for (const proj of projectList){
    add(proj, 1);
    if (open && proj.toLowerCase() === open.toLowerCase()){
      for (const p of extra){
        const parts = p.slice(proj.length + 1).split('\\');
        for (let i = 1; i <= parts.length; i++) add(proj + '\\' + parts.slice(0, i).join('\\'), 1 + i);
      }
    }
  }
  const here = S.here;
  for (const n of nodes){
    const name = n.depth === 0 ? n.p : n.p.split('\\').pop();
    const isFile = n.depth > 1 && /\.[a-z0-9]+$/i.test(name);
    const li = document.createElement('li'); li.dataset.p = n.p;
    li.style.paddingLeft = (Math.max(0, n.depth - 1) * 14) + 'px';
    li.textContent = (n.depth > 1 ? '└ ' : '') + (isFile ? '' : '▸ ') + name;
    const key = projectOf(n.p), t = key && topicOf(key);
    if (t) li.style.setProperty('--c', t.color);
    if (n.depth <= 1){ li.classList.add('proj'); li.title = tt('Начать новый чат в этой папке'); li.onclick = () => newChat(n.p); }
    if (n.p.toLowerCase() === (S.work || S.cwd).toLowerCase()) li.classList.add('cwd');
    if (here && here.path.toLowerCase().startsWith(n.p.toLowerCase()) && n.depth > 0) li.classList.add('path');
    if (here && here.path.toLowerCase() === n.p.toLowerCase()){
      li.classList.add('here');
      const tag = document.createElement('span'); tag.className = 'tag'; tag.textContent = here.kind === 'write' ? tt('ПИШЕТ') : tt('ЧИТАЕТ');
      li.appendChild(tag);
    }
    if (prev.size && !prev.has(n.p)) li.classList.add('new');
    ul.appendChild(li);
  }
  const cr = $('crumbs');
  if (here){
    cr.style.setProperty('--c', (topicOf(projectOf(here.path)) || {}).color || PALETTE[0]);
    const parts = here.path.split('\\'); cr.innerHTML = '';
    parts.forEach((p, i) => { if (i) cr.append(' › '); const b = document.createElement(i === parts.length - 1 ? 'b' : 'span'); b.textContent = p; cr.appendChild(b); });
    $('fsMode').textContent = here.kind === 'write' ? tt('запись') : tt('чтение');
  } else { cr.textContent = tt('папка проекта: {p}', { p: S.work || tt('Claude выберет сам') }); $('fsMode').textContent = '—'; }
}
function touch(path, kind){
  if (path && !S.seen.some(p => p.toLowerCase() === path.toLowerCase())) S.seen.push(path);
  S.here = path ? { path, kind } : null; renderFolders();
}

/* ---------- code window ---------- */
const code = $('code');
let codeJob = 0;
function hl(s){
  s = esc(s);
  if (/^\s*(--|\/\/|#|&lt;!--)/.test(s)) return '<span class="c">' + s + '</span>';
  s = s.replace(/"[^"]*"|'[^']*'/g, m => '<span class="s">' + m + '</span>');
  s = s.replace(/&lt;\/?[a-z0-9-]+/gi, m => '<span class="t">' + m + '</span>');
  s = s.replace(/\b(local|function|return|end|const|let|var|for|of|if|else|import|export|from|def|class|async|await)\b/g, '<span class="k">$1</span>');
  return s;
}
function lineEl(n, text, cls){
  const d = document.createElement('div'); d.className = 'ln ' + (cls || '');
  d.innerHTML = `<span class="n">${n}</span><span class="g">${cls === 'added' ? '+' : ''}</span><span class="x">${hl(text)}</span>`;
  return d;
}
function codeHeader(file, kind){
  const c = (topicOf(projectOf(file)) || topicOf(S.active) || {}).color || PALETTE[0];
  $('codeFile').textContent = rel(file); $('codeFile').style.setProperty('--c', c);
  const b = $('codeBadge'); b.className = 'badge ' + kind; b.style.setProperty('--c', c);
  b.textContent = kind === 'read' ? tt('ЧТЕНИЕ') : tt('ЗАПИСЬ');
  $('codeMode').textContent = kind === 'read' ? tt('Claude читает') : tt('Claude пишет');
}
async function codeRead(file, offset, limit){
  const job = ++codeJob;
  const r = await window.si.read(file, offset, Math.min(limit || 80, 200));
  if (job !== codeJob) return;
  codeHeader(file, 'read'); code.innerHTML = '';
  const els = r.lines.map((l, i) => { const e = lineEl(r.start + i, l); code.appendChild(e); return e; });
  if (reduce) return;
  const step = Math.max(12, Math.min(60, 1500 / Math.max(1, els.length)));
  for (const e of els){
    if (job !== codeJob) return;
    e.classList.add('scan'); e.scrollIntoView({ block: 'nearest' });
    await sleep(step); e.classList.remove('scan');
  }
}
async function codeWrite(file, lines){
  const job = ++codeJob;
  codeHeader(file, 'write'); code.innerHTML = '';
  lines = lines.slice(0, 120);
  const total = lines.join('').length, perChar = Math.max(1, Math.ceil(total / 400));
  let n = 1;
  for (const l of lines){
    if (job !== codeJob) return;
    const e = lineEl(n++, '', 'added'); code.appendChild(e);
    const x = e.querySelector('.x');
    if (reduce){ x.innerHTML = hl(l); continue; }
    for (let i = perChar; i < l.length + perChar; i += perChar){ x.innerHTML = hl(l.slice(0, i)); await sleep(8); if (job !== codeJob) return; }
    code.scrollTop = code.scrollHeight;
  }
}

/* ---------- work window ---------- */
const term = $('term');
function termLine(html){
  const d = document.createElement('div'); d.innerHTML = html; term.appendChild(d);
  while (term.children.length > 400) term.firstChild.remove();
  term.scrollTop = term.scrollHeight; return d;
}
const cmdLine = text => termLine('<span class="p">SI&gt;</span> ' + esc(text));
function outLines(text, cls, max){
  const lines = String(text).split(/\r?\n/).filter(l => l.trim() !== '');
  lines.slice(0, max).forEach(l => termLine('<span class="' + cls + '">  ' + esc(l.slice(0, 300)) + '</span>'));
  if (lines.length > max) termLine(tt('<span class="d">  … ещё {n} строк</span>', { n: lines.length - max }));
}

/* ---------- tokens ---------- */
// советы убраны 
function showTip(){}
const nextTip = () => {};
function renderTokens(today){
  if (today) $('tokToday').textContent = fmt(today.answers || 0);
  if (today && $('tokHelped')) $('tokHelped').textContent = fmt(today.helped || 0);
  if ($('tokModel')) $('tokModel').textContent = modelName(S.model);
  $('tokChat').textContent = fmt(S.ansChat || 0);
  if ($('tokCtx') && S.ctxMax){
    const pct = Math.min(100, S.ctx / S.ctxMax * 100);
    $('tokCtx').textContent = pct.toFixed(0) + '% (' + fmt(S.ctx) + ' / ' + fmt(S.ctxMax) + ')';
    if ($('ctxBar')){ $('ctxBar').style.width = pct + '%'; $('ctxBar').style.background = pct > 80 ? 'var(--err)' : pct > 60 ? 'var(--str)' : 'var(--accent)'; }
  }
  const st = $('tokStack'), lg = $('tokLegend'); st.innerHTML = ''; lg.innerHTML = '';
  const total = Math.max(1, S.tokChat);
  for (const [k, v] of Object.entries(S.byTopic)){
    const t = topicOf(k), color = t ? t.color : '#cfe6f5', name = t ? t.name : tt('разговор');
    const s = document.createElement('span'); s.style.width = (v / total * 100) + '%'; s.style.background = color; st.appendChild(s);
    const l = document.createElement('span'); l.innerHTML = `<i style="background:${color}"></i>`; l.append(tt('{name} {n}к', { name, n: (v / 1000).toFixed(1) })); lg.appendChild(l);
  }
}
function plus(n){
  const big = document.querySelector('.tokbig'); if (!big) return;   // счётчика .tokbig нет с переделки лимитов — иначе падал обработчик ответа
  const p = document.createElement('span');
  p.className = 'plus'; p.textContent = '+' + fmt(n); big.appendChild(p); setTimeout(() => p.remove(), 1500);
}

/* ---------- chat ---------- */
const log = $('log'), field = $('field');
const scrollLog = () => { log.scrollTop = log.scrollHeight; };
function md(text){
  const parts = String(text).split(/```/);
  return parts.map((p, i) => {
    if (i % 2){ const body = p.replace(/^[a-z0-9+-]*\n/i, ''); return '<pre>' + esc(body) + '</pre>'; }
    let h = esc(p).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
    return h.split(/\n{2,}/).map(b => {
      if (/^\s*[-*] /m.test(b) && b.split('\n').every(l => /^\s*([-*] |$)/.test(l) || l.startsWith('  ')))
        return '<ul>' + b.split('\n').filter(l => l.trim()).map(l => '<li>' + l.replace(/^\s*[-*] /, '') + '</li>').join('') + '</ul>';
      return '<p>' + b.replace(/\n/g, '<br>') + '</p>';
    }).join('');
  }).join('');
}
// copy text to the clipboard (falls back to the old way if the modern one is not allowed)
function copyText(t){
  if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(t).catch(() => copyOld(t));
  copyOld(t); return Promise.resolve();
}
function copyOld(t){ const a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch {} a.remove(); }
function copyBtn(getText, title){
  const b = document.createElement('button'); b.type = 'button'; b.className = 'copy'; b.title = title || tt('Копировать'); b.textContent = '⧉';
  b.onclick = e => { e.stopPropagation(); copyText(getText()).then(() => { b.textContent = '✓'; setTimeout(() => { b.textContent = '⧉'; }, 1200); }); };
  return b;
}
// every code block in an answer gets its own copy button
function decorate(body){
  body.querySelectorAll('pre').forEach(pre => {
    if (pre.querySelector('.copy')) return;
    pre.classList.add('withcopy'); pre.appendChild(copyBtn(() => pre.firstChild ? pre.childNodes[0].textContent : pre.textContent, tt('Копировать код')));
  });
}
function bubble(cls, who, html, color){
  cardBox = null;   // a new message closes the block of file cards
  const m = document.createElement('div'); m.className = 'msg ' + cls;
  if (color) m.style.setProperty('--c', color);
  m.innerHTML = '<div class="who">' + who + '</div>'; const body = document.createElement('div'); body.innerHTML = html; m.appendChild(body);
  if (cls === 'ai' || cls === 'me') m.querySelector('.who').appendChild(copyBtn(() => body.innerText, tt('Копировать сообщение')));
  decorate(body);
  log.appendChild(m); scrollLog(); return body;
}
let typingEl = null;
function showTyping(on){
  if (on && !typingEl){ typingEl = document.createElement('div'); typingEl.className = 'typing'; typingEl.textContent = tt('Claude думает'); log.appendChild(typingEl); scrollLog(); }
  if (!on && typingEl){ typingEl.remove(); typingEl = null; }
}
let sayQueue = Promise.resolve();
function claudeSay(text){
  const color = (topicOf(S.active) || {}).color || '#cfe6f5';
  sayQueue = sayQueue.then(async () => {
    showTyping(false);
    const body = bubble('ai', 'CLAUDE', '', color);
    if (reduce || text.length > 4000){ body.innerHTML = md(text); decorate(body); scrollLog(); }
    else {
      const step = Math.max(2, Math.ceil(text.length / 70));
      for (let i = step; i < text.length + step; i += step){ body.textContent = text.slice(0, i); if (i % (step * 6) === 0) scrollLog(); await sleep(14); }
      body.innerHTML = md(text); decorate(body); scrollLog();
    }
    if (S.busy) showTyping(true);
  });
}
/* ---------- cards «Создан файл / Изменён файл» in the chat (like attachments in the Claude / ChatGPT apps) ---------- */
const IMG_EXT = /\.(png|jpe?g|webp|gif)$/i;
var cardBox = null;   // cards of the current answer go into one block; a new message starts a new block
function cardsEnd(){ cardBox = null; }
function fileCard(f, kind){
  if (!f) return;
  if (!cardBox){
    cardBox = { el: document.createElement('div'), seen: new Map() };
    cardBox.el.className = 'files'; log.appendChild(cardBox.el);
  }
  const key = f.toLowerCase(), was = cardBox.seen.get(key);
  if (was){ if (kind === 'new'){ was.querySelector('.fk').textContent = tt('📄 создан'); } scrollLog(); return; }
  const c = document.createElement('div'); c.className = 'fcard ' + kind; cardBox.seen.set(key, c);
  const name = f.split('\\').pop(), dir = f.slice(0, f.length - name.length - 1);
  c.innerHTML = '<div class="fh"><span class="fk">' + (kind === 'new' ? tt('📄 создан') : tt('✏️ изменён')) + '</span> <b>' + esc(name) + '</b></div>'
    + '<div class="fp">' + esc(dir) + '</div>';
  const bar = document.createElement('div'); bar.className = 'fb';
  const btn = (t, fn) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = e => { e.stopPropagation(); fn(); }; bar.appendChild(b); };
  if (VIEW_EXT.test(f)) btn(tt('👁 Посмотреть'), () => window.si.viewFile(f));
  if (!/\.(exe|com|bat|cmd|ps1|psm1|vbs|vbe|js|jse|wsf|wsh|msi|msp|scr|hta|lnk|pif|jar|reg|cpl|appref-ms)$/i.test(f)) btn(tt('Открыть'), () => window.si.openFile(f));   // programs/scripts: only «Показать в папке»
  btn(tt('Показать в папке'), () => window.si.showFile(f));
  c.appendChild(bar); cardBox.el.appendChild(c);
  if (IMG_EXT.test(f)) window.si.thumb(f).then(u => {
    if (!u) return; const im = document.createElement('img'); im.src = u; im.title = tt('Открыть'); im.onclick = () => window.si.openFile(f);
    c.insertBefore(im, bar); scrollLog();
  });
  scrollLog();
}
// cards appear in order with the typed-out text
function queueCard(f, kind){ sayQueue = sayQueue.then(() => fileCard(f, kind)); }
/* ---------- artifacts: Claude called mcp__si__show → the thing is shown LIVE right in the chat, like Claude's artifacts ---------- */
const VIEW_EXT = /\.(html?|svg|png|jpe?g|webp|gif|mp4|webm|mov|pdf)$/i;
const fileUrl = f => 'si-art://s/' + f.replace(/^[a-z]:\\/i, '').split('\\').map(encodeURIComponent).join('/');
/* the big panel next to the chat, like Claude's artifacts */
// user: the artifact docks on the RIGHT SIDE OF THE CHAT window and disappears by itself after 2 minutes (always — the user wants it gone by itself)
const ART = { list: [], cur: -1, phone: false, LIFE: 120, rest: 0, hover: false };
function artHide(){ const p = document.getElementById('artPanel'); if (!p) return; p.hidden = true; document.querySelector('.panel.chat').classList.remove('art-on'); document.querySelectorAll('.artchip').forEach(c => c.classList.remove('on')); const f = document.getElementById('apFrame'); if (f) f.src = 'about:blank'; }
setInterval(() => {
  const p = document.getElementById('artPanel'); if (!p || p.hidden || ART.hover) return;
  ART.rest -= .25; if (ART.rest <= 0) return artHide();
  const s = Math.ceil(ART.rest); p.querySelector('#apLeft').textContent = tt('исчезнет через {t}', { t: Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') });
  p.querySelector('#apFill').style.width = (ART.rest / ART.LIFE * 100) + '%';
}, 250);
function artPanel(){
  let p = document.getElementById('artPanel'); if (p) return p;
  p = document.createElement('div'); p.id = 'artPanel'; p.hidden = true;
  p.innerHTML = '<div class="aph"><span class="apt">✨ <b id="apTitle"></b></span><select id="apList" title="' + tt('Артефакты этого чата') + '"></select>'
    + '<button id="apPhone" type="button" title="' + tt('Как на телефоне') + '">📱</button><button id="apPc" type="button" class="on" title="' + tt('Как на компьютере') + '">💻</button>'
    + '<button id="apReload" type="button" title="' + tt('Обновить') + '">↻</button><button id="apBig" type="button" title="' + tt('Открыть в отдельном окне') + '">⛶</button>'
    + '<button id="apDir" type="button" title="' + tt('Показать в папке') + '">📁</button><button id="apClose" type="button" title="' + tt('Закрыть') + '">✕</button></div>'
    + '<div class="apb"><iframe id="apFrame" sandbox="allow-scripts allow-same-origin allow-forms allow-modals allow-pointer-lock"></iframe></div>'
    + '<div class="apf"><span id="apLeft">' + tt('исчезнет через {t}', { t: '2:00' }) + '</span><div class="apbar"><i id="apFill"></i></div></div>';
  document.querySelector('.panel.chat').appendChild(p);
  const cur = () => ART.list[ART.cur];
  p.querySelector('#apClose').onclick = artHide;
  p.querySelector('#apReload').onclick = () => cur() && artLoad();
  p.querySelector('#apBig').onclick = () => cur() && window.si.viewFile(cur().path, ART.phone ? 'phone' : '');
  p.querySelector('#apDir').onclick = () => cur() && window.si.showFile(cur().path);
  p.querySelector('#apPhone').onclick = () => { ART.phone = true; artMode(); };
  p.querySelector('#apPc').onclick = () => { ART.phone = false; artMode(); };
  p.querySelector('#apList').onchange = e => artOpen(+e.target.value);
  return p;
}
function artMode(){
  const p = artPanel(); p.classList.toggle('phone', ART.phone);
  p.querySelector('#apPhone').classList.toggle('on', ART.phone); p.querySelector('#apPc').classList.toggle('on', !ART.phone);
}
function artLoad(){ const d = ART.list[ART.cur]; document.getElementById('apFrame').src = fileUrl(d.path) + '?v=' + Date.now(); }
function artOpen(i){
  const p = artPanel(), d = ART.list[i]; if (!d) return;
  ART.cur = i; ART.rest = ART.LIFE; p.hidden = false; document.querySelector('.panel.chat').classList.add('art-on');
  p.querySelector('#apTitle').textContent = d.title || d.path.split('\\').pop();
  const sel = p.querySelector('#apList');
  sel.innerHTML = ART.list.map((x, k) => '<option value="' + k + '"' + (k === i ? ' selected' : '') + '>' + esc(x.title || x.path.split('\\').pop()) + '</option>').join('');
  sel.hidden = ART.list.length < 2;
  const page = /\.(html?|pdf)$/i.test(d.path);
  p.querySelector('#apPhone').hidden = p.querySelector('#apPc').hidden = !page;
  if (!page) ART.phone = false;
  artMode(); artLoad();
  document.querySelectorAll('.artchip').forEach(c => c.classList.toggle('on', +c.dataset.i === i));
}
function artCard(d, quiet){
  cardBox = null;
  let i = ART.list.findIndex(x => x.path.toLowerCase() === d.path.toLowerCase());
  if (i < 0){ ART.list.push(d); i = ART.list.length - 1; } else ART.list[i] = d;
  const chip = document.createElement('div'); chip.className = 'artchip'; chip.dataset.i = i;
  chip.innerHTML = '<span class="ai">✨</span><div><b>' + esc(d.title || d.path.split('\\').pop()) + '</b><small>' + tt('Артефакт · нажмите, чтобы открыть') + '</small></div>';
  chip.onclick = () => artOpen(i);
  log.appendChild(chip); scrollLog();
  if (!quiet) artOpen(i);
}
window.si.onShow(d => { sayQueue = sayQueue.then(() => artCard(d)); termLine(tt('<span class="ok">  ✨ артефакт открыт в панели: {t}</span>', { t: esc(d.title || '') })); });
const PATH_RE = /[a-z]:\\[^\s"'<>|*?`]+\.\w{2,5}/gi;
function topicLine(color, label){
  const d = document.createElement('div'); d.className = 'topic'; d.style.setProperty('--c', color); d.textContent = label;
  log.appendChild(d); scrollLog();
}

/* ---------- topics / tree model ---------- */
function rng(seed){ return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }
function makeRoot(i, dir){
  const r = rng(97 + i * 131), pts = [[0, 0]];
  let x = 0, y = 0, a = Math.PI / 2 + dir * (0.3 + 0.3 * r());
  for (let k = 0; k < 9; k++){ a += (r() - .5) * .5; x += Math.cos(a) * .045; y += Math.sin(a) * .03; pts.push([x, y]); }
  const subs = [3, 6].map(at => {
    const p = [pts[at]]; let sx = pts[at][0], sy = pts[at][1], sa = a + dir * (.6 + r() * .5);
    for (let k = 0; k < 4; k++){ sa += (r() - .5) * .6; sx += Math.cos(sa) * .03; sy += Math.sin(sa) * .022; p.push([sx, sy]); }
    return p;
  });
  return { pts, subs, grow: 0 };
}
function addTopic(key, name){
  const i = S.topics.length;
  const t = { key, name: name || key, color: PALETTE[i % PALETTE.length], h: Math.min(.95, .44 + (i % 6) * .1), side: i % 2 ? 1 : -1,
        len: 1 - Math.floor(i / 6) * .25, grow: 0, leaves: [], pulse: 1, root: makeRoot(i + 1, i % 2 ? 1 : -1) };
  S.topics.push(t);
  S.trunkTarget = 1;
  return t;
}
function ensureTopic(key, name){
  let t = topicOf(key);
  if (t) return t;
  t = addTopic(key, name);
  topicLine(t.color, tt('новая тема · {name}', { name: t.name }));
  if (S.topics.filter(x => x.key !== '_talk').length > 1)
    showTip(tt('Новая тема «{name}» в том же чате: дальше каждый ответ несёт историю прошлых тем. Дешевле нажать «Новый чат».', { name: t.name }), true);
  return t;
}
// rebuild a branch from loaded history, quietly (no "новая тема" lines, no tips)
function seedTopic(key, name, leaves){
  const t = topicOf(key) || addTopic(key, name);
  for (let i = 0; i < Math.max(0, leaves | 0); i++) t.leaves.push({ grow: 0 });
  return t;
}
function focusTopic(key){
  if (S.active !== key){
    const t = topicOf(key);
    if (S.active && t && t.leaves.length) topicLine(t.color, tt('возврат к теме · {name}', { name: t.name }));
    S.active = key; setTopicStatus(); renderFolders();
  }
  const t = topicOf(key); if (t) t.pulse = 1;
}
function topicFromPath(p){
  const key = projectOf(p);
  if (!key) return;
  ensureTopic(key, key); focusTopic(key); S.turnTopic = key;
}

/* ---------- tool events → panels ---------- */
function toolText(c){ return Array.isArray(c) ? c.map(x => x.text || '').join('\n') : String(c || ''); }
function handleTool(b){
  S.tools[b.id] = b;
  const inp = b.input || {};
  if (/^mcp__browser__/.test(b.name)) brOn(b.name.replace('mcp__browser__browser_', ''), inp);
  switch (b.name){
    case 'Read': {
      const p = absPath(inp.file_path); topicFromPath(p); touch(p, 'read');
      setMode('read', tt('читает {f}', { f: p.split('\\').pop() })); cmdLine('read ' + rel(p));
      codeRead(p, inp.offset, inp.limit); break;
    }
    case 'Edit': case 'MultiEdit': case 'Write': case 'NotebookEdit': {
      const p = absPath(inp.file_path || inp.notebook_path); topicFromPath(p); touch(p, 'write');
      setMode('write', tt('пишет {f}', { f: p.split('\\').pop() })); cmdLine((b.name === 'Write' ? 'write ' : 'edit ') + rel(p));
      const text = inp.content ?? inp.new_string ?? inp.new_source ?? (inp.edits || []).map(e => e.new_string).join('\n');
      codeWrite(p, String(text || '').split(/\r?\n/)); break;
    }
    case 'Bash': case 'PowerShell': {
      setMode('run', tt('выполняет команду'));
      if (inp.description) termLine('<span class="d"># ' + esc(inp.description) + '</span>');
      cmdLine(inp.command || ''); topicFromPath(S.cwd); break;
    }
    case 'Glob': case 'Grep': {
      setMode('think', tt('ищет')); const where = inp.path ? absPath(inp.path) : S.cwd;
      cmdLine(tt('search "{q}" в {p}', { q: inp.pattern || '', p: rel(where) })); topicFromPath(where); break;
    }
    case 'WebFetch': case 'WebSearch': setMode('think', tt('смотрит в интернете')); cmdLine('web ' + (inp.url || inp.query || '')); break;
    case 'mcp__si__set_folder': setMode('think', tt('выбрал папку')); cmdLine(tt('папка {p}', { p: inp.path || '' })); break;
    case 'mcp__si__antigravity': setMode('think', tt('отдал код Antigravity')); cmdLine('antigravity' + (inp.write ? ' ' + tt('(правит файлы)') : '') + ': ' + String(inp.task || '').replace(/\s+/g, ' ').slice(0, 90)); break;
    case 'mcp__si__show': setMode('think', tt('показывает артефакт')); cmdLine(tt('показ: {t}', { t: inp.title || inp.path || '' })); break;
    case 'mcp__si__helpers': setMode('think', tt('отдал задачу помощникам')); cmdLine(tt('помощники: {t}', { t: String(inp.task || '').replace(/\s+/g, ' ').slice(0, 90) })); break;
    case 'Task': case 'Agent': setMode('think', tt('запустил помощника')); cmdLine(tt('агент: {t}', { t: inp.description || '' })); break;
    default: setMode('think', tt('работает')); cmdLine(b.name.replace(/^mcp__[^_]+__/, ''));
  }
}
function handleResult(r){
  const b = S.tools[r.tool_use_id]; if (!b) return;
  const text = toolText(r.content);
  if (r.is_error){
    if (/Владелец не разрешил/.test(text)) termLine(tt('<span class="e">  ✕ вы запретили это действие</span>'));
    else if (/permission|approv|разреш|denied/i.test(text)){
      termLine(tt('<span class="w">  ⚠ нужно разрешение: включите «команды» вверху, если доверяете этой команде</span>'));
    } else outLines(text, 'e', 6);
    return;
  }
  if (b.name === 'Read'){
    const n = text.split('\n').length; termLine(tt('<span class="d">  {n} строк</span>', { n }));
    if (n > 800) showTip(tt('Claude прочитал большой файл целиком ({n} строк). Попросите читать нужный кусок — так дешевле.', { n }), true);
  } else if (b.name === 'Edit' || b.name === 'Write' || b.name === 'MultiEdit' || b.name === 'NotebookEdit'){
    termLine(tt('<span class="ok">  ✓ сохранено</span>'));
    const inp = b.input || {};
    queueCard(absPath(inp.file_path || inp.notebook_path), b.name === 'Write' ? 'new' : 'edit');
  } else if (/^mcp__/.test(b.name) && !/set_folder|approve|show/.test(b.name)){
    // e.g. «Картинка сохранена: X:\…\x.jpg» → card with the picture
    for (const p of text.match(PATH_RE) || []) queueCard(p, 'new');
  } else if (b.name === 'Bash' || b.name === 'PowerShell' || b.name === 'Grep' || b.name === 'Glob'){
    outLines(text || tt('(пусто)'), 'd', 14);
  }
}

window.si.onEvent(ev => {
  if (ev.type === 'system' && ev.subtype === 'init'){
    if (ev.model){ S.model = ev.model; renderTokens(); }
    termLine(tt('<span class="d">  сессия {id} · модель {m}</span>', { id: esc((ev.session_id || '').slice(0, 8)), m: esc(ev.model || '') }));
  } else if (ev.type === 'assistant'){
    if (ev.message && ev.message.model && ev.message.model !== S.model){ S.model = ev.message.model; renderTokens(); }
    for (const b of (ev.message && ev.message.content) || []){
      if (b.type === 'text' && b.text && b.text.trim()) claudeSay(b.text);
      else if (b.type === 'tool_use') handleTool(b);
    }
    if (S.mode === 'read' || S.mode === 'write' || S.mode === 'run') {} else setMode('think', tt('думает'));
  } else if (ev.type === 'user'){
    const c = ev.message && ev.message.content;
    if (Array.isArray(c)) for (const x of c) if (x.type === 'tool_result') handleResult(x);
    setMode('think', tt('думает'));
  } else if (ev.type === 'result'){
    const u = ev.usage || {};
    const fresh = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_creation_input_tokens || 0);
    S.tokChat += fresh; S.ansChat = (S.ansChat || 0) + 1;
    // how full the current conversation's context window is (real limit of this chat)
    // one answer may make several model calls; usage sums them, so take the LAST call = real size of the conversation
    const it = Array.isArray(u.iterations) && u.iterations.length ? u.iterations[u.iterations.length - 1] : u;
    const ctx = (it.input_tokens || 0) + (it.cache_read_input_tokens || 0) + (it.cache_creation_input_tokens || 0) + (it.output_tokens || 0);
    if (ctx) S.ctx = ctx;
    const mu = ev.modelUsage && S.model && ev.modelUsage[S.model];
    if (mu && mu.contextWindow) S.ctxMax = mu.contextWindow;
    let key = S.turnTopic || S.active;
    if (!key){ ensureTopic('_talk', tt('Разговор')); focusTopic('_talk'); key = '_talk'; }
    S.byTopic[key] = (S.byTopic[key] || 0) + fresh;
    const t = topicOf(key); if (t){ t.leaves.push({ grow: 0 }); t.pulse = 1; }
    renderTokens(ev._tokensToday); plus(1);
    if (S.tokChat > 150000) showTip(tt('Этот чат уже съел {n} токенов. Каждый новый ответ несёт всю историю — начните новый чат.', { n: fmt(S.tokChat) }), true);
    else nextTip();
    if (ev.is_error && ev.result){
      if (/not logged in|login/i.test(ev.result)) loginHelp();
      else {
        if (/limit|usage|rate/i.test(ev.result) && $('tokLimit')){
          $('tokLimit').textContent = tt('исчерпан'); $('tokLimit').classList.add('warn');
          showTip(tt('Лимит подписки исчерпан. {r}', { r: String(ev.result).slice(0, 140) }), true);
        }
        bubble('err', tt('ОШИБКА'), esc(ev.result));
      }
    }
  }
});
// safety net: if the «done» signal was lost, stop showing «Claude думает» once Claude is really not working
setInterval(async () => {
  if (!(S.busy || typingEl || S.mode === 'think')) return;
  if (S.live || S.localBusy || !$('perm').hidden) return;          // live mirror / free model / «Разрешить?» have their own status
  let st; try { st = await window.si.state(); } catch { return; }
  if (!st || st.busy) return;
  await sleep(1500);                                                 // let a just-sent «done» arrive first
  try { st = await window.si.state(); } catch { return; }
  if (!st || st.busy || S.live || S.localBusy) return;
  S.busy = false; S.turnTopic = null; showTyping(false); setMode('idle', tt('ждёт сообщение')); touch(null);
  $('btnSend').textContent = tt('➤ Отправить');
}, 4000);
/* panel «БРАУЗЕР»: appears in the right column while Claude works in the built-in browser, hides ~20 s after */
// пользователь: браузер НЕ выскакивает сам — вкладка «БРАУЗЕР» в рабочем окне, открывает он сам; зелёная точка = Ассистент сейчас в браузере.
// Картинка снимается, только пока вкладка открыта и браузер работает (экономия).
const BR = { on: false, hideT: null, tab: false, url: '' };
const brWatch = () => window.si.browserWatch(BR.on && BR.tab);
function brTab(tab){
  BR.tab = tab === 'br';
  for (const t of document.querySelectorAll('#workPanel .wtab')) t.classList.toggle('on', t.dataset.tab === tab);
  $('workPanel').classList.toggle('tab-br', BR.tab); $('brBox').hidden = !BR.tab;
  $('brUrl').textContent = BR.tab ? (BR.url || (BR.on ? tt('браузер работает…') : '—')) : tt('команды и действия');
  brWatch();
}
for (const t of document.querySelectorAll('#workPanel .wtab')) t.onclick = () => brTab(t.dataset.tab);
function brOn(what, inp){
  clearTimeout(BR.hideT); BR.hideT = null;
  if (!BR.on){ BR.on = true; $('brDot').hidden = false; brWatch(); }
  const say = { navigate: tt('открывает {u}', { u: inp.url || '' }), click: tt('нажимает {e}', { e: inp.element || '' }), type: tt('печатает в {e}', { e: inp.element || tt('поле') }),
    snapshot: tt('читает страницу'), take_screenshot: tt('делает снимок'), resize: tt('меняет размер {w}×{h}', { w: inp.width || '', h: inp.height || '' }), close: tt('закрывает') }[what] || what;
  $('brNote').textContent = '🌐 ' + say;
  cmdLine(tt('браузер: {s}', { s: say }));
}
function brLater(){
  if (!BR.on || BR.hideT) return;
  BR.hideT = setTimeout(() => { BR.on = false; BR.hideT = null; $('brDot').hidden = true; $('brNote').textContent = tt('🌐 браузер закончил — последняя страница'); brWatch(); }, 20000);
}
window.si.onBrowserFrame(d => {
  if (!BR.on) return;
  $('brImg').src = d.img;
  BR.url = (d.title ? d.title + ' · ' : '') + (d.url || '');
  if (BR.tab){ $('brUrl').textContent = BR.url; $('brUrl').title = d.url || ''; }
});
window.si.onDone(d => {
  brLater();
  S.busy = false; S.turnTopic = null; showTyping(false);
  setMode('idle', tt('ждёт сообщение')); touch(null);
  $('btnSend').textContent = tt('➤ Отправить');
  loadChats();
  if (d.background) termLine(tt('<span class="d">  ответ готов · фоновая задача Claude ещё доделывается — можно писать дальше</span>'));
  if (d.code && d.code !== 0 && d.stderr && !/SIGTERM/.test(d.stderr)) termLine('<span class="e">  ' + esc(d.stderr.slice(-400)) + '</span>');
  field.focus();
});
/* ---------- "Разрешить?" window ---------- */
const permQ = [];
const PERM_TEXT = {
  Bash: [tt('Выполнить команду?'), tt('Claude хочет выполнить команду на вашем компьютере.')],
  PowerShell: [tt('Выполнить команду?'), tt('Claude хочет выполнить команду PowerShell на вашем компьютере.')],
  Edit: [tt('Изменить файл?'), tt('Claude хочет изменить файл вне рабочей папки.')],
  Write: [tt('Создать или перезаписать файл?'), tt('Claude хочет записать файл вне рабочей папки.')],
  WebFetch: [tt('Открыть страницу в интернете?'), tt('Claude хочет прочитать страницу.')],
  WebSearch: [tt('Искать в интернете?'), tt('Claude хочет выполнить поиск.')],
};
function permDescribe(q){
  const i = q.input || {};
  const [title, why] = PERM_TEXT[q.tool] || [tt('Разрешить действие «{t}»?', { t: q.tool.replace(/^mcp__[^_]+__/, '') }), tt('Claude хочет использовать инструмент {t}.', { t: q.tool })];
  const what = i.command || i.file_path || i.url || i.query || JSON.stringify(i, null, 1).slice(0, 1500);
  return { title, why: (i.description ? i.description + '. ' : '') + why, what };
}
function permShow(){
  const q = permQ[0];
  if (!q){ $('perm').hidden = true; return; }
  const d = permDescribe(q);
  $('permTitle').textContent = d.title; $('permWhy').textContent = d.why; $('permWhat').textContent = d.what;
  $('permQueue').textContent = permQ.length > 1 ? tt('ещё {n} в очереди', { n: permQ.length - 1 }) : '';
  $('perm').hidden = false; $('permYes').focus();
  setMode('wait', tt('ждёт вашего разрешения'));
}
async function permAnswer(allow, always){
  const q = permQ.shift(); if (!q) return;
  await window.si.permAnswer(q.id, allow, always, q.tool);
  termLine(allow ? (always ? tt('<span class="ok">  ✓ разрешено (до конца чата)</span>') : tt('<span class="ok">  ✓ разрешено</span>')) : tt('<span class="e">  ✕ запрещено</span>'));
  permShow();
  if (!permQ.length && S.busy) setMode('think', tt('думает'));
}
window.si.onPermAsk(q => {
  permQ.push(q);
  termLine(tt('<span class="w">  ⚠ ждёт разрешения: {t}</span>', { t: esc(q.tool) }));
  if (permQ.length === 1) permShow(); else $('permQueue').textContent = tt('ещё {n} в очереди', { n: permQ.length - 1 });
});
window.si.onPermClear(() => { permQ.length = 0; $('perm').hidden = true; });
// команда заблокирована защитой (опасное/системное действие) — видно и при «разрешить всё»
window.si.onPermBlocked(q => { termLine(tt('<span class="e">  🛡 заблокировано защитой: {t}</span>', { t: esc(q.cmd || q.tool) })); });
$('permYes').onclick = () => permAnswer(true, false);
$('permAlways').onclick = () => permAnswer(true, true);
$('permNo').onclick = () => permAnswer(false, false);
document.addEventListener('keydown', e => {
  if ($('perm').hidden) return;
  if (e.key === 'Enter'){ e.preventDefault(); permAnswer(true, false); }
  if (e.key === 'Escape'){ e.preventDefault(); permAnswer(false, false); }
}, true);

/* ---------- sign-in screen ---------- */
function loginHelp(){
  $('dot').className = 'dot bad'; $('stLink').textContent = tt('нет входа');
  $('auth').hidden = false; $('authMsg').textContent = ''; $('authCode').value = '';
  // close the sign-in screen by itself as soon as the sign-in succeeds (from here or anywhere else)
  const poll = setInterval(async () => {
    if ($('auth').hidden) return clearInterval(poll);
    const st = await window.si.authStatus();
    if (st.loggedIn){ clearInterval(poll); authOk(); }
  }, 3000);
}
function authOk(){
  $('auth').hidden = true; $('dot').className = 'dot'; $('stLink').textContent = 'Claude';
  termLine(tt('<span class="ok">  ✓ вход выполнен</span>')); field.focus();
}
$('authOpen').onclick = async () => {
  $('authMsg').textContent = tt('открываю браузер…');
  const r = await window.si.authStart();
  if (!r.ok) $('authMsg').textContent = tt('Claude Code не найден');
};
window.si.onAuthUrl(u => {
  $('authMsg').textContent = tt('браузер открыт — войдите там');
  $('authLink').textContent = tt('Если браузер не открылся, откройте эту ссылку: {u}', { u });
  $('authCode').focus();
});
$('authSend').onclick = async () => {
  const code = $('authCode').value.trim();
  if (!code){ $('authMsg').textContent = tt('сначала вставьте код'); return; }
  const ok = await window.si.authCode(code);
  $('authMsg').textContent = ok ? tt('проверяю…') : tt('сначала нажмите «Открыть вход»');
};
$('authCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('authSend').click(); });
window.si.onAuthDone(async () => {
  const st = await window.si.authStatus();
  if (st.loggedIn) authOk();
  else $('authMsg').textContent = tt('вход не удался — нажмите «Открыть вход» ещё раз');
});

/* ---------- sending ---------- */
async function sendMsg(){
  if (S.busy){ await window.si.stop(); termLine(tt('<span class="w">  остановлено</span>')); return; }
  const text = field.value.trim(); if (!text) return;
  if (S.phone){ termLine(tt('<span class="w">  беседа сейчас на телефоне — нажмите «💻 Вернуть сюда», чтобы писать здесь</span>')); return; }
  field.value = ''; autosize();
  const responder = $('responder') ? $('responder').value : 'claude';
  if (responder !== 'claude'){ sendLocalMsg(text, responder); return; }
  if (S.live){ S.live = false; termLine(tt('<span class="w">  дальше этот чат идёт здесь, в программе (копия со всем последним из приложения Claude)</span>')); }
  showThumbs(bubble('me', tt('ВЫ'), esc(text)), text);
  if (!S.seedWord){ S.seedWord = text.split(/\s+/)[0].replace(/[^\p{L}\p{N}-]/gu, '').toLowerCase() || '…'; setTopicStatus(); }
  const r = await window.si.send(text, $('optCmd').checked);
  if (!r.ok && r.bg){   // the previous answer still works in the background: no second Claude; the button becomes «Стоп» for it
    field.value = text; autosize();
    bubble('err', tt('ПОДОЖДИТЕ'), esc(r.error));
    S.busy = true; $('btnSend').textContent = tt('■ Стоп'); setMode('think', tt('доделывает в фоне'));
    return;
  }
  if (!r.ok){ bubble('err', tt('ОШИБКА'), esc(r.error)); return; }
  S.busy = true; $('btnSend').textContent = tt('■ Стоп');
  showTyping(true); setMode('think', tt('думает'));
}
/* ---------- free local models (Ollama) ---------- */
let localBubble = null, localText = '';
function sendLocalMsg(text, model){
  bubble('me', tt('ВЫ'), esc(text));
  if (!S.seedWord){ S.seedWord = text.split(/\s+/)[0].replace(/[^\p{L}\p{N}-]/gu, '').toLowerCase() || '…'; setTopicStatus(); }
  localBubble = null; localText = '';
  S.busy = true; S.localBusy = true; $('btnSend').textContent = tt('■ Стоп'); showTyping(true); setMode('think', tt('бесплатная модель думает'));
  window.si.sendLocal(text, model).then(r => {
    if (!r.ok){ showTyping(false); S.busy = false; S.localBusy = false; $('btnSend').textContent = tt('➤ Отправить'); setMode('idle', tt('ждёт сообщение')); bubble('err', tt('ОШИБКА'), esc(r.error)); }
  });
}
window.si.onLocalChunk(t => {
  showTyping(false);
  if (!localBubble){ localBubble = bubble('ai', tt('{m} · бесплатно', { m: ($('responder') || {}).value || tt('модель') }), '', '#5be38f'); localText = ''; }
  localText += t; localBubble.textContent = localText; scrollLog();
});
window.si.onLocalDone(d => {
  if (localBubble && localText){ localBubble.innerHTML = md(localText); decorate(localBubble); }
  localBubble = null; S.busy = false; S.localBusy = false; $('btnSend').textContent = tt('➤ Отправить'); showTyping(false); setMode('idle', tt('ждёт сообщение'));
  if (d && d.error) bubble('err', tt('ОШИБКА'), esc(d.error));
});
async function loadResponders(){
  try {
    const models = await window.si.ollamaList();
    installed = new Set(models);   // lights up the matching nodes in the team diagram
    const sel = $('responder'); if (!sel) return;
    const cur = sel.value;
    sel.innerHTML = '<option value="claude">Claude</option>';
    for (const m of models){ const o = document.createElement('option'); o.value = m; o.textContent = tt('{m} · бесплатно', { m }); sel.appendChild(o); }
    if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
  } catch {}
}
setInterval(loadResponders, 20000);
function autosize(){ field.style.height = 'auto'; field.style.height = Math.min(140, field.scrollHeight) + 'px'; }

/* ---------- attachments: paste (Ctrl+V) or drag files into the chat → «📎 path» in the message; Claude opens it ---------- */
const thumbs = {};   // path → data: URL of a picture, to show it in the message bubble
function insertAtCursor(t){
  const s = field.selectionStart, e = field.selectionEnd;
  field.value = field.value.slice(0, s) + t + field.value.slice(e);
  field.selectionStart = field.selectionEnd = s + t.length; autosize(); field.focus();
}
function readDataUrl(file){ return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(file); }); }
async function attachFiles(files){
  for (const f of files){
    const isImg = /^image\//.test(f.type || '');
    let url = '', p = window.si.filePath ? window.si.filePath(f) : '';
    if (isImg && f.size < 8e6) url = await readDataUrl(f);
    if (!p){
      const ext = ((f.type || '').split('/')[1] || 'bin').replace('jpeg', 'jpg');
      const b64 = (url || await readDataUrl(f)).split(',')[1] || '';
      p = await window.si.saveUpload(f.name && f.name !== 'image.png' ? f.name : ('вставка.' + ext), b64);
    }
    if (url) thumbs[p] = url;
    insertAtCursor((field.value && !field.value.endsWith('\n') ? '\n' : '') + '📎 ' + p + '\n');
  }
  termLine(tt('<span class="d">  📎 вложение добавлено — Claude откроет его сам</span>'));
}
function showThumbs(body, text){
  for (const m of text.matchAll(/📎 (.+)/g)){
    const u = thumbs[m[1].trim()]; if (!u) continue;
    const img = document.createElement('img'); img.className = 'thumb'; img.src = u; body.appendChild(img);
  }
}
field.addEventListener('paste', e => {
  const files = [...((e.clipboardData && e.clipboardData.files) || [])];
  if (!files.length) return;
  e.preventDefault(); attachFiles(files);
});
// never let a dropped file replace the whole window
document.addEventListener('dragover', e => e.preventDefault());
document.addEventListener('drop', e => e.preventDefault());
const chatPanel = field.closest('.chat') || field.parentElement;
chatPanel.addEventListener('dragover', e => { if (e.dataTransfer && [...e.dataTransfer.types].includes('Files')){ e.preventDefault(); chatPanel.classList.add('drop'); } });
chatPanel.addEventListener('dragleave', e => { if (!chatPanel.contains(e.relatedTarget)) chatPanel.classList.remove('drop'); });
chatPanel.addEventListener('drop', e => {
  chatPanel.classList.remove('drop');
  const files = [...((e.dataTransfer && e.dataTransfer.files) || [])];
  if (!files.length) return;
  e.preventDefault(); attachFiles(files);
});
field.addEventListener('input', autosize);
field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); sendMsg(); } });
$('btnSend').onclick = sendMsg;
// «разрешить Claude всё»: on by default; his later choice is remembered
try { const v = localStorage.getItem('optAll'); $('optCmd').checked = v === null ? true : v === '1'; } catch {}
$('optCmd').onchange = () => { try { localStorage.setItem('optAll', $('optCmd').checked ? '1' : '0'); } catch {} };

async function newChat(folder){
  const r = await window.si.newChat(folder || null);
  newChatView(r.cwd);
  if (r.work) setWork(r.work, tt('вы выбрали слева'));
  else termLine(tt('<span class="d">  новый чат · напишите, чем займёмся — Claude сам найдёт папку проекта или создаст новую</span>'));
  loadChats();
}
function setWork(p, reason){
  S.work = p; $('stCwd').textContent = p || tt('выберет Claude');
  if (p){
    const key = projectOf(p);
    if (key){ ensureTopic(key, key); focusTopic(key); }
    termLine(tt('<span class="ok">  ▸ папка проекта: {p}{r}</span>', { p: esc(p), r: reason ? ' — ' + esc(reason) : '' }));
  }
  renderFolders();
}
window.si.onFolder(f => setWork(f.path, f.reason));
function newChatView(folder){
  S.cwd = folder; S.work = null; S.live = false; S.phone = false; setPhoneBtn(); $('stCwd').textContent = tt('выберет Claude');
  Object.assign(S, { busy: false, seedWord: '', seed: 0, trunk: 0, trunkTarget: 0, topics: [], active: null, particles: [],
                     tokChat: 0, byTopic: {}, seen: [], here: null, tools: {}, turnTopic: null,
                     view: { z: 1, x: 0, y: 0 }, pick: null, nodePulse: {}, ansChat: 0, ctx: 0 });
  log.innerHTML = ''; term.innerHTML = ''; showTyping(false); typingEl = null;
  ART.list = []; ART.cur = -1; const ap = document.getElementById('artPanel'); if (ap) artHide();
  code.innerHTML = tt('<div class="empty"><div class="cico">&lt;/&gt;</div>Здесь появится код,<br>который Claude читает и пишет.</div>');
  $('codeFile').textContent = tt('нет открытого файла'); $('codeBadge').className = 'badge'; $('codeBadge').textContent = '—';
  $('btnSend').textContent = tt('➤ Отправить');
  setMode('idle', tt('ждёт сообщение')); setTopicStatus(); renderFolders(); renderTokens(); nextTip();
  field.focus();
}
$('btnNew').onclick = () => newChat();
if ($('btnSettings')) $('btnSettings').onclick = () => window.si.openSettings();
// кнопка «☕ Поддержать» — крипто-кошелёк автора (USDT BEP20)
if ($('btnDonate')) $('btnDonate').onclick = () => { $('donate').hidden = false; };
if ($('donateClose')) $('donateClose').onclick = () => { $('donate').hidden = true; };
if ($('donateCopy')) $('donateCopy').onclick = async () => {
  try { await navigator.clipboard.writeText($('donateAddr').value); $('donateMsg').textContent = tt('✓ Адрес скопирован'); }
  catch { $('donateAddr').select(); document.execCommand('copy'); $('donateMsg').textContent = tt('✓ Адрес скопирован'); }
};
if ($('madeBy')) $('madeBy').onclick = e => { e.preventDefault(); window.si.openGssi(); };
if ($('donateSite')) $('donateSite').onclick = e => { e.preventDefault(); window.si.openGssi(); };
let searchT = null;
if ($('chatSearch')) $('chatSearch').addEventListener('input', () => { clearTimeout(searchT); searchT = setTimeout(loadChats, 250); });
// hand the conversation to the phone (Remote Control) and watch it here; press again to take it back
function setPhoneBtn(){ const b = $('btnPhone'); if (b) b.textContent = S.phone ? tt('💻 Вернуть сюда') : tt('📱 На телефон'); }
if ($('btnPhone')) $('btnPhone').onclick = async () => {
  const b = $('btnPhone'); b.disabled = true;
  if (!S.phone){
    termLine(tt('<span class="d">  передаю беседу на телефон…</span>'));
    const r = await window.si.toPhone();
    if (!r.ok) bubble('err', tt('ОШИБКА'), esc(r.error));
    else {
      S.phone = true; S.live = true; setMode('idle', tt('беседа на телефоне — смотрим вживую'));
      termLine(tt('<span class="ok">  📱 беседа на телефоне: откройте приложение Claude на телефоне → Code → сессия «{name}»</span>', { name: esc(r.name) }));
      termLine(tt('<span class="d">  всё, что вы делаете с телефона, видно здесь вживую · вернуть — «💻 Вернуть сюда»</span>'));
    }
  } else {
    let r; try { r = await window.si.phoneBack(); } catch (e) { r = { ok: false, error: tt('не получилось вернуть: {e} — нажмите ещё раз', { e: e.message || e }) }; }
    if (!r.ok) { termLine('<span class="e">  ' + esc(r.error) + '</span>'); b.disabled = false; return; }
    S.phone = false; S.live = false;
    termLine(r.ok ? tt('<span class="ok">  💻 беседа снова здесь, можно писать</span>') : '<span class="e">  ' + esc(r.error) + '</span>');
    setMode('idle', tt('ждёт сообщение'));
  }
  setPhoneBtn(); b.disabled = false;
};
if ($('btnUsage')) $('btnUsage').onclick = () => window.si.openUsage();
/* limits panel: real % of the session (5 h) and the week with the time they reset */
const DAYS = [tt('вс'), tt('пн'), tt('вт'), tt('ср'), tt('чт'), tt('пт'), tt('сб')];
function limWin(w, id, week){
  const v = $(id), bar = $(id + 'Bar'), res = $(id + 'Res'); if (!v) return;
  if (!w || w.utilization == null){ v.textContent = '—'; bar.style.width = '0'; res.textContent = ''; return; }
  const pct = Math.max(0, Math.min(100, Math.round(w.utilization * 100)));
  const out = w.status && w.status !== 'allowed' && w.status !== 'allowed_warning';
  v.textContent = out ? tt('исчерпан') : pct + '%';
  v.className = out || pct >= 85 ? 'bad' : pct >= 60 ? 'warn' : 'ok';
  bar.style.width = (out ? 100 : pct) + '%'; bar.className = v.className;
  if (w.resetsAt){
    const d = new Date(w.resetsAt * 1000), hm = d.toTimeString().slice(0, 5);
    res.textContent = week || d.toDateString() !== new Date().toDateString() ? tt('обнулится {day} {d}.{m} в {t}', { day: DAYS[d.getDay()], d: d.getDate(), m: String(d.getMonth() + 1).padStart(2, '0'), t: hm }) : tt('обнулится в {t}', { t: hm });
  } else res.textContent = '';
}
function renderLimits(l){
  if (!l) return;
  limWin(l.five, 'limS', false); limWin(l.week, 'limW', true);
  const t = new Date(l.at); $('limUpd').textContent = tt('на {t}', { t: t.toTimeString().slice(0, 5) });
}
window.si.limitsGet().then(renderLimits);
window.si.onLimits(renderLimits);

/* ---------- our chats: list and continue ---------- */
function whenText(ms){
  const d = new Date(ms), now = new Date();
  const hm = d.toLocaleTimeString(SI_I18N.locale(), { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return tt('сегодня {t}', { t: hm });
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return tt('вчера {t}', { t: hm });
  return d.toLocaleDateString(SI_I18N.locale(), { day: 'numeric', month: 'short' }) + ' ' + hm;
}
function folderName(p){
  if (!p) return '';
  if (/scratch-workspaces/i.test(p)) return tt('без папки');
  return p.split('\\').filter(Boolean).pop() || p;
}
async function loadChats(){
  const q = ($('chatSearch') || {}).value || '';
  const list = await window.si.chats(q);
  const ul = $('chats'); ul.innerHTML = '';
  if (!list.length){ ul.innerHTML = '<li class="none">' + (q ? tt('ничего не найдено') : tt('чатов пока нет')) + '</li>'; return; }
  for (const c of list){
    const li = document.createElement('li'); if (c.current) li.classList.add('cur');
    li.title = c.title + '\n' + (c.cwd || '') + '\n' + (c.src === 'claude' ? tt('из приложения Claude') : tt('из GSAssistantSI'));
    const t = document.createElement('span'); t.className = 't'; t.textContent = c.title;
    const m = document.createElement('span'); m.className = 'm';
    const src = document.createElement('b'); src.textContent = c.src === 'claude' ? 'Claude' : tt('здесь'); if (c.src === 'claude') src.className = 'cl';
    m.append(src, ' · ' + whenText(c.mtime) + ' · ' + folderName(c.cwd));
    const act = document.createElement('span'); act.className = 'act';
    const aArch = document.createElement('button'); aArch.className = 'ab'; aArch.textContent = '⊟'; aArch.title = tt('В архив');
    const aDel = document.createElement('button'); aDel.className = 'ab del'; aDel.textContent = '✕'; aDel.title = tt('Удалить');
    aArch.onclick = e => { e.stopPropagation(); archiveChat(c.id); };
    aDel.onclick = e => { e.stopPropagation(); confirmDelete(li, c); };
    act.append(aArch, aDel);
    li.append(t, m, act); li.onclick = () => openChat(c.id);
    ul.appendChild(li);
  }
}
function confirmDelete(li, c){
  li.onclick = null; li.innerHTML = '';
  const q = document.createElement('span'); q.className = 't'; q.textContent = tt('Удалить навсегда?');
  const act = document.createElement('span'); act.className = 'act'; act.style.display = 'flex';
  const yes = document.createElement('button'); yes.className = 'ab del'; yes.textContent = tt('да');
  const no = document.createElement('button'); no.className = 'ab'; no.textContent = tt('нет');
  yes.onclick = e => { e.stopPropagation(); deleteChat(c.id); };
  no.onclick = e => { e.stopPropagation(); loadChats(); };
  act.append(yes, no); li.append(q, act);
}
async function deleteChat(id){
  const r = await window.si.deleteChat(id);
  termLine(r.ok ? tt('<span class="w">  чат удалён</span>') : '<span class="e">  ' + esc(r.error) + '</span>');
  loadChats();
}
async function archiveChat(id){
  const r = await window.si.archiveChat(id);
  termLine(r.ok ? tt('<span class="d">  чат в архиве</span>') : '<span class="e">  ' + esc(r.error) + '</span>');
  loadChats();
}
async function openChat(id, follow){
  if (S.busy){ bubble('err', tt('ОШИБКА'), tt('Claude ещё отвечает — дождитесь или нажмите «Стоп».')); return; }
  const r = await window.si.openChat(id, follow);
  if (!r.ok){ bubble('err', tt('ОШИБКА'), esc(r.error)); return; }
  await newChatView(r.cwd);
  S.seedWord = '…'; setTopicStatus();
  topicLine(PALETTE[0], r.src === 'claude' ? tt('продолжение · {t} (из приложения Claude)', { t: r.title }) : tt('продолжение · {t}', { t: r.title }));
  if (r.total > r.msgs.length) topicLine('#5d7a93', tt('показаны последние {n} из {total} сообщений', { n: r.msgs.length, total: r.total }));
  for (const m of r.msgs){
    if (m.who === 'files'){ for (const x of m.files) fileCard(x.path, x.kind); continue; }
    if (m.who === 'art'){ artCard(m, true); continue; }
    bubble(m.who === 'me' ? 'me' : 'ai', m.who === 'me' ? tt('ВЫ') : 'CLAUDE', m.who === 'me' ? esc(m.text) : md(m.text));
  }
  cardsEnd();
  termLine(tt('<span class="d">  продолжаем чат «{t}»</span>', { t: esc(r.title) }));
  if (Array.isArray(r.topics)) for (const tp of r.topics) seedTopic(tp.key, tp.name, tp.leaves);
  if (r.topics && r.topics.length > 1) termLine(tt('<span class="d">  в дереве — {n} темы этого чата; колёсиком над деревом выбираете, по какой пишете</span>', { n: r.topics.length }));
  if (r.work) setWork(r.work, tt('папка этого чата'));
  S.live = !!r.live; S.phone = !!r.onPhone; setPhoneBtn();
  if (S.phone){
    termLine(tt('<span class="ok">  📱 эта беседа сейчас на телефоне — смотрим вживую · вернуть — «💻 Вернуть сюда»</span>'));
    setMode('idle', tt('беседа на телефоне — смотрим вживую'));
  } else if (S.live){
    termLine(tt('<span class="ok">  ● вживую: всё, что происходит в этом чате в приложении Claude, сразу появляется здесь</span>'));
    termLine(tt('<span class="d">  если написать здесь — чат продолжится в программе как копия (в приложении Claude этих сообщений не будет)</span>'));
    setMode('idle', tt('вживую из приложения Claude'));
  }
  if (follow) termLine(tt('<span class="ok">  ↪ окно само перешло на активный чат — всё новое в нём видно здесь сразу</span>'));
  loadChats(); field.focus();
}
// the program is told that another chat is being written right now (phone, Claude app) → switch to it,
// but never while the user is typing, Claude/free model is working here, or «Разрешить?» is open
window.si.onFollow(({ id }) => {
  if (S.busy || S.localBusy || field.value.trim() || !$('perm').hidden) return;
  openChat(id, true);
});
setInterval(() => { if (!S.busy) loadChats(); }, 10000);

/* ---------- live view: what happens in the Claude app shows up here at once ---------- */
let mirrorIdle = null;
window.si.onMirror(ev => {
  if (!S.live) return;
  if (ev.type === 'user'){
    if (ev._text) bubble('me', S.phone ? tt('ВЫ · с телефона') : tt('ВЫ · в приложении Claude'), esc(ev._text));
    const c = ev.message && ev.message.content;
    if (Array.isArray(c)) for (const x of c) if (x.type === 'tool_result') handleResult(x);
    setMode('think', tt('Claude в приложении думает'));
  } else if (ev.type === 'assistant'){
    if (ev.message && ev.message.model && ev.message.model !== S.model){ S.model = ev.message.model; renderTokens(); }
    for (const b of (ev.message && ev.message.content) || []){
      if (b.type === 'text' && b.text && b.text.trim()) claudeSay(b.text);
      else if (b.type === 'tool_use') handleTool(b);
    }
    const t = topicOf(S.active); if (t){ t.leaves.push({ grow: 0 }); t.pulse = 1; }
  }
  clearTimeout(mirrorIdle);
  mirrorIdle = setTimeout(() => { if (S.live && !S.busy){ setMode('idle', S.phone ? tt('беседа на телефоне — смотрим вживую') : tt('вживую из приложения Claude')); touch(null); } }, 6000);
});

/* ---------- system ---------- */
function meter(id, v, label){
  $('m' + id).style.width = (v * 100) + '%'; $('v' + id).textContent = label || Math.round(v * 100) + '%';
  $('m' + id).style.background = v > .8 ? 'var(--err)' : v > .6 ? 'var(--str)' : 'var(--accent)';
}
window.si.onSys(s => {
  meter('Cpu', s.cpu); meter('Ram', s.ram);
  if (s.disk) meter('Disk', s.disk.used);
  // подпись диска = буква диска папки проектов (а не жёсткое «Диск S:»)
  if (s.diskLabel && $('diskLbl')) $('diskLbl').textContent = tt('Диск {d}', { d: s.diskLabel });
});

/* ---------- neural-net canvas: вход (темы) → скрытые слои → выход ---------- */
const tree = $('tree'), tctx = tree.getContext('2d');
let W = 0, H = 0;
let fitD = 1;
function fit(){
  const d = devicePixelRatio || 1; W = tree.clientWidth; H = tree.clientHeight; fitD = d;
  tree.width = W * d; tree.height = H * d; tctx.setTransform(d, 0, 0, d, 0, 0);
}
// wipe the WHOLE canvas (not just the size we remembered) and reset any drawing state left from the last frame
function wipe(cv, ctx, d){
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.shadowBlur = 0;
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(d, 0, 0, d, 0, 0);
}
tree.addEventListener('contextrestored', fit);
new ResizeObserver(fit).observe(tree);
function hexA(hex, a){ const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }

/* brain: many glowing points in a brain shape, a thin web between neighbours, lightning running through it */
// 3D brain volume: x front↔back (-1..1), y down (+), z left↔right
function inBrain(x, y, z){
  const az = Math.abs(z);
  const cer = x * x + ((y + .06) ** 2) / (.66 * .66) + (z * z) / (.62 * .62) <= 1 && y < .42 && !(az < .035 && y < .1);   // two hemispheres, groove on top
  const tem = ((x - .12) ** 2) / (.62 * .62) + ((y - .3) ** 2) / (.26 * .26) + ((az - .33) ** 2) / (.26 * .26) <= 1;      // temporal lobes
  const cbl = ((x + .6) ** 2) / (.3 * .3) + ((y - .42) ** 2) / (.2 * .2) + (z * z) / (.42 * .42) <= 1;                  // cerebellum
  const stem = Math.abs(x + .18) < .09 && az < .09 && y > .3 && y < .72;                                                 // brain stem
  return cer || tem || cbl || stem;
}
const BRAIN = (() => {
  const r = rng(424242), pts = [];
  let guard = 0;
  while (pts.length < 560 && guard++ < 80000){
    const x = r() * 2 - 1, y = r() * 1.5 - .75, z = r() * 1.3 - .65;
    if (inBrain(x, y, z)) pts.push({ x, y, z, tw: r() * 6.283, sz: .8 + r() * 1.2 });
  }
  // each point links to its nearest neighbours in 3D → a web
  const nb = pts.map(() => []), edges = [], seen = new Set();
  pts.forEach((p, i) => {
    const near = pts.map((q, j) => [j, (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2]).filter(a => a[0] !== i).sort((a, b) => a[1] - b[1]).slice(0, 4);
    for (const [j] of near){
      nb[i].push(j); nb[j].push(i);
      const k = i < j ? i + ':' + j : j + ':' + i;
      if (!seen.has(k)){ seen.add(k); edges.push([i, j]); }
    }
  });
  // spread-out points that carry the topics (farthest-point picking)
  const hubs = [Math.floor(pts.length / 2)];
  while (hubs.length < 16){
    let best = 0, bd = -1;
    pts.forEach((p, i) => { const m = Math.min(...hubs.map(h => (pts[h].x - p.x) ** 2 + (pts[h].y - p.y) ** 2 + (pts[h].z - p.z) ** 2)); if (m > bd){ bd = m; best = i; } });
    hubs.push(best);
  }
  const stars = []; for (let i = 0; i < 34; i++) stars.push(Math.floor(r() * pts.length));
  return { pts, nb, edges, hubs, stars };
})();
// rotation: turns slowly by itself; drag with the left mouse button to turn it by hand
const ROT = { a: .6, b: -.18, drag: null, idleAt: 0, justDragged: false };
let PROJ = [];
function project(){   // → per point [screen x, screen y, perspective scale, nearness 0..1]
  const s = Math.min(W / 2.3, H / 1.65), ca = Math.cos(ROT.a), sa = Math.sin(ROT.a), cb = Math.cos(ROT.b), sb = Math.sin(ROT.b);
  PROJ = BRAIN.pts.map(p => {
    const x1 = p.x * ca + p.z * sa, z1 = -p.x * sa + p.z * ca;
    const y2 = p.y * cb - z1 * sb, z2 = p.y * sb + z1 * cb;
    const f = 2.8 / (2.8 + z2);
    return [W / 2 + x1 * s * f, H * BRAIN_Y + y2 * s * f, f, Math.max(0, Math.min(1, (1 - z2) / 2))];
  });
  return PROJ;
}
// «Неон GSSI»: the brain stands a little higher, on a glowing gold pedestal (rings + a soft beam of light + rising sparks)
const BRAIN_Y = .42;
const SPARKS = Array.from({ length: 26 }, (_, i) => ({ x: Math.random() * 2 - 1, t: Math.random(), v: .12 + Math.random() * .18, s: .6 + Math.random() * 1.2 }));
function pedestal(c, busy){
  const s = Math.min(W / 2.3, H / 1.65), cx = W / 2, cy = Math.min(H - 16, H * BRAIN_Y + s * .78);
  const rx = s * .44, ry = rx * .2, pulse = .5 + .5 * Math.sin(brainClock * (busy ? 4 : 1.6));
  // beam of light up into the brain
  const top = H * BRAIN_Y - s * .1;
  const beam = c.createLinearGradient(0, cy, 0, top);
  beam.addColorStop(0, 'rgba(' + TC.ring + ',' + (.20 + .10 * pulse).toFixed(3) + ')'); beam.addColorStop(1, 'rgba(' + TC.ring + ',0)');
  c.fillStyle = beam; c.beginPath();
  c.moveTo(cx - rx * .55, cy); c.lineTo(cx - rx * .18, top); c.lineTo(cx + rx * .18, top); c.lineTo(cx + rx * .55, cy); c.closePath(); c.fill();
  // glow pool on the floor
  const pool = c.createRadialGradient(cx, cy, 0, cx, cy, rx * 1.3);
  pool.addColorStop(0, 'rgba(' + TC.ring + ',.30)'); pool.addColorStop(1, 'rgba(' + TC.ring + ',0)');
  c.save(); c.translate(cx, cy); c.scale(1, ry / rx); c.fillStyle = pool; c.beginPath(); c.arc(0, 0, rx * 1.3, 0, 6.283); c.fill(); c.restore();
  // rings
  c.save(); c.shadowColor = 'rgba(' + TC.ring + ',.9)'; c.shadowBlur = 12;
  [[1, .85], [.78, .55], [.56, .4], [.34, .7]].forEach(([k, a], n) => {
    c.strokeStyle = 'rgba(' + (n === 3 ? TC.ring2 : TC.ring) + ',' + (a * (.7 + .3 * pulse)).toFixed(3) + ')';
    c.lineWidth = n === 0 ? 2 : 1.2; c.beginPath(); c.ellipse(cx, cy, rx * k, ry * k, 0, 0, 6.283); c.stroke();
  });
  c.restore();
  // sparks rising from the pedestal
  for (const p of SPARKS){
    p.t += p.v / 60 * (busy ? 2.2 : 1); if (p.t > 1) { p.t = 0; p.x = Math.random() * 2 - 1; }
    const x = cx + p.x * rx * .5 * (1 - p.t * .6), y = cy - p.t * (cy - top);
    c.fillStyle = 'rgba(' + TC.ring2 + ',' + ((1 - p.t) * .8).toFixed(3) + ')';
    c.beginPath(); c.arc(x, y, p.s, 0, 6.283); c.fill();
  }
}
// two tilted rings around the brain (as in the user's mockup); the far half is drawn behind it, the near half in front
function orbits(c, front){
  const s = Math.min(W / 2.3, H / 1.65), cx = W / 2, cy = H * BRAIN_Y + s * .05, sp = S.busy ? .9 : .35;
  [[1.08, .26, -.12, 1], [1.22, .2, .1, -1]].forEach(([k, e, tilt, dir], n) => {
    const rx = s * k, ry = rx * e;
    c.save(); c.translate(cx, cy); c.rotate(tilt);
    c.strokeStyle = 'rgba(' + TC.ring + ',' + (front ? .55 : .22) + ')'; c.lineWidth = front ? 1.6 : 1;
    c.shadowColor = 'rgba(' + TC.ring + ',.8)'; c.shadowBlur = front ? 8 : 0;
    c.beginPath(); c.ellipse(0, 0, rx, ry, 0, front ? 0 : Math.PI, front ? Math.PI : 2 * Math.PI); c.stroke();
    const a = brainClock * sp * dir + n * 2.4, ax = Math.cos(a) * rx, ay = Math.sin(a) * ry;
    if ((ay > 0) === front){ c.shadowBlur = 24; c.fillStyle = 'rgba(' + TC.ring2 + ',.95)'; c.beginPath(); c.arc(ax, ay, 5, 0, 6.283); c.fill();   // user: bigger planets, with a highlight
      c.shadowBlur = 0; c.fillStyle = 'rgba(255,255,240,.9)'; c.beginPath(); c.arc(ax - 1.5, ay - 1.5, 1.9, 0, 6.283); c.fill(); }
    c.restore();
  });
}
function brainXY(i){ return PROJ[i] || [W / 2, H / 2, 1, .5]; }
function inputTopics(){ return S.topics.filter(t => t.key !== '_talk'); }
function topicHubs(){ return inputTopics().map((t, k) => ({ t, i: BRAIN.hubs[k % BRAIN.hubs.length] })); }
// mouse wheel zooms the net in/out around the cursor; double-click resets the view
const clampZoom = z => Math.max(.6, Math.min(4, z));
tree.addEventListener('wheel', e => {
  e.preventDefault();
  const rect = tree.getBoundingClientRect(), mx = e.clientX - rect.left, my = e.clientY - rect.top;
  const z = S.view.z, nz = clampZoom(z * (e.deltaY < 0 ? 1.12 : 1 / 1.12));
  S.view.x = mx - (mx - S.view.x) * (nz / z);
  S.view.y = my - (my - S.view.y) * (nz / z);
  S.view.z = nz;
}, { passive: false });
tree.addEventListener('dblclick', e => { e.preventDefault(); S.view = { z: 1, x: 0, y: 0 }; });
// hold the mouse wheel (middle button) and drag to move the net around
let pan = null;
tree.addEventListener('mousedown', e => {
  if (e.button !== 1) return;
  e.preventDefault();
  pan = { x: e.clientX, y: e.clientY, vx: S.view.x, vy: S.view.y };
  tree.style.cursor = 'grabbing';
});
window.addEventListener('mousemove', e => {
  if (!pan) return;
  S.view.x = pan.vx + (e.clientX - pan.x);
  S.view.y = pan.vy + (e.clientY - pan.y);
});
window.addEventListener('mouseup', e => { if (pan && e.button === 1){ pan = null; tree.style.cursor = ''; } });
tree.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
// hold the LEFT button and drag to turn the brain (a plain click still picks a topic)
tree.addEventListener('mousedown', e => {
  if (e.button !== 0) return;
  ROT.drag = { x: e.clientX, y: e.clientY, a: ROT.a, b: ROT.b, moved: false };
});
window.addEventListener('mousemove', e => {
  const d = ROT.drag; if (!d) return;
  const dx = e.clientX - d.x, dy = e.clientY - d.y;
  if (!d.moved && Math.hypot(dx, dy) > 4){ d.moved = true; tree.style.cursor = 'grabbing'; }
  if (d.moved){ ROT.a = d.a + dx * .01; ROT.b = Math.max(-1.2, Math.min(1.2, d.b + dy * .01)); }
});
window.addEventListener('mouseup', e => {
  const d = ROT.drag; if (!d || e.button !== 0) return;
  ROT.drag = null; ROT.idleAt = performance.now(); tree.style.cursor = '';
  if (d.moved) ROT.justDragged = true;
});
// a click picks the nearest input node (тема); the user then confirms it in the bar
function topicAt(sx, sy){
  const cx = (sx - S.view.x) / S.view.z, cy = (sy - S.view.y) / S.view.z;
  let best = null, bd = 1e9;
  for (const h of topicHubs()){
    if (h.t.grow < .05) continue;
    const [x, y] = brainXY(h.i), d = Math.hypot(x - cx, y - cy);
    if (d < 26 && d < bd){ bd = d; best = h.t; }
  }
  return best;
}
function hidePick(){ const bar = $('pickbar'); if (bar) bar.hidden = true; }
function showPick(t){
  const bar = $('pickbar'); if (!bar) return;
  $('pickName').textContent = t.name; $('pickName').style.color = t.color;
  bar.hidden = false;
}
function confirmPick(){
  const t = topicOf(S.pick); if (!t){ S.pick = null; hidePick(); return; }
  focusTopic(t.key); S.turnTopic = t.key; t.pulse = 1;
  const folder = PROJECTS + '\\' + t.key;
  window.si.pickFolder(folder).then(r => {
    if (r && r.ok){ S.work = r.work; $('stCwd').textContent = r.work; renderFolders(); }
  });
  topicLine(t.color, tt('пишем по теме · {name}', { name: t.name }));
  S.pick = null; hidePick();
}
tree.addEventListener('click', e => {
  if (ROT.justDragged){ ROT.justDragged = false; return; }   // that was a turn, not a click
  const rect = tree.getBoundingClientRect();
  const t = topicAt(e.clientX - rect.left, e.clientY - rect.top);
  if (t){ S.pick = t.key; t.pulse = 1; showPick(t); } else { S.pick = null; hidePick(); }
});
if ($('pickOk')) $('pickOk').onclick = confirmPick;
if ($('pickNo')) $('pickNo').onclick = () => { S.pick = null; hidePick(); };

let last = performance.now();
const approach = (v, target, rate, dt) => v + (target - v) * Math.min(1, rate * dt);
function frame(now){
  const dt = Math.min(50, now - last) / 1000; last = now;
  S.seed = approach(S.seed, S.seedWord ? 1 : 0, 3, dt);
  S.trunk = approach(S.trunk, S.trunkTarget, 2, dt);
  for (const t of S.topics){
    t.grow = approach(t.grow, S.trunk > .2 ? 1 : 0, 1.8, dt);
    t.pulse = Math.max(0, t.pulse - dt * .8);
  }
  // the brain turns slowly by itself (pauses while you turn it by hand, resumes 2.5 s later)
  if (!reduce && !ROT.drag && now - ROT.idleAt > 2500) ROT.a += dt * .22;
  // lightning: many bolts while Claude works, rare sparks at rest
  const rate = reduce ? 0 : (S.flow ? 16 : 1.6);
  if (Math.random() < dt * rate){
    const act = topicHubs().find(h => h.t.key === S.active);
    let i = (S.flow && act && Math.random() < .5) ? act.i : Math.floor(Math.random() * BRAIN.pts.length);
    const path = [i], len = 5 + Math.floor(Math.random() * (S.flow ? 10 : 5));
    for (let k = 0; k < len; k++){ const n = BRAIN.nb[i]; i = n[Math.floor(Math.random() * n.length)]; if (path.includes(i)) break; path.push(i); }
    const life = .14 + Math.random() * .3;
    S.particles.push({ path, life, max: life });
    if (act && path[0] === act.i) act.t.pulse = Math.max(act.t.pulse, .6);
  }
  for (const b of S.particles) b.life -= dt;
  S.particles = S.particles.filter(b => b.path && b.life > 0);
  if (!window.PULT) draw(); if (!window.PYR) teamDraw(dt); requestAnimationFrame(frame);   // pult.js and pyramid.js draw their own panels
}
// a jagged lightning line through the given points (re-jittered every frame → crackles)
function boltLine(c, pts, jit){
  c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
  for (let k = 1; k < pts.length; k++){
    const [ax, ay] = pts[k - 1], [bx, by] = pts[k], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    for (const f of [.33, .66]){ const o = (Math.random() - .5) * jit * L; c.lineTo(ax + dx * f + nx * o, ay + dy * f + ny * o); }
    c.lineTo(bx, by);
  }
}
// colours of the brain can be changed from CSS (variables on :root, «r,g,b»); defaults = «Золото GSSI»
const TC = { line: '246,196,106', dot: '255,236,190', g1: '255,248,228', g2: '242,179,76', g3: '224,140,40', ring: '242,179,76', ring2: '251,227,166', haze: '140,90,20', bolt: '242,179,76', bolt2: '255,250,235', hint: '251,227,166' };
let tcAt = 0;
function themeColors(){
  if (performance.now() - tcAt < 1000) return; tcAt = performance.now();
  const cs = getComputedStyle(document.documentElement);
  for (const k of Object.keys(TC)){ const v = cs.getPropertyValue('--brain-' + k).trim(); if (v) TC[k] = v; }
}
function glow(c, x, y, rad, a){
  const g = c.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, 'rgba(' + TC.g1 + ',' + a + ')'); g.addColorStop(.25, 'rgba(' + TC.g2 + ',' + (a * .7) + ')'); g.addColorStop(1, 'rgba(' + TC.g3 + ',0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, rad, 0, 6.283); c.fill();
}
let brainClock = 0;
function draw(){
  const c = tctx;
  // the panel may have changed size (window resized, GPU hiccup) without us noticing → re-measure, then wipe everything
  if (tree.clientWidth !== W || tree.clientHeight !== H || (devicePixelRatio || 1) !== fitD) fit();
  wipe(tree, c, fitD);
  brainClock += 1 / 60; themeColors();
  // deep blue haze behind the brain
  const bg = c.createRadialGradient(W / 2, H * BRAIN_Y, 0, W / 2, H * BRAIN_Y, Math.max(W, H) * .6);
  bg.addColorStop(0, 'rgba(' + TC.haze + ',.20)'); bg.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
  const fade = .45 + .55 * Math.min(1, Math.max(S.trunk, S.seed));
  c.save(); c.translate(S.view.x, S.view.y); c.scale(S.view.z, S.view.z);
  pedestal(c, S.busy);
  orbits(c, false);
  const P = project();
  // the web between neighbours: far links dim, near links bright (depth)
  for (const [lo, hi, al] of [[0, .4, .07], [.4, .7, .17], [.7, 1.01, .34]]){
    c.strokeStyle = 'rgba(' + TC.line + ',' + (al * fade).toFixed(3) + ')'; c.lineWidth = .8; c.beginPath();
    for (const [a, b] of BRAIN.edges){ const n = (P[a][3] + P[b][3]) / 2; if (n < lo || n >= hi) continue; c.moveTo(P[a][0], P[a][1]); c.lineTo(P[b][0], P[b][1]); }
    c.stroke();
  }
  // the points: nearer = bigger and brighter
  for (const [lo, hi, al] of [[0, .4, .35], [.4, .7, .7], [.7, 1.01, 1]]){
    c.fillStyle = 'rgba(' + TC.dot + ',' + (al * fade).toFixed(3) + ')'; c.beginPath();
    BRAIN.pts.forEach((p, i) => { const q = P[i]; if (q[3] < lo || q[3] >= hi) return; const r = p.sz * q[2]; c.moveTo(q[0] + r, q[1]); c.arc(q[0], q[1], r, 0, 6.283); });
    c.fill();
  }
  c.globalCompositeOperation = 'lighter';
  // twinkling flares
  for (const i of BRAIN.stars){ const q = P[i], a = (.5 + .5 * Math.sin(brainClock * 1.7 + BRAIN.pts[i].tw)) * .8 * fade * (.3 + .7 * q[3]); glow(c, q[0], q[1], 14 * q[2], a.toFixed(3)); }
  // lightning bolts
  for (const b of S.particles){
    if (Math.random() < .12) continue;   // flicker
    const a = Math.min(1, b.life / b.max * 1.6), pts = b.path.map(i => P[i]);
    c.shadowColor = 'rgb(' + TC.bolt + ')'; c.shadowBlur = 14;
    c.strokeStyle = 'rgba(' + TC.bolt + ',' + (.5 * a).toFixed(3) + ')'; c.lineWidth = 3; boltLine(c, pts, .35); c.stroke();
    c.shadowBlur = 6; c.strokeStyle = 'rgba(' + TC.bolt2 + ',' + (.95 * a).toFixed(3) + ')'; c.lineWidth = 1; boltLine(c, pts, .25); c.stroke();
    c.shadowBlur = 0;
    glow(c, pts[0][0], pts[0][1], 16, (.8 * a).toFixed(3));
    glow(c, pts[pts.length - 1][0], pts[pts.length - 1][1], 22, (.9 * a).toFixed(3));
  }
  // topics = bright stars with names (click to pick)
  for (const h of topicHubs()){
    const t = h.t; if (t.grow < .03) continue;
    const [x, y] = P[h.i], on = t.key === S.active, cand = t.key === S.pick;
    const rad = (10 + Math.min(16, t.leaves.length * .7)) * Math.min(1, t.grow) * (1 + t.pulse * .5);
    c.globalCompositeOperation = 'lighter';
    glow(c, x, y, rad * (on ? 1.6 : 1.2), on ? .95 : .6);
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = t.color; c.beginPath(); c.arc(x, y, 3.2, 0, 6.283); c.fill();
    if (on){ c.strokeStyle = t.color; c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, rad * .55 + 4, 0, 6.283); c.stroke(); }
    if (cand){ c.strokeStyle = t.color; c.lineWidth = 1.5; c.setLineDash([3, 3]); c.beginPath(); c.arc(x, y, rad * .55 + 9, 0, 6.283); c.stroke(); c.setLineDash([]); }
    if (t.grow > .6){
      c.font = (on ? '600 ' : '') + '10.5px "JetBrains Mono", monospace'; c.textAlign = 'left';
      const nm = t.name.length > 14 ? t.name.slice(0, 13) + '…' : t.name, w = c.measureText(nm).width;
      c.fillStyle = 'rgba(4,7,11,.75)'; c.fillRect(x + 8, y - 16, w + 8, 14);
      c.fillStyle = hexA(t.color, .98); c.fillText(nm, x + 12, y - 5);
    }
  }
  c.globalCompositeOperation = 'source-over';
  orbits(c, true);
  c.restore();
  if (!S.topics.length && S.seed < .01){
    c.fillStyle = 'rgba(' + TC.hint + ',.75)'; c.font = '10px "JetBrains Mono", monospace'; c.textAlign = 'center';
    c.fillText(tt('первое слово запустит сеть'), W / 2, H - 10); c.textAlign = 'left';
  }
}

/* ---------- team diagram: Claude on top, free models hang off the trunk, each with its task ---------- */
const LOCAL = [
  { model: 'gemma2:2b',        task: tt('черновик') },
  { model: 'llama3.2:3b',      task: tt('проверка') },
  { model: 'qwen2.5-coder:7b', task: tt('код') },
  { model: 'qwen2.5:7b',       task: tt('финальная проверка') },
];
// online helpers come from the main process (cloud.js); the switch decides which ones are shown
let cloudState = { mode: 'auto', list: [] };
// tools on this PC that work in any mode (graphics card, no internet): TripoSR picture → 3D
let toolsState = { triposr: false, antigravity: false };
const loadTools = () => window.si.toolsStatus().then(t => { toolsState = t || toolsState; }).catch(() => {});
loadTools(); setInterval(loadTools, 60000);

/* ---------- «СТОРОЖ» panel: what watchdog.js writes to data\watchdog.log (refreshed every 5 s) ---------- */
let wdSeen = '';
async function loadWatchdog(){
  let w; try { w = await window.si.watchdog(); } catch { return; }
  const st = $('wdState');
  const sec = w.pulse == null ? null : Math.round(w.pulse / 1000);
  st.className = w.up ? 'up' : 'down';
  st.textContent = w.up ? (sec != null ? tt('● следит · пульс {p} назад', { p: sec < 60 ? tt('{n} с', { n: sec }) : tt('{n} мин', { n: Math.round(sec / 60) }) }) : tt('● следит')) : tt('✕ не работает — программа поднимет его сама');
  const key = JSON.stringify(w.lines.slice(-1)) + w.lines.length;
  if (key === wdSeen) return; wdSeen = key;
  const box = $('wdLog'), atEnd = box.scrollHeight - box.scrollTop - box.clientHeight < 30;
  box.innerHTML = w.lines.length ? '' : tt('<div class="wdl dim">сторож ещё ничего не записал</div>');
  for (const l of w.lines){
    const d = document.createElement('div');
    d.className = 'wdl ' + (/🔴|💥|⚠️|💾|не работает|пропала|сбой/.test(l.text) ? 'bad' : /🟢|снова работает|включился/.test(l.text) ? 'ok' : '');
    d.innerHTML = '<time>' + l.time + '</time>' + esc(l.text);
    box.appendChild(d);
  }
  if (atEnd || !box.dataset.ready){ box.scrollTop = box.scrollHeight; box.dataset.ready = 1; }
}
$('wdLog').onclick = $('wdState').onclick = () => window.si.watchdogOpen();
loadWatchdog(); setInterval(loadWatchdog, 5000);
function roster(){
  const net = cloudState.list.map(h => ({ model: h.id, name: '☁ ' + h.label, task: h.task, cloud: true, ready: h.ready }));
  const tools = [{ model: 'local:triposr', name: '🧊 TripoSR', task: tt('картинка → 3D'), cloud: true, ready: !!toolsState.triposr },
    { model: 'Antigravity', name: '🛸 Antigravity', task: tt('код в проекте · Gemini'), cloud: true, ready: !!toolsState.antigravity }];
  // всё в одной пирамиде; галочки только включают/выключают ноутбук и онлайн
  const m = cloudState.mode, onNet = m !== 'offline', onLocal = m !== 'online';
  return LOCAL.map(r => ({ ...r, off: !onLocal })).concat(net.map(r => ({ ...r, off: !onNet })), tools);
}
// галочки Офлайн / Онлайн / Все → режим помощников (online | offline | all)
const modeParts = m => ({ online: m !== 'offline', offline: m !== 'online', all: m === 'all' || m === 'auto' });
async function setParts(part, checked){
  const p = modeParts(cloudState.mode);
  if (part === 'all'){ p.online = true; p.offline = checked; }   // «Все» — обе группы; сняли — остаётся онлайн
  else p[part] = checked;
  if (!p.online && !p.offline) p[part === 'online' ? 'offline' : 'online'] = true;   // хотя бы одна группа включена
  const m = p.online && p.offline ? 'all' : p.online ? 'online' : 'offline';
  showCloud(await window.si.cloudMode(m)); setTimeout(loadResponders, 4000);
}
function showCloud(st){
  cloudState = st;
  const parts = modeParts(st.mode);
  for (const b of document.querySelectorAll('#teamMode [data-part]')) b.checked = parts[b.dataset.part];
  for (const row of document.querySelectorAll('#keys .keyrow')){
    const ready = row.dataset.service === 'telegram' ? !!st.telegram : st.list.some(h => h.service === row.dataset.service && h.ready);
    row.querySelector('i').textContent = ready ? tt('✓ подключён') : tt('нет ключа');
    row.classList.toggle('ready', ready);
  }
}
for (const b of document.querySelectorAll('#teamMode [data-part]')) b.onchange = () => setParts(b.dataset.part, b.checked);
$('btnKeys').onclick = () => { $('keysMsg').textContent = ''; $('keys').hidden = false; };
const closeKeys = () => { $('keys').hidden = true; for (const i of document.querySelectorAll('#keys input')) i.value = ''; };
$('keysClose').onclick = closeKeys;
for (const row of document.querySelectorAll('#keys .keyrow')){
  row.querySelector('.get').onclick = () => window.si.openKeyPage(row.dataset.service);
  row.querySelector('.save').onclick = async () => {
    const values = {};
    for (const i of row.querySelectorAll('input')) values[i.dataset.field] = i.value;
    const r = await window.si.cloudKey(row.dataset.service, values);
    showCloud(r.status);
    $('keysMsg').textContent = r.ok ? (r.removed ? tt('Ключ убран.') : r.code ? tt('Бот подключён. Откройте его в Telegram, нажмите «Start» и отправьте код: {code}', { code: r.code }) : tt('Ключ сохранён.')) : tt('Не сохранено: {e}', { e: r.error });
    if (r.code) termLine(tt('<span class="w">  ✈️ код для Telegram-бота: {code} — отправьте его боту</span>', { code: esc(r.code) }));
    if (r.ok) for (const i of row.querySelectorAll('input')) i.value = '';
  };
}
window.si.cloudStatus().then(showCloud);
window.si.onTgNote(t => termLine('<span class="ok">  ' + esc(t) + '</span>'));
let installed = new Set();
let pullNow = null;   // { model, pct } of the helper being downloaded right now
window.si.onPullProgress(d => { pullNow = d; });
// a long chat is being compressed before the next answer
window.si.onCompact(ev => {
  if (ev.state === 'start') termLine(tt('<span class="w">  🗜 чат стал длинным — сжимаю его, чтобы экономить лимит (около минуты)…</span>'));
  else if (ev.state === 'done') termLine(tt('<span class="ok">  ✓ сжато: продолжаем в свежем чате с краткой выжимкой (старый чат остался в списке)</span>'));
  else termLine(tt('<span class="d">  сжать не получилось — продолжаем как есть</span>'));
});
// the program says which Claude it picked for this message and why
window.si.onModelPick(pm => {
  termLine(tt('<span class="d">  🧠 отвечает {m} — {why}</span>', { m: pm.model === 'opus' ? tt('Opus (сильнее)') : tt('Sonnet (экономнее)'), why: esc(pm.why || '') }));
});
// a running chain of helpers (Claude handed them a light task): who works now, who is done, back to Claude
let teamRun = null;
// for pyramid.js: the models, the mode of the check boxes, the helper working now
window.siTeam = { roster: () => roster(), mode: () => cloudState.mode, active: () => (teamRun && !teamRun.ended && teamRun.active) || '' };
window.si.onTeamChain(ev => {
  if (ev.state === 'step') teamFly(teamRun && teamRun.active || '@', ev.model, true);
  if (ev.state === 'end' && teamRun && teamRun.active) teamFly(teamRun.active, '@', true);
  if (ev.state === 'start'){
    teamRun = { chain: ev.chain || [], active: null, role: '', done: [], ended: false, endAt: 0 };
    termLine(tt('<span class="w">  🤝 Claude отдал задачу помощникам: {chain}</span>', { chain: esc((ev.chain || []).join(' → ')) }));
    setMode('think', tt('помощники работают'));
  } else if (ev.state === 'step' && teamRun){
    if (teamRun.active) teamRun.done.push(teamRun.active);
    teamRun.active = ev.model; teamRun.role = ev.role;
    termLine('<span class="d">  ' + esc(ev.model) + ' ' + esc(ev.role) + '…</span>');
  } else if (ev.state === 'fail' && teamRun){
    teamRun.active = null;
    termLine('<span class="e">  ' + esc(ev.model) + ': ' + esc(ev.why || tt('не ответил')) + '</span>');
  } else if (ev.state === 'end' && teamRun){
    if (teamRun.active) teamRun.done.push(teamRun.active);
    teamRun.active = null; teamRun.ended = true; teamRun.endAt = performance.now();
    termLine(ev.failed ? tt('<span class="d">  ↩ помощники не справились — Claude сделает сам</span>') : tt('<span class="ok">  ↩ ответ помощников вернулся к Claude — он проверяет</span>'));
    setMode('think', tt('Claude проверяет работу помощников'));
    setTimeout(() => { if (teamRun && teamRun.ended) teamRun = null; }, 6000);
    if (ev.helped && $('tokHelped')) $('tokHelped').textContent = fmt(ev.helped);
  }
});
const isInstalled = m => installed.has(m) || installed.has(m + ':latest');
const team = $('team'), teamCtx = team ? team.getContext('2d') : null;
let TW = 0, TH = 0, teamClock = 0;
function teamFit(){
  if (!team) return;
  const d = devicePixelRatio || 1; TW = team.clientWidth; TH = team.clientHeight;
  team.width = TW * d; team.height = TH * d; teamCtx.setTransform(d, 0, 0, d, 0, 0);
}
if (team) new ResizeObserver(teamFit).observe(team);
function roundRect(c, x, y, w, h, r){
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
/* «КОМАНДА МОДЕЛЕЙ» — сеть, все связаны со всеми.
   У каждой модели свой цвет; сигнал горит цветом той модели, К КОТОРОЙ летит. Наверху — Ассистент (оранжевый). */
const TEAM_APEX = { model: '@', name: tt('Ассистент'), c: '#ff7a1a' };
const TEAM_COLORS = [
  [/antigravity/i, '#b17cff'], [/gpt-oss/i, '#ff4d6d'], [/gemini/i, '#4c8dff'], [/groq:qwen/i, '#ff6fd8'],
  [/cloudflare|flux/i, '#ffd23f'], [/triposr/i, '#2ee6c5'], [/coder/i, '#c6f04a'], [/qwen2\.5:7b/i, '#6be36b'],
  [/llama/i, '#5fd3ff'], [/gemma/i, '#e6e1ff'],
];
const TEAM_SPARE = ['#ff9f7a', '#9effa8', '#7ab8ff', '#ffb3f0', '#f0e68c'];
const teamColor = (id, i) => (TEAM_COLORS.find(([re]) => re.test(id)) || [0, TEAM_SPARE[i % TEAM_SPARE.length]])[1];
const teamRgba = (hex, a) => { const v = parseInt(hex.slice(1), 16); return 'rgba(' + (v >> 16) + ',' + ((v >> 8) & 255) + ',' + (v & 255) + ',' + a + ')'; };
const teamFlights = [], teamGlow = {};
let teamIdleAt = 3;
function teamFly(from, to, real){ teamFlights.push({ a: from, b: to, s: teamClock, d: real ? .9 : 1.1, real }); }
/* СФЕРА-СЕТЬ 3D: Ассистент в центре, модели на прозрачной
   светящейся сфере, все связаны яркими линиями с искрами; крутится сама, мышью — вращать (пауза 2.5 с после). */
const TROT = { a: .4, b: .32, drag: null, pause: 0 };
// пользователь: все модели золотые (как программа), Ассистент — красно-оранжевый, работающий сейчас агент горит ЗЕЛЁНЫМ
// (сигнал к нему тоже зелёный). Прежние «свои цвета» — TEAM_COLORS/teamColor, больше не используются.
const TEAM_GOLD = '#ffc45a', TEAM_WORK = '#3ee68f';
if (team){
  team.style.cursor = 'grab';
  team.addEventListener('pointerdown', e => { TROT.drag = [e.clientX, e.clientY]; team.setPointerCapture(e.pointerId); team.style.cursor = 'grabbing'; });
  team.addEventListener('pointermove', e => { if (!TROT.drag) return; TROT.a += (e.clientX - TROT.drag[0]) * .01; TROT.b = Math.max(-1.2, Math.min(1.2, TROT.b + (e.clientY - TROT.drag[1]) * .01)); TROT.drag = [e.clientX, e.clientY]; TROT.pause = 2.5; });
  team.addEventListener('pointerup', () => { TROT.drag = null; team.style.cursor = 'grab'; });
}
function teamProj(p){
  const ca = Math.cos(TROT.a), sa = Math.sin(TROT.a), cb = Math.cos(TROT.b), sb = Math.sin(TROT.b);
  const x = p[0] * ca - p[2] * sa, z = p[0] * sa + p[2] * ca, y2 = p[1] * cb - z * sb, z2 = p[1] * sb + z * cb;
  const S = Math.min(TW, TH - 16) * .36, f = 3.4 / (3.4 + z2);
  return { x: TW / 2 + x * S * f, y: (TH - 16) / 2 + 4 + y2 * S * f, z: z2, f };
}
function teamNodes(){
  const list = roster().slice().reverse(), nodes = [{ ...TEAM_APEX, ...teamProj([0, 0, 0]) }], n = list.length;
  list.forEach((r, i) => {
    const on = !r.off && (r.cloud ? r.ready : isInstalled(r.model));
    const k = i + .5, y = 1 - 2 * k / n, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = k * 2.399963;   // golden spiral over the sphere
    nodes.push({ ...r, name: (r.name || r.model).replace(/^[^\wА-яЁё]+\s*/u, ''), c: teamRun && teamRun.active === r.model ? TEAM_WORK : TEAM_GOLD, on, ...teamProj([Math.cos(th) * rr * 1.15, y * 1.15, Math.sin(th) * rr * 1.15]) });
  });
  return nodes;
}
function teamGrid(c){
  c.globalCompositeOperation = 'lighter'; c.shadowColor = '#ffb028'; c.shadowBlur = 6; c.lineWidth = 1.1;
  const line = (pts, a) => { c.strokeStyle = 'rgba(255,176,40,' + a + ')'; c.beginPath(); pts.forEach((q, k) => k ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke(); };
  for (let lat = -2; lat <= 2; lat++){ const y = lat * .38, r = Math.sqrt(1.32 - y * y); line([...Array(49)].map((_, k) => { const a = k / 48 * Math.PI * 2; return teamProj([Math.cos(a) * r, y, Math.sin(a) * r]); }), lat === 0 ? .42 : .26); }
  for (let lo = 0; lo < 6; lo++){ const b = lo / 6 * Math.PI; line([...Array(49)].map((_, k) => { const a = k / 48 * Math.PI * 2; return teamProj([Math.cos(a) * Math.cos(b) * 1.15, Math.sin(a) * 1.15, Math.cos(a) * Math.sin(b) * 1.15]); }), .22); }
  c.shadowBlur = 0; c.globalCompositeOperation = 'source-over';
}
function teamDraw(dt){
  if (!teamCtx) return;
  if (team.clientWidth !== TW || team.clientHeight !== TH) teamFit();
  if (TW < 10 || TH < 10) return;
  teamClock += dt || 0;
  if (TROT.pause > 0) TROT.pause -= dt || 0; else if (!TROT.drag) TROT.a += (dt || 0) * .25;
  const c = teamCtx, N = teamNodes(), by = {}, t = teamClock; N.forEach(n => by[n.model] = n);
  wipe(team, c, devicePixelRatio || 1);
  const busy = !!(teamRun && !teamRun.ended), back = !!(teamRun && teamRun.ended && performance.now() - teamRun.endAt < 5000);
  // idle: random relays between ready models, so the web stays alive
  if (!teamRun && teamClock > teamIdleAt){
    const ready = N.filter(n => n.model !== '@' && n.on);
    if (ready.length){
      let prev = '@', at = teamClock;
      const hops = 1 + Math.floor(Math.random() * 2), pool = ready.slice();
      for (let h = 0; h < hops && pool.length; h++){ const n = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; teamFlights.push({ a: prev, b: n.model, s: at, d: 1.1 }); prev = n.model; at += 1.15; }
      teamFlights.push({ a: prev, b: '@', s: at, d: 1.1 });
    }
    teamIdleAt = teamClock + 4 + Math.random() * 3;
  }
  teamGrid(c);
  // the web: bright links in both models' colours, a spark running along every live one
  c.globalCompositeOperation = 'lighter';
  for (let a = 0; a < N.length; a++) for (let b = a + 1; b < N.length; b++){
    const A = N[a], B = N[b], depth = (2 - (A.z + B.z) / 2) / 3, k = (A.on !== false && B.on !== false) ? 1 : .35;
    const al = (.42 + .12 * Math.sin(t * 1.6 + a * 1.3 + b)) * depth * k, g = c.createLinearGradient(A.x, A.y, B.x, B.y);
    g.addColorStop(0, teamRgba(A.c, al)); g.addColorStop(1, teamRgba(B.c, al));
    c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.strokeStyle = g; c.lineWidth = a === 0 ? 1.6 : 1.1; c.stroke();
    if (k === 1){ const q = (t * .45 + (a * 7 + b * 3) * .13) % 1; c.fillStyle = teamRgba(q < .5 ? A.c : B.c, .8 * depth); c.beginPath(); c.arc(A.x + (B.x - A.x) * q, A.y + (B.y - A.y) * q, 1.6, 0, 6.283); c.fill(); }
  }
  c.globalCompositeOperation = 'source-over';
  // signals: colour of the model they fly TO
  for (let i = teamFlights.length - 1; i >= 0; i--){
    const f = teamFlights[i], A = by[f.a], B = by[f.b], k = (teamClock - f.s) / f.d;
    if (!A || !B){ teamFlights.splice(i, 1); continue; }
    if (k < 0) continue;
    if (k >= 1){ teamGlow[f.b] = f.real ? 1 : .55; teamFlights.splice(i, 1); continue; }
    if (busy && !f.real) continue;
    const al = f.real ? 1 : .6, col = B.c, e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
    const x = A.x + (B.x - A.x) * e, y = A.y + (B.y - A.y) * e, k0 = Math.max(0, e - .22), tx = A.x + (B.x - A.x) * k0, ty = A.y + (B.y - A.y) * k0;
    teamGlow[f.a] = Math.max(teamGlow[f.a] || 0, .5 * al);
    c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.strokeStyle = teamRgba(col, .3 * al); c.lineWidth = 1.4; c.stroke();
    const tg = c.createLinearGradient(tx, ty, x, y); tg.addColorStop(0, teamRgba(col, 0)); tg.addColorStop(1, teamRgba(col, .95 * al));
    c.beginPath(); c.moveTo(tx, ty); c.lineTo(x, y); c.strokeStyle = tg; c.lineWidth = 2.6; c.lineCap = 'round'; c.stroke();
    const hg = c.createRadialGradient(x, y, 0, x, y, 15); hg.addColorStop(0, teamRgba('#ffffff', al)); hg.addColorStop(.25, teamRgba(col, al)); hg.addColorStop(1, teamRgba(col, 0));
    c.fillStyle = hg; c.beginPath(); c.arc(x, y, 15, 0, 6.283); c.fill();
  }
  // models: far ones first, shiny balls, farther = dimmer and smaller
  const fade = Math.min(1, (dt || .016) * 1.3);
  N.slice().sort((u, v) => v.z - u.z).forEach(p => {
    const apex = p.model === '@', act = !!(teamRun && teamRun.active === p.model), on = apex || p.on, r = (apex ? 12 : 6.5) * p.f;
    const depth = apex ? 1 : Math.max(.35, Math.min(1, (1.6 - p.z) / 2.2));
    let gl = teamGlow[p.model] || 0; if (act) gl = .7 + .3 * Math.sin(teamClock * 8); if (apex && back) gl = .7 + .3 * Math.sin(teamClock * 9);
    teamGlow[p.model] = Math.max(0, (teamGlow[p.model] || 0) - fade);
    if (apex){ const pr = r * (3 + .4 * Math.sin(t * 2) + gl), hg = c.createRadialGradient(p.x, p.y, 0, p.x, p.y, pr); hg.addColorStop(0, 'rgba(255,122,26,.55)'); hg.addColorStop(1, 'rgba(255,122,26,0)'); c.fillStyle = hg; c.beginPath(); c.arc(p.x, p.y, pr, 0, 6.283); c.fill(); }
    if (gl > .05){ c.beginPath(); c.arc(p.x, p.y, r + 5 + gl * 9, 0, 6.283); c.fillStyle = teamRgba(p.c, .22 * gl); c.fill(); }
    const bg = c.createRadialGradient(p.x - r * .35, p.y - r * .35, r * .1, p.x, p.y, r);
    bg.addColorStop(0, on ? '#ffffff' : teamRgba(p.c, .5)); bg.addColorStop(.35, teamRgba(p.c, on ? (apex ? 1 : .55 + .45 * gl) : .25)); bg.addColorStop(1, teamRgba(p.c, on ? .25 : .06));
    c.globalAlpha = depth; c.fillStyle = bg; c.shadowColor = p.c; c.shadowBlur = on ? (apex ? 22 : 6 + gl * 16) : 0;
    c.beginPath(); c.arc(p.x, p.y, r, 0, 6.283); c.fill(); c.shadowBlur = 0;
    c.textAlign = 'center'; c.fillStyle = teamRgba(p.c, on ? 1 : .45);
    c.font = (apex ? '700 12px' : '600 9.5px') + ' "JetBrains Mono", monospace';
    const lw = c.measureText(p.name).width / 2 + 4, lx = Math.max(lw, Math.min(TW - lw, p.x)), ny = p.y - r - 5;
    c.fillText(p.name, lx, ny);
    let sub = '';
    if (apex) sub = back ? tt('проверяет') : busy ? tt('отдал задачу') : tt('главный');
    else if (act) sub = '⟳ ' + teamRun.role;
    else if (busy && teamRun.done.includes(p.model)) sub = tt('✓ готово');
    else if (!on) sub = p.off ? tt('выключен') : p.cloud ? tt('нет ключа') : pullNow && pullNow.model === p.model ? tt('качается {pct}%', { pct: pullNow.pct }) : tt('в очереди');
    if (sub){ c.font = '8.5px "JetBrains Mono", monospace'; c.fillStyle = apex || act ? teamRgba(p.c, .9) : 'rgba(160,170,190,.7)'; const sw = c.measureText(sub).width / 2 + 4; c.fillText(sub, Math.max(sw, Math.min(TW - sw, p.x)), p.y + r + 10); }
    c.globalAlpha = 1;
  });
  // who passes to whom right now
  if (teamRun){
    const path = ['@'].concat(teamRun.done, teamRun.active ? [teamRun.active] : [], teamRun.ended ? ['@'] : []);
    c.font = '600 10px "JetBrains Mono", monospace'; c.textAlign = 'left';
    let x = 8; const y = TH - 6;
    path.forEach((m, i) => {
      const n = by[m]; if (!n) return;
      if (i){ c.fillStyle = 'rgba(120,130,150,.8)'; c.fillText('→', x, y); x += c.measureText('→ ').width; }
      c.fillStyle = n.c; c.fillText(n.name, x, y); x += c.measureText(n.name + ' ').width;
    });
  }
}

/* ---------- start ---------- */
async function boot(){
  const info = await window.si.info();
  PROJECTS = info.projects; S.cwd = info.cwd; $('stCwd').textContent = tt('выберет Claude');
  const pre = $('bootText');
  const lines = ['GS·ASSISTANT·SI v0.2', tt('папка проектов ........ {n}', { n: projectList.length || 'ok' }),
                 tt('Claude Code ........... {s}', { s: info.claude ? tt('найден') : tt('НЕ НАЙДЕН') }), tt('счётчик токенов ....... ok'), '', tt('> готов')];
  await loadProjects(); loadChats(); loadResponders();
  lines[1] = tt('папка проектов ........ {n} шт.', { n: projectList.length });
  for (const l of lines){ for (const ch of l){ pre.textContent += ch; await sleep(reduce ? 0 : 9); } pre.textContent += '\n'; await sleep(reduce ? 0 : 110); }
  await sleep(300); $('boot').classList.add('gone');
  renderTokens(info.tokens); nextTip(); setMode('idle', tt('ждёт сообщение'));
  $('dot').className = 'dot'; $('stLink').textContent = info.claude ? 'Claude' : tt('Claude не найден');
  if (!info.claude) bubble('err', tt('НУЖЕН CLAUDE CODE'), tt('Для работы программе нужен <b>Claude Code</b> от Anthropic — установите его один раз:<br><br>')
    + tt('• Страница установки: <b>https://claude.com/claude-code</b><br>')
    + tt('• Или в PowerShell (если есть Node.js): <b>npm install -g @anthropic-ai/claude-code</b><br><br>')
    + tt('После установки перезапустите программу. Если Claude Code установлен, но не нашёлся — укажите путь к нему в <b>⚙ Настройках</b>.'));
  termLine(tt('<span class="d">  напишите, чем займёмся — Claude сам найдёт папку проекта или создаст новую · прошлые чаты — слева в «НАШИ ЧАТЫ»</span>'));
  field.focus();
  if (info.claude){ const st = await window.si.authStatus(); if (!st.loggedIn) loginHelp(); }
  if (info.firstRun) welcomeFirstRun();
}
// первый запуск бесплатной версии: короткое приветствие и путь к настройкам/ключам
function welcomeFirstRun(){
  bubble('ai', 'GSAssistantSI', tt('Добро пожаловать! Это ваш личный ИИ-помощник от <b>GSSI</b>. Чтобы начать:<br><br>')
    + tt('1. <b>Claude Code.</b> Программе нужен Claude Code от Anthropic. Если его нет — установите с <b>claude.com/claude-code</b> и войдите в свой аккаунт Claude. Путь можно указать в ⚙ Настройках.<br>')
    + tt('2. <b>Папка проектов</b> — ваши работы хранятся в «Документах». Поменять можно в <b>⚙ Настройках</b> вверху.<br>')
    + tt('3. <b>Бесплатные помощники</b> (по желанию) — добавьте ключи в «🔑 Ключи» справа, снизу под «Командой моделей»: Groq, Gemini, Cloudflare. Это бесплатно и экономит лимит.<br>')
    + tt('4. <b>Дополнительно</b> — модели на ноутбуке, 3D и браузер подключаются в ⚙ Настройках, когда захотите.<br><br>')
    + tt('Просто напишите, чем займёмся — я сам найду или создам папку проекта.'));
  try { window.si.setSettings({ seen: true }); } catch {}   // больше не первый запуск
}
window.siTestOpen = id => openChat(id);   // test door «open» (main.js testDoor)
fit(); teamFit(); requestAnimationFrame(frame); boot();
/* ---------- «как на картинке пользователя»: скрепка, приветствие в пустом чате, «Активность ИИ» под мозгом ---------- */
$('btnAttach').onclick = () => $('attachPick').click();
$('attachPick').onchange = e => { const f = [...(e.target.files || [])]; if (f.length) attachFiles(f); e.target.value = ''; };
{ const hello = $('hello'), upd = () => { hello.hidden = !!log.querySelector('.msg'); };
  new MutationObserver(upd).observe(log, { childList: true }); upd(); }
let aiCpu = 0, aiLevel = 0; const aiBars = Array(26).fill(0);
window.si.onSys(s => { aiCpu = s.cpu || 0; });
function aiTick(){
  const want = S.busy ? .86 + Math.random() * .13 : Math.min(.25, .03 + aiCpu * .25);
  aiLevel += (want - aiLevel) * .05;
  const pct = $('aiPct'); if (pct) pct.textContent = Math.round(aiLevel * 100) + '%';
  const cv = $('aiEq'); if (!cv) return requestAnimationFrame(aiTick);
  const d = devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)){ cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
  const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, w, h);
  const bw = w / aiBars.length;
  for (let i = 0; i < aiBars.length; i++){
    const t = (.15 + .85 * Math.random()) * aiLevel * (0.4 + .6 * Math.sin(i / aiBars.length * Math.PI));
    aiBars[i] += (t - aiBars[i]) * .25;
    const bh = Math.max(2, aiBars[i] * h);
    c.fillStyle = 'rgba(242,179,76,' + (.45 + aiBars[i] * .55) + ')';
    c.fillRect(i * bw + 1, h - bh, Math.max(1, bw - 2), bh);
  }
  requestAnimationFrame(aiTick);
}
requestAnimationFrame(aiTick);

})();
