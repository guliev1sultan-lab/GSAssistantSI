// «Сторож» GSAssistantSI.
// A separate small Electron process (no window): started at Windows logon (Startup shortcut SI-Watchdog.lnk)
// and by the program itself. Works even when the program window is closed.
//   - program window: opened / closed / crashed (crash → reopens it once)
//   - phone link (phone-server.ps1 / claude remote-control): up / down (down → starts it again)
//   - claude.exe: no working copy left (Claude Code updates itself)
//   - errors in data\debug.log, data\claude\daemon.log, data\phone-server.log
//   - drive S almost full
// — everything goes ONLY to data\watchdog.log
// (local time, Russian). Claude reads it when looking after the program.
// ЧИСТЫЙ NODE (без electron) — запускается через exe с ELECTRON_RUN_AS_NODE=1, чтобы работать и в упакованной версии.
const { spawn, execFile } = require('child_process');
const path = require('path');
const fs = require('fs');
const os = require('os');

const DIR = __dirname;
// program data lives in the user's own folder (same as main.js), not next to the program
const DATA = path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'GSAssistantSI');
const WD = path.join(DATA, 'watchdog');
const LOG = path.join(DATA, 'watchdog.log');
const STATE = path.join(DATA, 'window-state.json');   // written by main.js: {state:'open'|'closed', pid}
const WDJSON = path.join(DATA, 'watchdog.json');
const TEST = process.argv.includes('--test');          // one round of checks, print, exit
// путь к exe программы, чтобы её перезапускать (main.js передаёт SI_APP_EXE; иначе — этот же exe)
const APP_EXE = process.env.SI_APP_EXE || process.execPath;

fs.mkdirSync(WD, { recursive: true });
// один сторож: если уже есть живой и свежий (моложе 6 мин) — выходим
function anotherAlive(){ try { const w = JSON.parse(fs.readFileSync(WDJSON, 'utf8')); if (w.pid === process.pid) return false; process.kill(w.pid, 0); return Date.now() - Date.parse(w.at) < 6 * 60000; } catch (e) { return e && e.code === 'EPERM'; } }
if (!TEST && anotherAlive()) process.exit(0);

