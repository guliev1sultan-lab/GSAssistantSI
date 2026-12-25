// Tiny MCP server (stdio) that Claude Code calls when it needs permission for a tool.
// It forwards the question to the GSAssistantSI window over a local HTTP call and returns the answer.
// Chats from the window get SI_PORT/SI_TOKEN in env (all tools). Any other chat on this PC (phone / Remote Control,
// background) gets this server from the global Claude config: it finds the running program through data\si-link.json
// and offers only the helpers and pictures — the program does the work.
const http = require('http'), fs = require('fs'), path = require('path');
const WINDOW = !!process.env.SI_PORT;
const LINK = path.join(__dirname, 'data', 'si-link.json');
function link() {
  if (WINDOW) return { port: Number(process.env.SI_PORT), token: process.env.SI_TOKEN };
  try { const j = JSON.parse(fs.readFileSync(LINK, 'utf8')); return { port: Number(j.port), token: j.token }; } catch { return { port: 0, token: '' }; }
}
const CLOSED = 'Программа GSAssistantSI на компьютере закрыта';

function ask(payload, route = '/ask') {
  return new Promise(resolve => {
    const { port: PORT, token: TOKEN } = link();
    if (!PORT) return resolve({ ok: false, behavior: 'deny', message: CLOSED });
    const body = JSON.stringify(payload);
    const req = http.request({ host: '127.0.0.1', port: PORT, path: route, method: 'POST',
      headers: { 'content-type': 'application/json', 'x-si-token': TOKEN, 'content-length': Buffer.byteLength(body) } }, res => {
      let out = ''; res.on('data', d => out += d);
      res.on('end', () => { try { resolve(JSON.parse(out)); } catch { resolve({ behavior: 'deny', message: 'Нет ответа от окна GSAssistantSI' }); } });
    });
    req.on('error', () => resolve({ ok: false, behavior: 'deny', message: CLOSED }));
    req.end(body);
  });
}

