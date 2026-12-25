// Telegram bot.
// The program itself asks Telegram for new messages (long polling — no server, no open ports).
// Only ONE person may use the bot: whoever sends the pairing code shown in the program window (data\telegram.json → user).
// A message from the user is typed into the program's chat like the user would; Claude's answer goes back to Telegram.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { tt } = require('./app/i18n');

module.exports = function telegramBot({ dataDir, dbg, token, hooks }) {
  const CONF = path.join(dataDir, 'telegram.json');
  const UP = path.join(dataDir, 'uploads');
  const conf = () => { try { return JSON.parse(fs.readFileSync(CONF, 'utf8')); } catch { return {}; } };
  const save = c => fs.writeFileSync(CONF, JSON.stringify(c));
  let asks = [], pubSeq = 0; const pubs = new Map();   // артефакты с телефоном/почтой: выложить ли ссылкой — решает пользователь кнопкой
  let offset = 0, wait = null, typingT = null, stopped = false, files = [], caps = {}, links = [], turnStart = 0;
  // buttons always under the message field (user is not a programmer — no commands to remember)
  // the language may change while the program runs: labels are built at the moment of use; a pressed button matches in ANY language
  const B_RU = { chats: '📂 Чаты', fresh: '🆕 Новый чат', status: 'ℹ️ Что сейчас', stop: '⏹ Стоп' };
  const B = () => ({ chats: tt('📂 Чаты'), fresh: tt('🆕 Новый чат'), status: tt('ℹ️ Что сейчас'), stop: tt('⏹ Стоп') });
  const isB = (text, k) => text === B_RU[k] || text === tt(B_RU[k]) || Object.values(globalThis.SI_LOCALES || {}).some(L => L && L[B_RU[k]] === text);
  const KEYS = () => { const b = B(); return { reply_markup: { keyboard: [[{ text: b.chats }, { text: b.fresh }], [{ text: b.status }, { text: b.stop }]], resize_keyboard: true, is_persistent: true } }; };
  const ago = ms => { const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? tt('только что') : m < 60 ? tt('{m} мин назад', { m }) : m < 1440 ? tt('{h} ч назад', { h: Math.round(m / 60) }) : tt('{d} дн назад', { d: Math.round(m / 1440) }); };

  async function api(method, body, ms = 70000) {
    const t = token(); if (!t) throw new Error(tt('нет ключа бота'));
    const isForm = body instanceof FormData;
    const r = await fetch('https://api.telegram.org/bot' + t + '/' + method, {
      method: 'POST', signal: AbortSignal.timeout(ms),
      headers: isForm ? {} : { 'content-type': 'application/json' }, body: isForm ? body : JSON.stringify(body || {}) });
    const j = await r.json().catch(() => ({}));
    if (!j.ok) throw new Error(method + ' ' + r.status + ' ' + String(j.description || '').slice(0, 120));
    return j.result;
  }
  // plain text (no markup: Claude's answers may contain any symbols), split to Telegram's 4096 limit
  async function say(chat, text, extra) {
    text = String(text || '').trim() || tt('(пустой ответ)');
    const parts = [];
    while (text.length > 3900) { let cut = text.lastIndexOf('\n', 3900); if (cut < 2000) cut = 3900; parts.push(text.slice(0, cut)); text = text.slice(cut); }
    parts.push(text);
    for (let i = 0; i < parts.length; i++) {
      try { await api('sendMessage', { chat_id: chat, text: parts[i], ...(i === parts.length - 1 ? extra : {}) }, 20000); }
      catch (e) { dbg('tg send ' + e.message); }
    }
  }
  async function sendFile(chat, file) {
    try {
      const st = fs.statSync(file); if (st.size > 45 * 1024 * 1024) return say(chat, tt('📄 {file} (большой, лежит на компьютере)', { file }));
      const photo = /\.(png|jpe?g|webp)$/i.test(file) && st.size < 9 * 1024 * 1024;
      const video = /\.(mp4|mov|webm)$/i.test(file), anim = /\.gif$/i.test(file);
      const [field, method] = photo ? ['photo', 'sendPhoto'] : video ? ['video', 'sendVideo'] : anim ? ['animation', 'sendAnimation'] : ['document', 'sendDocument'];
      const fd = new FormData(); fd.append('chat_id', String(chat));
      fd.append(field, new Blob([fs.readFileSync(file)]), path.basename(file));
      if (video) fd.append('supports_streaming', 'true');
      fd.append('caption', caps[file] || file);
      try { await api(method, fd, 300000); }
      catch (e) {   // Telegram не берёт слишком длинные/большие фото — тогда файлом (без сжатия)
        if (!photo) throw e;
        dbg('tg photo → document: ' + e.message);
        const fd2 = new FormData(); fd2.append('chat_id', String(chat)); fd2.append('document', new Blob([fs.readFileSync(file)]), path.basename(file)); fd2.append('caption', caps[file] || file);
        await api('sendDocument', fd2, 300000);
      }
    } catch (e) { dbg('tg file ' + e.message); say(chat, '📄 ' + file); }
  }
  const typing = on => {
    clearInterval(typingT); typingT = null;
    if (on && wait) { const c = wait; const ping = () => api('sendChatAction', { chat_id: c, action: 'typing' }, 10000).catch(() => {}); ping(); typingT = setInterval(ping, 4500); }
  };
  async function download(fileId, name) {
    const f = await api('getFile', { file_id: fileId }, 20000);
    const r = await fetch('https://api.telegram.org/file/bot' + token() + '/' + f.file_path, { signal: AbortSignal.timeout(120000) });
    if (!r.ok) throw new Error(tt('скачать не вышло {status}', { status: r.status }));
    fs.mkdirSync(UP, { recursive: true });
    const ext = path.extname(name || f.file_path) || '.bin';
    const base = (name ? path.basename(name, ext).replace(/[^\wа-яё\- ]/gi, '_').slice(0, 40) + '-' : 'tg-') + Date.now();
    const out = path.join(UP, base + ext);
    fs.writeFileSync(out, Buffer.from(await r.arrayBuffer()));
    return out;
  }

  const HELP = () => tt('Пишите задачу — я передам её в программу GSAssistantSI, Claude ответит сюда. Картинки и видео, которые он сделает, придут следом.\n'
    + 'Можно прислать фото или файл (с подписью-задачей).\n\n'
    + '{chats} — выбрать, в каком чате писать\n{fresh} — начать новый чат\n{status} — что сейчас в программе\n{stop} — остановить Claude\n\n'
    + 'Если Claude спросит разрешение — ответьте кнопкой или словом «да».', B());
  async function showChats(chat) {
    const list = await hooks.chats();
    if (!list.length) return say(chat, tt('Чатов пока нет. Просто напишите задачу — начнётся новый.'), KEYS());
    const rows = list.map(c => [{ text: (c.current ? '✅ ' : '') + c.title.slice(0, 40) + (c.project ? ' · ' + c.project : '') + ' · ' + ago(c.mtime), callback_data: 'open:' + c.id }]);
    return say(chat, tt('Выберите чат — дальше пишите в него (✅ — открыт сейчас):'), { reply_markup: { inline_keyboard: rows } });
  }

  async function onMessage(m) {
    const chat = m.chat && m.chat.id; if (!chat || m.chat.type !== 'private') return;
    const c = conf();
    let text = String(m.text || m.caption || '').trim();
    if (!c.owner) {   // pairing: only the person who knows the code from the program window
      // closed bot: strangers get NO answer at all; the code lives 30 min; 5 wrong tries → that chat is ignored
      const tries = c.tries || {};
      if ((tries[chat] || 0) >= 5) return;
      if (c.code && Date.now() - (c.codeAt || 0) < 30 * 60000 && text.replace(/\D/g, '') === c.code) {
        save({ owner: chat }); dbg('tg paired ' + chat);
        hooks.note(tt('✈️ Telegram подключён — пишите боту'));
        return say(chat, tt('✅ Подключено! Теперь бот слушается только вас.\n\n{help}', { help: HELP() }), KEYS());
      }
      if (/\d{6}/.test(text)) { tries[chat] = (tries[chat] || 0) + 1; save({ ...c, tries }); dbg('tg wrong code from ' + chat); }
      return;   // silence: the bot looks dead to anyone else
    }
    if (chat !== c.owner) return;   // someone else found the bot — silence
    if (/^\/(start|help)\b/.test(text)) return say(chat, HELP(), KEYS());
    if (/^\/chats\b/.test(text) || isB(text, 'chats')) return showChats(chat);
    if (/^\/new\b/.test(text) || isB(text, 'fresh')) {
      if (wait || hooks.busy()) return say(chat, tt('⏳ Claude ещё отвечает. Сначала {stop} или дождитесь ответа.', { stop: B().stop }));
      await hooks.newChat(); return say(chat, tt('🆕 Новый чат. Пишите задачу.'), KEYS());
    }
    if (/^\/stop\b/.test(text) || isB(text, 'stop')) return say(chat, hooks.stop() ? tt('⏹ Остановил.') : tt('Claude сейчас ничего не делает.'), KEYS());
    if (/^\/status\b/.test(text) || isB(text, 'status')) return say(chat, await hooks.status(), KEYS());
    // voice: the voice message → text (Groq Whisper, key «groq») → typed into the program like a written message
    // пользователь: голосовое НЕ отправлять сразу — бот показывает текст с кнопками «✅ Отправить» / «✕ Не отправлять»
    if (m.voice || m.audio || m.video_note) {
      const v = m.voice || m.audio || m.video_note;
      if (v.file_size > 20 * 1024 * 1024) return say(chat, tt('Голосовое больше 20 МБ — Telegram не даёт боту его скачать.'));
      let heard = '';
      try { api('sendChatAction', { chat_id: chat, action: 'typing' }, 10000).catch(() => {}); const f = await download(v.file_id, m.voice ? 'voice.ogg' : m.video_note ? 'video_note.mp4' : (v.file_name || 'audio.mp3')); heard = await hooks.transcribe(f); try { fs.unlinkSync(f); } catch {} }
      catch (e) { return say(chat, tt('🎤 Не получилось разобрать голосовое: {error}\nНапишите текстом.', { error: e.message })); }
      if (!heard) return say(chat, tt('🎤 Ничего не расслышал — повторите или напишите текстом.'));
      const vid = ++voiceSeq; voices.set(vid, heard); if (voices.size > 20) voices.delete(voices.keys().next().value);
      return say(chat, tt('🎤 Услышал:\n\n{heard}\n\nОтправить это в программу? Если нужно поправить — скопируйте, исправьте и пришлите текстом.', { heard }),
        { reply_markup: { inline_keyboard: [[{ text: tt('✅ Отправить'), callback_data: 'voice:' + vid + ':1' }, { text: tt('✕ Не отправлять'), callback_data: 'voice:' + vid + ':0' }]] } });
    }
    if (wait || hooks.busy()) return say(chat, tt('⏳ Claude ещё отвечает на прошлое. Дождитесь ответа или отправьте /stop.'));
    let msg = text;
    try {
      if (m.photo && m.photo.length) msg += '\n📎 ' + await download(m.photo[m.photo.length - 1].file_id, '');
      else if (m.document) {
        if (m.document.file_size > 20 * 1024 * 1024) return say(chat, tt('Файл больше 20 МБ — Telegram не даёт боту его скачать.'));
        msg += '\n📎 ' + await download(m.document.file_id, m.document.file_name);
      }
    } catch (e) { return say(chat, tt('Не получилось взять файл: {error}', { error: e.message })); }
    msg = msg.trim(); if (!msg) return;
    return sendToProgram(chat, msg);
  }
  // «⏳ Работаю…» — одно сообщение, бот сам дописывает в него ход работы; в конце «✅ Готово за …»
  let prog = null;
  const elapsed = () => { const s = Math.round((Date.now() - turnStart) / 1000); return s < 60 ? tt('{s} с', { s }) : tt('{m} мин {s} с', { m: Math.floor(s / 60), s: s % 60 }); };
  const progText = head => head + (prog.lines.length ? '\n\n' + prog.lines.slice(-8).join('\n') + (prog.lines.length > 8 ? '\n' + tt('… и ещё {n} шагов раньше', { n: prog.lines.length - 8 }) : '') : '');
  function progStart(chat) {
    prog = { chat, id: null, lines: [], timer: null, sent: '' };
    const me = prog;
    me.ready = api('sendMessage', { chat_id: chat, text: tt('⏳ Работаю…') }, 15000).then(r => { me.id = r.message_id; }).catch(e => dbg('tg prog ' + e.message));
  }
  function progFlush(head) {
    const me = prog; if (!me) return Promise.resolve();
    clearTimeout(me.timer); me.timer = null;
    return me.ready.then(() => {
      const text = progText(head); if (!me.id || text === me.sent) return;
      me.sent = text;
      return api('editMessageText', { chat_id: me.chat, message_id: me.id, text }, 15000).catch(e => { if (!/not modified/.test(e.message)) dbg('tg prog ' + e.message); });
    });
  }
  async function progEnd(head) { if (!prog) return; const me = prog; await progFlush(head); if (prog === me) prog = null; }
  async function sendToProgram(chat, msg) {
    wait = chat; files = []; links = []; turnStart = Date.now(); typing(true); progStart(chat);
    const r = await hooks.send(msg);
    if (!r.ok) { wait = null; typing(false); progEnd(tt('⚠️ Не отправилось')); say(chat, '⚠️ ' + (r.error || tt('не отправилось'))); }
  }
  const voices = new Map(); let voiceSeq = 0;   // распознанные голосовые ждут «✅ Отправить»
  async function onCallback(q) {
    const c = conf(); if (!q.message || q.from.id !== c.owner) return;
    const [kind, id, yes] = String(q.data || '').split(':');
    const chat = q.message.chat.id;
    const done = (note, keepButtons) => {
      api('answerCallbackQuery', { callback_query_id: q.id, text: note }, 10000).catch(() => {});
      if (!keepButtons) api('editMessageReplyMarkup', { chat_id: chat, message_id: q.message.message_id, reply_markup: { inline_keyboard: [] } }, 10000).catch(() => {});
    };
    if (kind === 'perm') { const ok = hooks.answerPerm(Number(id), yes === '1'); return done(ok ? (yes === '1' ? tt('Разрешено') : tt('Запрещено')) : tt('Уже неактуально')); }
    if (kind === 'pub') {
      const a = pubs.get(Number(id)); if (!a) return done(tt('Уже неактуально'));
      pubs.delete(Number(id));
      if (yes !== '1') return done(tt('Не выкладываю'));
      done(tt('Выкладываю…'));
      try {
        const l = await hooks.publish(a.file, a.title), t = (d => { d = new Date(d); return tt('{date} в {time}', { date: String(d.getDate()).padStart(2,'0') + '.' + String(d.getMonth()+1).padStart(2,'0'), time: d.toTimeString().slice(0, 5) }); })(l.until);
        return say(chat, tt('✨ {title}\nСсылка работает до {t}, потом ссылка удалится сама.', { title: a.title, t }), { reply_markup: { inline_keyboard: [
          [{ text: tt('✨ Открыть'), web_app: { url: l.url } }], [{ text: tt('🌐 Открыть в браузере'), url: l.url }]] } });
      } catch (e) { return say(chat, tt('⚠️ Не вышло выложить: {error}', { error: e.message })); }
    }
    if (kind === 'voice') {
      const heard = voices.get(Number(id));
      if (!heard) return done(tt('Уже неактуально'));
      if (yes !== '1') { voices.delete(Number(id)); return done(tt('Не отправлено')); }
      if (wait || hooks.busy()) return done(tt('Claude ещё отвечает — подождите'), true);
      voices.delete(Number(id)); done(tt('Отправлено'));
      return sendToProgram(chat, heard);
    }
    if (kind === 'open') {
      if (wait || hooks.busy()) return done(tt('Claude ещё отвечает — подождите'), true);
      const r = await hooks.openChat(id);
      if (!r.ok) { done(tt('Не открылся'), true); return say(chat, '⚠️ ' + r.error); }
      done(tt('Открыт'));
      const last = (r.last || []).map(m => (m.me ? '👤 ' : '🤖 ') + m.text.slice(0, 700)).join('\n\n');
      return say(chat, tt('📂 Открыт чат «{title}»', { title: r.title }) + (r.phone ? '\n' + tt('📱 Он сейчас на телефоне в приложении Claude — писать в него здесь нельзя, пока не вернёте.') : '')
        + (last ? '\n\n' + tt('Последнее в нём:') + '\n\n' + last : '') + '\n\n' + tt('Пишите — продолжим этот чат.'), KEYS());
    }
    done('');
  }

  async function loop() {
    let failed = 0;
    while (!stopped) {
      if (!token()) { await new Promise(r => setTimeout(r, 15000)); continue; }
      try {
        const ups = await api('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query'] });
        failed = 0;
        for (const u of ups) {
          offset = u.update_id + 1;
          try { if (u.message) await onMessage(u.message); else if (u.callback_query) await onCallback(u.callback_query); }
          catch (e) { dbg('tg handle ' + e.message); }
        }
      } catch (e) {
        if (++failed <= 3 || failed % 30 === 0) dbg('tg poll ' + e.message);
        await new Promise(r => setTimeout(r, Math.min(60000, 5000 * failed)));
      }
    }
  }
  loop();

  return {
    // a new token was saved in the window: forget the old user, make a pairing code
    pair() { const code = String(crypto.randomInt(100000, 999999)); save({ code, codeAt: Date.now() }); offset = 0; return code; },
    unpair() { try { fs.unlinkSync(CONF); } catch {} },
    paired: () => !!conf().owner,
    // a phone session of Claude cannot send files, so it sends the user a file / screenshot through the bot
    async push(file, caption) { const o = conf().owner; if (!o) return false; if (caption) caps[file] = caption; await sendFile(o, file); delete caps[file]; return true; },
    driving: () => !!wait,
    // Claude wrote / made a file during the Telegram turn — sent after the answer
    link(url, title, until) { if (wait && url) links.push({ url, title, until }); },
    // without a caption (a path seen in a tool result) only files made/changed in THIS turn —
    // otherwise a folder listing sent every old picture/video on the disk
    file(p, cap) {
      if (!wait || !p || files.includes(p)) return;
      if (!cap) { try { if (fs.statSync(p).mtimeMs < turnStart - 5000) return; } catch { return; } }
      files.push(p); if (cap) caps[p] = cap;
    },
    // a step of the work (main.js tgStep) — added to «⏳ Работаю…», edits at most every 2.5 s
    progress(line) {
      if (!wait || !prog || !line || prog.lines[prog.lines.length - 1] === line) return;
      prog.lines.push(line);
      if (!prog.timer) prog.timer = setTimeout(() => progFlush(tt('⏳ Работаю… {time}', { time: elapsed() })), 2500);
    },
    async answer(text) {
      if (!wait) return; const chat = wait; wait = null; typing(false);
      await progEnd(tt('✅ Готово за {time}', { time: elapsed() }));
      await say(chat, text, KEYS());
      // pictures / videos Claude made with commands (Blender, ffmpeg…) and named in the answer — if they are new
      for (const m of String(text || '').matchAll(/[A-Z]:\\[^\n"'`<>|*?]+?\.(png|jpe?g|webp|gif|mp4|mov|webm|glb)\b/gi)) {
        try { if (!files.includes(m[0]) && fs.statSync(m[0]).mtimeMs >= turnStart - 5000) files.push(m[0]); } catch {}
      }
      const ok = files.filter(f => fs.existsSync(f));
      for (const f of ok.slice(0, 4)) await sendFile(chat, f);
      if (ok.length > 4) await say(chat, tt('📁 Ещё файлов: {n} — они лежат на компьютере. Напишите, какой прислать.', { n: ok.length - 4 }));
      files = []; caps = {};
      for (const l of links) {
        const t = (d => { d = new Date(d); return tt('{date} в {time}', { date: String(d.getDate()).padStart(2,'0') + '.' + String(d.getMonth()+1).padStart(2,'0'), time: d.toTimeString().slice(0, 5) }); })(l.until);
        await say(chat, tt('✨ {title}\nСсылка работает до {t}, потом ссылка удалится сама.', { title: l.title, t }), { reply_markup: { inline_keyboard: [
          [{ text: tt('✨ Открыть'), web_app: { url: l.url } }], [{ text: tt('🌐 Открыть в браузере'), url: l.url }]] } });
      }
      links = [];
      for (const a of asks) {
        await say(chat, tt('🔒 В артефакте «{title}» есть {what}, поэтому ссылку я сам не сделал.\nЕсли это просто телефон заведения — выложить ссылкой на сутки?', { title: a.title, what: a.what }), { reply_markup: { inline_keyboard: [[
          { text: tt('✅ Выложить'), callback_data: 'pub:' + a.id + ':1' }, { text: tt('✕ Не надо'), callback_data: 'pub:' + a.id + ':0' }]] } });
      }
      asks = [];
    },
    askPublish(file, title, what) { if (!wait) return; const id = ++pubSeq; pubs.set(id, { file, title }); asks.push({ id, title, what }); if (pubs.size > 20) pubs.delete(pubs.keys().next().value); },
    fail(msg) { if (!wait) return; const chat = wait; wait = null; typing(false); progEnd(tt('⚠️ Остановился через {time}', { time: elapsed() })); say(chat, '⚠️ ' + msg); },
    perm(id, tool, input) {
      if (!wait) return;
      const what = input && (input.command || input.file_path || input.description) || '';
      say(wait, tt('❓ Claude просит разрешение: {tool}', { tool }) + (what ? '\n' + String(what).slice(0, 600) : ''), { reply_markup: { inline_keyboard: [[
        { text: tt('✅ Разрешить'), callback_data: 'perm:' + id + ':1' }, { text: tt('⛔ Запретить'), callback_data: 'perm:' + id + ':0' }]] } });
    },
    stop() { stopped = true; typing(false); },
  };
};