const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`; };
const log = s => { const l = stamp() + '  ' + s; if (TEST) return console.log(l); try { fs.appendFileSync(LOG, l + '\n'); } catch {} };
const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };
// interface language: journal lines are shown in the «Сторож» panel → written in the program's language
let I18N = null;
try { I18N = require('./app/i18n'); } catch { I18N = null; }
let langAt = 0;
function syncLang() {
  if (!I18N || Date.now() - langAt < 5000) return;
  langAt = Date.now();
  const st = readJson(path.join(DATA, 'settings.json'), {});
  if (st && st.lang) I18N.setLang(st.lang);
}
const tt = (s, v) => {
  syncLang();
  if (I18N) return I18N.tt(s, v);
  return v ? String(s).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? String(v[k]) : m)) : String(s);
};
const alive = pid => { if (!pid) return false; try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const sh = (cmd, ms = 30000) => new Promise(res => execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', cmd],
  { windowsHide: true, timeout: ms }, (e, out) => res(e ? null : String(out).trim())));

/* ---------- the journal ---------- */
const recent = new Map();   // the same error is written at most once per 30 min (with how many repeats were skipped)
const found = [];           // for --test
const report = { crashes: 0, errors: 0, startAt: Date.now() };   // счётчики для суточного отчёта
function alert(text, key) {
  if (text.startsWith('💥')) report.crashes++; else if (text.startsWith('🔴')) report.errors++;
  key = key || text.replace(/\d+/g, '#').slice(0, 120);
  const now = Date.now(), r = recent.get(key);
  if (r && now - r.at < 30 * 60000) { r.skipped++; return; }
  recent.set(key, { at: now, skipped: 0 });
  const more = r && r.skipped ? tt(' (за полчаса повторилось ещё {n} раз)', { n: r.skipped }) : '';
  log(text.replace(/\n/g, '\n                      ') + more);
  found.push(text);
}
// суточный отчёт: раз в 24 ч сторож пишет итог; можно выключить (настройка watchdogReport:false)
function dailyReport() {
  const settings = readJson(path.join(DATA, 'settings.json'), {});
  if (settings.watchdogReport === false) { report.crashes = 0; report.errors = 0; report.startAt = Date.now(); return; }
  const hrs = Math.round((Date.now() - report.startAt) / 3600000);
  const ok = report.crashes === 0 && report.errors === 0;
  log(tt('📋 Отчёт за сутки: сторож следил {hrs} ч. Падений программы: {crashes}, ошибок: {errors}. ', { hrs, crashes: report.crashes, errors: report.errors })
    + (ok ? tt('Всё работало спокойно 👍') : tt('Были сбои — подробности выше в журнале.')));
  report.crashes = 0; report.errors = 0; report.startAt = Date.now();
}

/* ---------- 1. program window ---------- */
let reopened = 0, lastSeen = '';
function checkProgram() {
  const st = readJson(STATE, null);
  const now = st ? st.state + ':' + st.pid : '';
  if (now !== lastSeen) {   // normal events too: opened / closed
    if (lastSeen && st && st.state === 'open' && alive(st.pid)) log(tt('🟢 Программа открыта (pid {pid})', { pid: st.pid }));
    if (lastSeen && st && st.state === 'closed') log(tt('⚪ Программа закрыта как обычно'));
    lastSeen = now;
  }
  if (!st || st.state !== 'open' || alive(st.pid)) return;
  lastSeen = 'crashed:' + st.pid;
  // was open, process is gone, no clean exit → crashed
  try { fs.writeFileSync(STATE, JSON.stringify({ state: 'crashed', pid: st.pid, at: new Date().toISOString() })); } catch {}
  const tail = errorsTail();
  if (Date.now() - reopened > 10 * 60000 && !TEST) {
    reopened = Date.now();
    spawn(APP_EXE, JSON.parse(process.env.SI_APP_ARGS || '[]'), { detached: true, stdio: 'ignore', windowsHide: false, env: cleanEnv() }).unref();
    alert(tt('💥 Программа GSAssistantSI упала — я открыл её снова.') + tail);
  } else alert(tt('💥 Программа GSAssistantSI упала второй раз за 10 минут — снова не открываю, нужно смотреть.') + tail);
}
function errorsTail() {
  try {
    const lines = fs.readFileSync(path.join(DATA, 'debug.log'), 'utf8').split('\n').filter(l => l && !/ console (info|1) /.test(l)).slice(-6);
    return '\n' + tt('Последнее в журнале:') + '\n' + lines.map(l => l.slice(11, 19) + ' ' + l.slice(25, 160)).join('\n');
  } catch { return ''; }
}
function cleanEnv() { const e = { ...process.env }; delete e.ELECTRON_RUN_AS_NODE; return e; }

/* ---------- 2. phone link ---------- */
let phoneDownSince = 0, phoneAlerted = false;
async function checkPhone() {
  const n = await sh(`@(Get-CimInstance Win32_Process -Filter "Name='claude.exe'" | Where-Object { $_.CommandLine -like '*remote-control*' }).Count`);
  if (n === null) return;   // CIM sometimes fails under load — try next time
  if (Number(n) > 0) {
    if (phoneDownSince) log(tt('📱 Связь с телефоном снова работает'));
    phoneDownSince = 0; phoneAlerted = false; return;
  }
  if (!phoneDownSince) { phoneDownSince = Date.now(); log(tt('📱 Связь с телефоном пропала — запускаю её снова')); }
  // phone-server.ps1 keeps one copy (mutex): if it is alive, the new one exits at once
  if (!TEST) spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', path.join(DIR, 'phone-server.ps1')],
    { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  // phone-server.ps1 itself waits up to 5 min between quick failures — alert only after 7 min down
  if (!phoneAlerted && Date.now() - phoneDownSince > 7 * 60000) {
    phoneAlerted = true;
    let tail = ''; try { tail = '\n' + fs.readFileSync(path.join(DATA, 'phone-server.log'), 'utf8').trim().split('\n').slice(-3).join('\n'); } catch {}
    alert(tt('📱 Связь с телефоном не работает уже 7 минут, сама не поднимается.') + tail, 'phone-down');
  }
  if (TEST) log('phone link: not running');
}

/* ---------- 3. claude.exe ---------- */
function checkClaude() {
  const APP = process.env.APPDATA || '', LOCAL = process.env.LOCALAPPDATA || '', home = os.homedir();
  const c = [path.join(APP, 'npm', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'),
    path.join(home, '.local', 'bin', 'claude.exe'), path.join(LOCAL, 'Programs', 'claude', 'claude.exe'),
    path.join(home, '.claude', 'local', 'claude.exe')];
  let onPath = false; try { onPath = !!require('child_process').execFileSync('where', ['claude.exe'], { windowsHide: true, timeout: 4000 }).toString().trim(); } catch {}
  if (!onPath && !c.some(f => { try { return fs.existsSync(f); } catch { return false; } })) alert(tt('⚠️ Claude Code не найден — установите его (claude.com/claude-code), иначе программа не сможет работать.'), 'no-claude');
}

/* ---------- 4. errors in the logs ---------- */
const LOGS = [
  { file: path.join(DATA, 'debug.log'), name: 'программа',
    bad: /console (error|3) |renderer gone|error=true|code=-?[1-9]|EPERM|ENOENT|EADDRINUSE|spawn \w+|uncaught|fatal|crash|exception|failed|не удалось/i,
    skip: /^\S+ (chat:result error=false|test:send|chat:send|DBG )|ollama|auto-pull|tg poll/i },
  { file: path.join(DATA, 'claude', 'daemon.log'), name: 'служба Claude',
    bad: /failed|EADDRINUSE|ENOENT|EPERM|was deleted|fatal|error/i, skip: /auth: scheduling/ },
];
const pos = new Map();
function checkLogs(first) {
  for (const L of LOGS) {
    let size = 0; try { size = fs.statSync(L.file).size; } catch { continue; }
    if (first || !pos.has(L.file)) { pos.set(L.file, size); continue; }   // old lines are not news
    let from = pos.get(L.file); if (size < from) from = 0;                // log was cleared
    if (size === from) continue;
    let text = '';
    try { const fd = fs.openSync(L.file, 'r'); const b = Buffer.alloc(Math.min(size - from, 512 * 1024)); fs.readSync(fd, b, 0, b.length, size - b.length); fs.closeSync(fd); text = b.toString('utf8'); } catch { continue; }
    pos.set(L.file, size);
    const hits = text.split('\n').filter(l => l && L.bad.test(l) && !(L.skip && L.skip.test(l)));
    for (const l of hits.slice(0, 5)) alert(tt('🔴 Ошибка ({name}):', { name: tt(L.name) }) + '\n' + l.replace(/^\S+T(\d\d:\d\d:\d\d)\.\d+Z/, '$1').replace(/^\[\S+?T(\d\d:\d\d:\d\d)\.\d+Z\]/, '$1').slice(0, 300),
      L.name + ':' + l.replace(/^\S+/, '').replace(/\d+/g, '#').slice(0, 100));
  }
}

/* ---------- 5. disk ---------- */
function checkDisk() {
  try { const s = fs.statfsSync(path.parse(DATA).root); const gb = s.bavail * s.bsize / 1e9; if (gb < 5) alert(tt('💾 На диске осталось мало места: {gb} ГБ.', { gb: gb.toFixed(1) }), 'disk'); } catch {}
}

/* ---------- loop ---------- */
async function round(first) {
  try { checkProgram(); } catch (e) { log('program check ' + e.message); }
  try { checkLogs(first); } catch (e) { log('logs check ' + e.message); }
}
async function slow() {
  try { checkClaude(); checkDisk(); } catch {}
  try { fs.writeFileSync(WDJSON, JSON.stringify({ pid: process.pid, at: new Date().toISOString() })); } catch {}
}

(async () => {
  if (TEST) {
    const st = readJson(STATE, null); log('test: window ' + JSON.stringify(st) + ' alive=' + (st ? alive(st.pid) : '-'));
    checkProgram();
    checkLogs(true); checkClaude(); checkDisk(); dailyReport();
    log('test: found ' + JSON.stringify(found));
    process.exit(0); return;
  }
  log(tt('🛡 Сторож включился (pid {pid})', { pid: process.pid }));
  await round(true); await slow();
  setInterval(() => round(false), 20000);
  setInterval(slow, 120000);
  setInterval(dailyReport, 24 * 60 * 60000);   // отчёт раз в сутки (если не выключен в настройках)
})();
process.on('uncaughtException', e => log('uncaught ' + (e && e.stack || e)));
process.on('unhandledRejection', e => log('unhandled ' + (e && e.message || e)));
