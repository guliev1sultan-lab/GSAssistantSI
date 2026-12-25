# Run and build from source

You need Windows 10/11 and [Node.js](https://nodejs.org).

```
npm install
npm start          # run the app
npm run dist       # build the installer: dist\GSAssistantSI-Setup-<version>.exe
```

If `npm run dist` stops with "Cannot create symbolic link", turn on Windows Developer Mode (or run the terminal as administrator) and try again.

The app keeps its own data (sign-in, chats, keys, settings) in `%APPDATA%\GSAssistantSI`, never in this folder.

## Where things are

| File | What it does |
|---|---|
| `main.js` | Main process: window, running Claude Code, helpers, artifacts, system numbers |
| `preload.js` | Bridge between the window and the main process |
| `app/index.html`, `app/app.js` | The window: chat, code, workspace, chats, limits |
| `app/pult.js` | Computer panel (CPU, GPU, memory, disk, internet) |
| `app/pyramid.js` | Model pyramid |
| `app/music.js` | Music player (your Windows Music folder) |
| `app/style.css`, `theme.css`, `premium.css`, `pult.css` | Colors and layout |
| `cloud.js` | Online helpers: Groq, Gemini, Cloudflare |
| `telegram.js` | Your own Telegram bot |
| `watchdog.js` | Small background process that logs errors |
| `approve-mcp.js` | Tools the assistant can use, and the "Allow?" window |

## Languages

Source texts are in Russian inside `tt('…')`; translations are in `app/i18n/`. After changing a text:

```
node tools/i18n-extract.js --missing
node tools/i18n-write.js en tools/tr-en.json
node tools/i18n-check.js en
```

See `tools/TRANSLATE.md`.