const write = msg => process.stdout.write(JSON.stringify(msg) + '\n');
let buf = '';
process.stdin.on('data', async d => {
  buf += d;
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
    if (!line) continue;
    let m; try { m = JSON.parse(line); } catch { continue; }
    if (m.method === 'initialize') {
      write({ jsonrpc: '2.0', id: m.id, result: { protocolVersion: m.params?.protocolVersion || '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'si', version: '1.0.0' } } });
    } else if (m.method === 'tools/list') {
      write({ jsonrpc: '2.0', id: m.id, result: { tools: [{
        name: 'approve', windowOnly: true,
        description: 'Asks the user in the GSAssistantSI window whether a tool may run.',
        inputSchema: { type: 'object', properties: { tool_name: { type: 'string' }, input: { type: 'object' }, tool_use_id: { type: 'string' } }, required: ['tool_name', 'input'] },
      }, {
        name: 'set_folder', windowOnly: true,
        description: 'Tell the GSAssistantSI window which project folder this conversation works in (an existing folder inside the user\'s projects folder that you found, or a new one you just created there). Call it as soon as the folder is chosen, and again if the topic moves to another project.',
        inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'Full path of the project folder (inside the user\'s projects folder)' }, reason: { type: 'string', description: 'Short words for the user, in Russian: why this folder (e.g. «продолжаем мультик», «новый проект»)' } }, required: ['path'] },
      }, {
        name: 'helpers',
        description: 'Give a LIGHT task to the user\'s free helper models: online ones (official free APIs) or local ones on the PC, depending on the user\'s switch. They cost no subscription limits. ' +
          'Never put passwords or keys into the task; set private:true if it contains personal or sensitive data, so it stays on the computer. ' +
          'They work as a chain: the lightest helper does the task, each next (stronger) helper checks and improves the previous answer. ' +
          'Returns the final answer and who did what. You are the lead: always check the result yourself, fix it if needed, then show it to the user and say which helpers worked on it. ' +
          'Use ONLY when the answer will be LONG (about a paragraph or more): writing/rewriting a text, an article, a letter, a detailed explanation, translating or summarizing a long text, drafting tens of lines of code. ' +
          'Short answers (a sentence or two) you write yourself — handing them over saves nothing. ' +
          'Do NOT use for editing files, running commands, multi-step work, or anything important/risky — do those yourself. ' +
          'The helpers see ONLY the text you pass in "task": put all needed context there (they cannot read files or the conversation).',
        inputSchema: { type: 'object', properties: {
          task: { type: 'string', description: 'The full, self-contained task for the helpers, with all context they need. Write it in the language the answer should be in.' },
          kind: { type: 'string', enum: ['text', 'code', 'blender'], description: 'text (default), code, or blender (a Python bpy script for Blender; read and check it before running it).' },
          private: { type: 'boolean', description: 'true = personal or sensitive text: only the local helpers on this computer.' },
        }, required: ['task'] },
      }, {
        name: 'image',
        description: 'Make a picture with the free online helper (Cloudflare, FLUX) and save it into a project folder. Returns the file path. Do not put personal data into the prompt.',
        inputSchema: { type: 'object', properties: {
          prompt: { type: 'string', description: 'What to draw, in English (the model understands it best).' },
          folder: { type: 'string', description: 'Existing project folder in the projects folder to save into.' },
        }, required: ['prompt', 'folder'] },
      }, {
        name: 'to3d',
        description: 'Turn a picture into a 3D model with the free OFFLINE helper TripoSR on the user\'s graphics card (about 40 s, no limits, no internet). ' +
          'Best for ONE object on a plain background (a toy, a chair, a character); a whole scene becomes one lumpy piece. ' +
          'Returns the path of a .glb file saved in the project folder; Blender opens it via File → Import → glTF. Check the result before telling the user it is good. ' +
          'If the user asks for a 3D model of something and gives NO picture: FIRST draw it with the "image" tool (prompt in English: one single object, full view, centered, ' +
          'plain white background, soft even light, no shadows, no text), THEN pass that picture here. Tell the user which helpers did each step.',
        inputSchema: { type: 'object', properties: {
          image: { type: 'string', description: 'Full path to an existing picture (png/jpg/webp).' },
          folder: { type: 'string', description: 'Existing project folder in the projects folder to save the model into.' },
        }, required: ['image', 'folder'] },
      }, {
        name: 'antigravity',
        description: 'Hand a CODING task in a project folder to Antigravity (Google, Gemini 4) — free, on the user\'s Google quota, saves Claude limits. ' +
          'It works INSIDE the folder: reads the files and, with write=true, creates/edits files (it cannot run commands). Takes from ~15 s to several minutes. ' +
          'Use it for bigger code work: a new script/page/small app, changes across several files, a refactor, explaining an unfamiliar codebase. Small edits — do yourself. ' +
          'Write the task fully and precisely (what to build, which files, rules from the project CLAUDE.md). ' +
          'AFTERWARDS YOU MUST check what it did: read the changed files it lists, fix mistakes, run the code/tests yourself — then tell the user, saying that Antigravity did the work. ' +
          'Never give it passwords, keys or personal data. To continue its previous work pass the conversation id it returned.',
        inputSchema: { type: 'object', properties: {
          task: { type: 'string', description: 'The full task, self-contained.' },
          folder: { type: 'string', description: 'Existing project folder in the projects folder to work in.' },
          write: { type: 'boolean', description: 'true = it may create and edit files in the folder; false (default) = only read and answer.' },
          conversation: { type: 'string', description: 'Optional: conversation id from a previous Antigravity answer, to continue it.' },
        }, required: ['task', 'folder'] },
      }, {
        name: 'show', windowOnly: true,
        description: 'Show the user an ARTIFACT like Claude artifacts: a page / animation / mock-up / game (.html), a picture, a video or a PDF. ' +
          'The program shows it LIVE in the chat (the user can open it big and switch phone / computer view). If the user is writing from Telegram, ' +
          'the bot sends there a picture of it, a phone picture and the page itself as one file that opens in the phone browser. ' +
          'For a new artifact make ONE self-contained .html (styles and scripts inside) in the project folder, subfolder «Артефакты», then call this.',
        inputSchema: { type: 'object', properties: {
          path: { type: 'string', description: 'Full path on S: to the .html / picture / video / PDF (or a folder with index.html).' },
          title: { type: 'string', description: 'Short name for the user, in Russian.' },
        }, required: ['path'] },
      }, {
        name: 'drive',
        description: 'Save a finished file or folder from S: to the user\'s Google Drive (folder «GSSI», subfolder = project or client name). ' +
          'Google uploads it by itself within a minute; the user sees it on the phone in the Google Drive app. Use when the user asks to save to Drive, ' +
          'or for finished results he wants to keep or show. Never keys, passwords, the program\'s own data or people\'s personal data without his word.',
        inputSchema: { type: 'object', properties: {
          path: { type: 'string', description: 'Full path on S: to the file or folder.' },
          folder: { type: 'string', description: 'Subfolder inside GSSI on the Drive, e.g. the project or client name.' },
        }, required: ['path'] },
      }].filter(t => WINDOW || !t.windowOnly).map(({ windowOnly, ...t }) => t) } });
    } else if (m.method === 'tools/call' && m.params?.name === 'image') {
      const a = m.params?.arguments || {};
      const r = await ask({ prompt: a.prompt || '', folder: a.folder || '' }, '/image');
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: r.ok ? 'Картинка сохранена: ' + r.file : 'Картинка не получилась: ' + (r.message || 'нет ответа') }], isError: !r.ok } });
    } else if (m.method === 'tools/call' && m.params?.name === 'to3d') {
      const a = m.params?.arguments || {};
      const r = await ask({ image: a.image || '', folder: a.folder || '' }, '/to3d');
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: r.ok ? '3D-модель сохранена (TripoSR, ' + r.seconds + ' с): ' + r.file : '3D не получилось: ' + (r.message || 'нет ответа') }], isError: !r.ok } });
    } else if (m.method === 'tools/call' && m.params?.name === 'antigravity') {
      const a = m.params?.arguments || {};
      const r = await ask({ task: a.task || '', folder: a.folder || '', write: !!a.write, conversation: a.conversation || '' }, '/antigravity');
      const text = r.ok
        ? 'Antigravity (' + (r.model || 'Gemini') + ', ' + r.seconds + ' с, conversation ' + r.conversation + ').\n'
          + (r.changed && r.changed.length ? 'Изменённые/новые файлы (проверь их):\n' + r.changed.join('\n') + '\n' : 'Файлы не менялись.\n')
          + '\nОтвет Antigravity:\n' + (r.response || '')
        : 'Antigravity не справилась: ' + (r.message || 'нет ответа') + '. Сделай задачу сам.';
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text }], isError: !r.ok } });
    } else if (m.method === 'tools/call' && m.params?.name === 'helpers') {
      const a = m.params?.arguments || {};
      const r = await ask({ task: a.task || '', kind: a.kind || 'text', private: !!a.private }, '/helper');
      const text = r.ok
        ? 'Цепочка помощников: ' + (r.steps || []).map(s => s.model + ' (' + s.role + ', ' + Math.round((s.ms || 0) / 1000) + ' с)').join(' → ') + '\n\nИтоговый ответ помощников:\n' + (r.final || '')
        : 'Помощники недоступны: ' + (r.message || 'нет ответа') + '. Сделай задачу сам.';
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text }], isError: !r.ok } });
    } else if (m.method === 'tools/call' && m.params?.name === 'show') {
      const a = m.params?.arguments || {};
      const r = await ask({ path: a.path || '', title: a.title || '' }, '/show');
      const text = r.ok ? 'Показано в окне программы: ' + r.file + (r.telegram ? '. В Telegram уйдёт после ответа: ' + (r.sent || []).join(', ') + '.' : '.') : 'Показать не вышло: ' + (r.message || 'нет ответа');
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text }], isError: !r.ok } });
    } else if (m.method === 'tools/call' && m.params?.name === 'drive') {
      const a = m.params?.arguments || {};
      const r = await ask({ path: a.path || '', folder: a.folder || '' }, '/drive');
      const text = r.ok ? 'Сохранено на Google Диск: ' + r.dest + (r.skipped && r.skipped.length ? ' (пропущены секретные/служебные: ' + r.skipped.join(', ') + ')' : '') + '. Google загрузит в течение минуты.' : 'Не сохранилось на Диск: ' + (r.message || 'нет ответа');
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text }], isError: !r.ok } });
    } else if (m.method === 'tools/call' && m.params?.name === 'set_folder') {
      const a = m.params?.arguments || {};
      const r = await ask({ path: a.path, reason: a.reason || '' }, '/folder');
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: r.ok ? 'Папка выбрана: ' + r.path : 'Ошибка: ' + (r.message || 'папка не принята') }], isError: !r.ok } });
    } else if (m.method === 'tools/call') {
      const a = m.params?.arguments || {};
      const r = await ask({ tool: a.tool_name, input: a.input || {}, id: a.tool_use_id || '' });
      const result = r.behavior === 'allow'
        ? { behavior: 'allow', updatedInput: a.input || {} }
        : { behavior: 'deny', message: r.message || 'Владелец не разрешил' };
      write({ jsonrpc: '2.0', id: m.id, result: { content: [{ type: 'text', text: JSON.stringify(result) }] } });
    } else if (m.id !== undefined) {
      write({ jsonrpc: '2.0', id: m.id, result: {} });
    }
  }
});
