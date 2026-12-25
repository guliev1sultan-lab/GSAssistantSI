<div align="center">

# GSAssistantSI

**Your AI command center for Windows: free, with open source code.**
A beautiful desktop window around Claude Code: chat, code, live workspace and a team of free AI helpers in one place.

[**⬇ Download for Windows**](https://github.com/guliev1sultan-lab/GSAssistantSI/releases/latest) &nbsp;·&nbsp; [Website](https://gssiai.com) &nbsp;·&nbsp; English · Русский · Українська · Türkçe

![The new GSAssistantSI interface: live computer panel, model pyramid, music player](docs/new-interface.webp)

</div>

## See it in action

[![Watch the 1-minute demo](docs/demo-video.jpg)](https://github.com/guliev1sultan-lab/GSAssistantSI/releases/download/v0.1.0/GSAssistantSI-demo.mp4)

*A 56-second demo of version 0.1: a café owner asks for a website and gets it in a couple of minutes. The people and the café in the demo are fictional.*

## What it does

- **Just write what you need.** "Make a website for my café", "write a post for Instagram", "sort these files" — the assistant does the work on your computer and shows every step.
- **Everything in one window.** Chat, the code being written, a live workspace with commands, your past chats and project folders.
- **Results right in the chat.** Websites, pages and mock-ups open next to the chat — switch between desktop and phone view.
- **Free helpers save your limits.** Add your own free keys (Groq, Gemini, Cloudflare) and light tasks go to free models; Claude checks the result.
- **Projects stay tidy.** Every topic gets its own folder in your Documents — the assistant finds it or creates a new one.
- **Optional extras:** your own Telegram bot (write to your computer from the phone), a built-in browser, models that run on your own PC (Ollama), picture → 3D model (TripoSR).
- **Computer panel, model pyramid, music.** Live CPU, GPU, memory and internet numbers, a pyramid of all your AI models, and a small player for your own music.
- **Shows your limits:** session and weekly Claude usage, updated after every reply.
- **4 languages:** English, Русский, Українська, Türkçe — chosen on first start, changeable any time with the 🌐 button.

![GSAssistantSI main window](docs/main-window.png)

<p align="center">
  <img src="docs/demo-site-in-chat.jpg" width="49%" alt="A website shown right in the chat, phone view">
  <img src="docs/demo-telegram.jpg" width="49%" alt="The result arrives in your own Telegram bot">
</p>
<p align="center"><sub>Frames from the demo video.</sub></p>

## Getting started

1. **Install Claude Code** (by Anthropic) from [claude.com/claude-code](https://claude.com/claude-code). You need a Claude account with a plan that includes Claude Code.
2. **Download** `GSAssistantSI-Setup-0.2.0.exe` from [Releases](https://github.com/guliev1sultan-lab/GSAssistantSI/releases/latest) and run it. You can choose the install folder.
3. **Choose your language** and **sign in to Claude** once — the app opens the sign-in page for you.
4. **Write your first task.** That's it.

<p align="center">
  <img src="docs/language.png" width="45%" alt="Choose your language">
  <img src="docs/sign-in.png" width="45%" alt="Sign in to Claude once">
</p>

> **Windows may show "Windows protected your PC".** The installer is not code-signed yet, so Windows SmartScreen warns about any new app. Click **More info → Run anyway**. The app is free and has no ads.

## Requirements

- Windows 10 or 11, 64-bit
- [Claude Code](https://claude.com/claude-code) and a Claude account
- Internet connection (helpers on your own PC can work offline)

## Your data and safety

- **Everything stays on your computer.** Chats, settings and keys are stored in your own user folder (`%APPDATA%\GSAssistantSI`). The app sends nothing to GSSI.
- **Your own keys.** Free helper keys and your Telegram bot token are entered by you and stored encrypted with Windows.
- **Your Telegram bot is yours only.** It connects with a one-time code from the app window; strangers get no answer.
- **Dangerous commands are always blocked** — wiping disks or whole drives, the registry, system services and user accounts, turning off Windows protection or the firewall, shutting down the PC, running code downloaded from the internet — even when "allow routine actions" is on.
- The assistant never enters passwords, card or passport data and never pays for anything.

## Change it as you like

The full source code is here. Fork it, change the look, add your own tools, and credit GSSI (see [License](#license)). How to run and build it: [BUILD.md](BUILD.md).

## Support the project

GSAssistantSI is free. If it helps you, you can say thanks with the **☕ Support** button in the app (USDT, BNB Smart Chain / BEP20).

## About

Made by **[GSSI](https://gssiai.com)** — AI assistants, websites, apps, game mods and 3D models.
Questions and ideas: open an [issue](https://github.com/guliev1sultan-lab/GSAssistantSI/issues).

## License

You may use, change, share and even sell your own version. **One condition is required:** name GSSI as the original co-author with this text:

> Based on GSAssistantSI. Original co-author: GSSI (https://gssiai.com)

It must be visible inside the app, in the README and on every page where your version is offered. Without this credit the license ends, and further use or distribution is copyright infringement. Full terms: [LICENSE](LICENSE).

<sub>Claude and Claude Code are products and trademarks of Anthropic. GSAssistantSI is an independent app by GSSI and is not affiliated with or endorsed by Anthropic. Telegram, Groq, Gemini, Cloudflare and other names are trademarks of their owners; the figures in the model pyramid are our own drawings.</sub>
