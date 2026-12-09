# herdr-chat

A Claude Code chat for the Herdr desktop app, styled like claude.ai. It's a Herdr mod plus a small Node
sidecar that drives the official `claude` CLI headless (`claude -p --input-format stream-json --output-format stream-json`).
It uses your normal Claude subscription through the official client: no API keys, no proxy.

**Status: paused, work in progress.** Built and tested on Windows 11 only.

## What it does

- Chat with Claude Code. Replies stream in, with markdown and inline OpenUI Lang blocks: cards, tables, stats, and bar and line charts.
- Slash commands typed in the composer run in the conversation, with an autocomplete menu. The menu lists the CLI's commands, your skills, plugin commands and MCP prompts.
  - `/compact`, `/cost`, `/context`, `/model`, `/effort` and `/clear` go to the CLI.
  - The CLI refuses some commands headless: `/help`, `/resume`, `/status`, `/memory`, `/permissions` and `/export`. The sidecar serves those itself, through control requests.
- The "+" menu works like claude.ai's:
  - Add files or photos (Ctrl+U)
  - Add folder
  - Skills
  - Connectors (MCP)
  - Permission mode (ask, accept edits, plan, bypass)
  - Output style
  - Resume conversation
- The model menu sets the model and the effort level.
- You can attach files and images, and mention files with `@`.
- Typing while Claude replies queues the message. Interrupt with Esc or the stop button.
- Permission prompts offer allow once, allow always or deny.
- Each tab has its own conversation, and the Resume menu lists past sessions.
- A new chat starts with the model, effort, permission mode and output style you picked last (bypass excepted).
- The account picker switches accounts with claude-swap (`cswap`). It asks for confirmation first and never shows account emails.

Not done: `/btw`, `/rewind`, steering a running turn, MCP elicitation, MCP status dots and reconnect.

## Install

1. Copy this folder to `~/.config/herdr-app/mods/herdr-chat`.
   - `mod.json` has `"place": "none"`, so the mod is never docked into a layout.
   - Leave out the `test/` folder if you don't need it.
2. The sidecar looks for `claude` and `cswap` in `~/.local/bin` (`claude.exe`, `cswap.exe`). Set
   `HERDR_CHAT_CLAUDE_BIN` or `HERDR_CHAT_CSWAP_BIN` if yours live elsewhere.
3. Run `herdr-app check ~/.config/herdr-app/mods/herdr-chat`.
4. Open it as a window with `herdr-app do mod.open --name herdr-chat`, or bind a key in `keys.json`:
   `"ctrl-alt-c": "mod.open:herdr-chat"`.
   To open it as a tab, run `tab.new {"mod": "herdr-chat", "props": {"tab": true, "slot": "<unique id>"}}`.
   The slot keeps one conversation per tab; tabs without one share a conversation.

The mod starts the sidecar on demand with `hc run --bg --no-parent --rm --name herdr-chat`. The sidecar keeps its state in
`%LOCALAPPDATA%/herdr-chat` (override with `HERDR_CHAT_STATE_DIR`) and exits after 10 idle minutes (`HERDR_CHAT_IDLE_MS`).

## Layout

- `main.js`, `ui.js`, `menus.js`, `slash.js`, `transcript.js`, `client.js`: the mod (GPUI view, composer, menus, TCP client)
- `openui*.js`: OpenUI Lang parsing and rendering
- `sidecar/`: the Node sidecar (`server.mjs`, `conversation.mjs`, commands, sessions, attachments, accounts)
- `tools/gen-openui.mjs`: regenerates `sidecar/openui-prompt.md`
- `test/`: Node tests with stub `claude` and `cswap` binaries, so they use no quota
  - Run each test from its own folder, e.g. `cd test/phase4 && node sidecar4.test.mjs`.
  - Tests load the mod from this repo's root (two folders up), so they run from a clone or from the installed mod folder.

## Third party

`openui-lang.js` is a bundle of [@openuidev/lang-core](https://www.npmjs.com/package/@openuidev/lang-core) 1.2.0 (MIT,
Copyright (c) 2011-2024 Thesys Inc.), built with esbuild with zod stubbed out. It runs no telemetry.
