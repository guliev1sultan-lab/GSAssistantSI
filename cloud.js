// Free online helpers (official APIs): Groq and Google Gemini for text/code, Cloudflare Workers AI for pictures.
// Keys are typed by the user in the program window and kept encrypted (Windows, safeStorage) in data\cloud-keys.json.
const fs = require('fs');
const path = require('path');
const { tt } = require('./app/i18n');

// order = who is asked first (the free tier of Gemini may use the texts to improve Google products).
// qwen on the free tier gives only 1000 output tokens a minute, so it is the spare for short answers
const CLOUD = [
  { id: 'groq:openai/gpt-oss-120b', service: 'groq',   model: 'openai/gpt-oss-120b', label: 'Groq · gpt-oss', task: 'текст и код' },
  { id: 'gemini:flash',             service: 'gemini', model: null,                  label: 'Gemini',         task: 'проверка' },
  { id: 'groq:qwen/qwen3.8-27b',    service: 'groq',   model: 'qwen/qwen3.8-27b',    label: 'Groq · qwen',    task: 'запасной, короткое', extra: { max_completion_tokens: 900, reasoning_effort: 'none' } },
  { id: 'cloudflare:flux',          service: 'cloudflare', model: '@cf/black-forest-labs/flux-1-schnell', label: 'Cloudflare', task: 'картинки', image: true },
];
const FIELDS = { groq: ['key'], gemini: ['key'], cloudflare: ['account', 'key'], telegram: ['key'] };   // telegram = bot token (main.js «Telegram bot»)
const BOT_TOKEN = /\d{6,12}:[A-Za-z0-9_-]{35}/;   // Telegram bot token: <bot id>:<35 symbols>
const MODES = ['auto', 'online', 'offline', 'all'];   // all = every helper in one chain, weakest → strongest

module.exports = function cloudHelpers({ dataDir, safeStorage, dbg }) {
  const KEYS = path.join(dataDir, 'cloud-keys.json');
  const CONF = path.join(dataDir, 'helpers.json');
  const readJson = (f, d) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return d; } };

  const mode = () => { const m = readJson(CONF, {}).mode; return MODES.includes(m) ? m : 'auto'; };
  const setMode = m => { if (MODES.includes(m)) fs.writeFileSync(CONF, JSON.stringify({ mode: m })); return mode(); };

  function keysOf(service) {
    const enc = readJson(KEYS, {})[service]; if (!enc) return null;
    try { return JSON.parse(safeStorage.decryptString(Buffer.from(enc, 'base64'))); } catch { return null; }
  }
  // empty values remove the service
  function saveKeys(service, values) {
    if (!FIELDS[service]) return { ok: false, error: tt('неизвестный сервис') };
    const clean = {};
    for (const f of FIELDS[service]) clean[f] = String((values || {})[f] || '').trim();
    // a bot token pasted together with neighbouring text from BotFather's message → keep only the token itself
    if (service === 'telegram' && clean.key) { const m = clean.key.match(BOT_TOKEN); if (m) clean.key = m[0]; else return { ok: false, error: tt('это не похоже на ключ бота (вида 123456789:AAH…) — скопируйте его заново') }; }
    const all = readJson(KEYS, {});
    const empty = Object.values(clean).every(v => !v);
    if (empty) delete all[service];
    else {
      if (Object.values(clean).some(v => !v)) return { ok: false, error: tt('заполните все поля') };
      if (Object.values(clean).some(v => !/^[\w\-.:]+$/.test(v))) return { ok: false, error: tt('в ключе есть лишние символы — скопируйте его заново') };
      if (!safeStorage.isEncryptionAvailable()) return { ok: false, error: tt('Windows не даёт зашифровать ключ') };
      all[service] = safeStorage.encryptString(JSON.stringify(clean)).toString('base64');
    }
    fs.writeFileSync(KEYS, JSON.stringify(all));
    return { ok: true, removed: empty };
  }
  const has = service => !!keysOf(service);
  const status = () => ({ mode: mode(), telegram: has('telegram'), list: CLOUD.map(c => ({ id: c.id, label: tt(c.label), task: tt(c.task), service: c.service, ready: has(c.service) })) });
  const textHelpers = () => CLOUD.filter(c => !c.image && has(c.service));

  async function call(url, key, body, ms = 90000) {
    const r = await fetch(url, { method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(ms),
      headers: { authorization: 'Bearer ' + key, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined });
    const text = await r.text();
    if (!r.ok) {
      const why = r.status === 429 ? tt('бесплатный лимит пока кончился')
        : r.status === 401 || r.status === 403 || (r.status === 400 && /api.?key|valid.*key|pass a vali/i.test(text)) ? tt('ключ не принят')
        : r.status === 404 && url.includes('cloudflare') ? tt('проверьте Account ID') : tt('ошибка {status}', { status: r.status });
      dbg('cloud ' + new URL(url).host + ' ' + r.status + ' ' + text.slice(0, 200));
      throw new Error(why);
    }
    return JSON.parse(text);
  }

  const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';
  let geminiModel = null;   // the newest free "flash-lite" the key can see
  async function pickGemini(key) {
    if (geminiModel) return geminiModel;
    const names = ((await call(GEMINI + '/models', key, null, 20000)).data || []).map(m => String(m.id).replace(/^models\//, ''));
    const ver = n => parseFloat((n.match(/gemini-(\d+(\.\d+)?)/) || [])[1] || 0);
    geminiModel = names.filter(n => /^gemini-[\d.]+-flash-lite$/.test(n)).sort((a, b) => ver(b) - ver(a))[0];
    if (!geminiModel) throw new Error(tt('у ключа нет подходящей модели Gemini'));
    return geminiModel;
  }

  // one text answer from one online helper
  async function chat(id, messages) {
    const c = CLOUD.find(x => x.id === id); const k = c && keysOf(c.service);
    if (!k) throw new Error(tt('нет ключа'));
    const gem = c.service === 'gemini';
    const url = (gem ? GEMINI : 'https://api.groq.com/openai/v1') + '/chat/completions';
    const r = await call(url, k.key, { model: gem ? await pickGemini(k.key) : c.model, messages, ...(c.extra || {}) });
    if (r.choices?.[0]?.finish_reason === 'length') throw new Error(tt('ответ не поместился в лимит'));
    return String(r.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  }

  // one picture (PNG/JPEG bytes) from Cloudflare
  async function image(prompt) {
    const k = keysOf('cloudflare');
    if (!k) throw new Error(tt('нет ключа Cloudflare'));
    const c = CLOUD.find(x => x.image);
    const r = await call(`https://api.cloudflare.com/client/v4/accounts/${k.account}/ai/run/${c.model}`, k.key, { prompt: prompt.slice(0, 2000), steps: 4 }, 120000);
    if (!r.result?.image) throw new Error(tt('картинка не пришла'));
    return Buffer.from(r.result.image, 'base64');
  }

  const keyOf = service => {
    const k = (keysOf(service) || {}).key || '';
    if (service !== 'telegram') return k;
    const m = k.match(BOT_TOKEN); return m ? m[0] : k;   // keys saved before the clean-up above
  };
  return { CLOUD, mode, setMode, saveKeys, status, textHelpers, has, keyOf, cfKeys: () => keysOf('cloudflare'), chat, image };
};
