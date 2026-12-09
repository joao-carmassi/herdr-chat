// herdr-chat: a Claude Code client styled like claude.ai. The sidecar runs one claude process per
// conversation; this view owns one conversation slot ("overlay", or one per tab).
import { View, div } from "gpui-kit";
import { v_flex, TextareaState, InputState, ScrollHandle } from "gpui-base";
import { theme, checking, focused, panes, home, appHome, nextCommand, props, closeOverlay, run, pickFiles, pickFolder, settings } from "herdr";
import { readFile, writeFile, mkdir, exists } from "fs/promises";
import { createHash } from "crypto";
import { SidecarClient } from "./client.js";
import { applyEvent } from "./transcript.js";
import { parseSlash, slashQuery, rank, resolve, mentionAt, nextMode, keywordSpans } from "./slash.js";
import { POPUP_ROWS, recentsPanel, noDrag, icon } from "./menus.js";
import { palette, header, accountsPanel, banner, emptyState, transcriptItem, statusRow, dock, visibleItems, chatTitle, shortCwd, COL, IMAGE } from "./ui.js";

// The overlay keeps one slot, so ctrl-alt-c always comes back to the same chat; each tab has its own.
function slotOf(p) {
  if (p?.overlay) return "overlay";
  const raw = p?.slot ?? p?.pane ?? "tab";
  return String(raw).replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 64) || "tab";
}

const MAX_ATTACH = 10;
// Items that still belong to the assistant turn after a text item.
const IN_TURN = new Set(["text", "tool", "permission"]);

export default class Chat extends View {
  init(_props, cx) {
    this.slot = slotOf(props());
    this.conv = null;
    this.convs = [];
    this.link = "connecting";
    this.linkAt = Date.now(); // when link last changed: the banner waits out short blips
    this.openTools = new Set();
    this.answers = new Map();
    this.typing = false;
    this.follow = true;
    this.userScrolled = false;
    this.accounts = null;
    this.accountsOpen = false;
    this.pendingSwitch = null;
    this.switching = false;
    this.menu = null; // "plus" | "models" | "mode"
    this.sub = null; // the open submenu of that menu
    this.popup = null; // {kind: "slash"|"mention", query, items, index, top, start, end}
    this.commands = null;
    this.sessions = null;
    this.files = null;
    this.attachments = [];
    this.thumbs = new Map(); // path -> {src} | {lines} | null while loading (loadThumbs)
    this.recentsOpen = false;
    this.recentsAll = false;
    this.confirm = null;
    this.hist = null; // {index, text}: Up in an empty composer walks back through this chat's prompts
    this.scroll = ScrollHandle.new();
    this.input = TextareaState.new({ placeholder: "" }); // the placeholder is drawn by ui.js inputBar
    // One row when docked (claude.ai's 44px composer); the empty page's box keeps its own min height.
    this.input.set_auto_grow(1, 10);
    this.input.on("change", (_e, cx) => { this.onChange(); cx.notify(); });
    this.input.on("submit", (e, cx) => {
      if (e?.shift) return;
      // The key handler already took this Enter (a popup row); drop the newline the textarea may add.
      if (Date.now() - (this.tookEnter ?? 0) < 300) this.stripNewline();
      else if (this.popup?.items.length) { this.stripNewline(); this.acceptPopup(cx); }
      else this.sendInput(cx);
      cx.notify();
    });
    this.input.on("paste_other", (_e, cx) => { this.act({ t: "paste-image" }); cx.notify(); });
    this.input.on("focus", (_e, cx) => { this.typing = true; cx.notify(); });
    this.input.on("blur", (_e, cx) => { this.typing = false; cx.notify(); });
    this.recentsSearch = InputState.new({ placeholder: "Search chats" });
    this.recentsSearch.on("change", (_e, cx) => cx.notify());
    // The header title's inline rename: Enter runs /rename, leaving the field drops it.
    this.renameInput = InputState.new({ placeholder: "Chat name" });
    this.renameInput.on("submit", (_e, cx) => {
      const name = this.renameInput.value().trim();
      this.renaming = false;
      if (name) this.runSlash("rename", name, cx);
      cx.notify();
    });
    this.renameInput.on("blur", (_e, cx) => { this.renaming = false; cx.notify(); });
    this.client = new SidecarClient((msg, cx) => this.onMessage(msg, cx), (status, cx) => {
      if (status !== this.link) this.linkAt = Date.now();
      this.link = status;
      if (status !== "connected") cx?.timer.after(1000, (cx) => cx.notify());
      cx?.notify();
    });
    // Herdr may dock a copy into a layout; only the window copy talks to the sidecar.
    // Runs as the overlay window or as a tab from the "+" menu (props.tab); a layout block stays inert.
    this.docked = !props()?.overlay && !props()?.tab;
    if (checking() || this.docked) return;
    cx.timer.after(1000, (cx) => cx.notify()); // still connecting by then: show the banner
    // The textarea eats Up/Down itself; under "nav" (popup open, or empty / recalled text) they become our actions.
    // Bound after the defaults, so these win at the same depth.
    cx.bind_keys([
      { keystroke: "up", action: "chat-up", context: "HerdrComposer && nav > Input" },
      { keystroke: "down", action: "chat-down", context: "HerdrComposer && nav > Input" },
      // The textarea also takes Ctrl+U (delete to line start), so the attach shortcut never reached onKey.
      { keystroke: "ctrl-u", action: "chat-attach", context: "HerdrComposer > Input" },
    ]);
    this.client.connect(cx);
    this.input.focus(); // a chat window has the keyboard already; a tab gets it in render
    // Keyboard shortcuts in keys.json reach the mod as "herdr-chat:<command>".
    cx.spawn(async (cx) => {
      for (;;) {
        const c = await nextCommand();
        const pending = this.conv?.items.find((i) => i.kind === "permission" && i.status === "pending");
        if (c === "focus") this.input.focus();
        else if (c === "new") this.newConversation(cx);
        else if (c === "stop") this.act({ t: "interrupt" });
        else if (c === "retry") this.client.connect(cx);
        else if (c === "close") this.closeWindow();
        else if (c === "accounts") this.toggleAccounts(cx);
        // "pick-3" opens the confirmation for account 3; switching still needs the Switch click.
        else if (/^pick-\d+$/.test(c) && this.accountsOpen) this.pendingSwitch = Number(c.slice(5));
        else if (pending && (c === "allow" || c === "always" || c === "deny")) this.act({ t: "permission", id: pending.id, decision: c });
        cx.notify();
      }
    });
  }

  get cwd() {
    return focused()?.cwd ?? home();
  }

  onMessage(msg, cx) {
    const before = this.conv?.id;
    if (applyEvent(this, msg) && this.following()) this.stick = true;
    if (msg.t === "welcome") {
      this.client.send({ t: "open", slot: this.slot, cwd: this.cwd });
      this.client.send({ t: "accounts" });
    }
    if (msg.t === "snapshot" && this.conv?.id !== before) { this.openTools.clear(); this.answers.clear(); this.hist = null; this.pinned = false; }
    if (msg.t === "commands" && this.popup?.kind === "slash") this.onChange();
    // A reply for an older "@" query is ignored; the popup keeps its rows until the matching one arrives.
    if (msg.t === "files" && this.popup?.kind === "mention" && msg.query === this.popup.query) {
      this.popup.items = msg.items ?? [];
      this.popup.index = Math.min(this.popup.index, Math.max(0, this.popup.items.length - 1));
    }
    if (msg.t === "export" && typeof msg.text === "string") cx.write_to_clipboard(msg.text);
    if (msg.t === "error" && msg.op === "switch-account") this.switching = false;
    // A rejected send (missing file, image too big, a dropped folder): restore it unless the user typed on.
    // Only a send answers op "send", and each send replaces lastSend, so it is never a stale one.
    if (msg.t === "error" && msg.op === "send") {
      if (this.lastSend && !this.input.value().trim() && !this.attachments.length) {
        this.input.set_value(this.lastSend.text);
        this.attachments = this.lastSend.attachments;
        this.dismissed = this.lastSend.text;
      }
      this.lastSend = null;
    }
  }

  // Positions are the last layout's, so streamed text can push the end away before we see it.
  // Only the user scrolling away from the end stops following (offset changes from clamps and
  // re-layout don't); reaching the end again resumes it.
  following() {
    const o = this.scroll.offset(), v = this.scroll.viewport_size(), c = this.scroll.content_size();
    if (o.y + v.height >= c.height - 1) this.follow = true;
    else if (this.userScrolled) this.follow = false;
    this.userScrolled = false;
    return this.follow;
  }

  act(obj) {
    if (this.conv) this.client.send({ ...obj, conv: this.conv.id });
  }

  // /exit and the close key: the overlay closes itself; a tab closes its tab.
  closeWindow() {
    if (props()?.overlay) closeOverlay(props().overlay);
    else if (props()?.tab) run("tab.close", {});
  }

  closeMenus() {
    this.menu = null;
    this.sub = null;
    this.accountsOpen = false;
    this.recentsOpen = false;
    this.pendingSwitch = null;
  }

  // What is open, for dismissable(): a press on its own trigger must not reopen it.
  openThing() {
    return this.menu ?? (this.accountsOpen ? "accounts" : this.recentsOpen ? "recents" : null);
  }

  justDismissed(what) {
    const d = this.dismissed;
    return Boolean(d && d.what === what && Date.now() - d.at < 400);
  }

  toggleMenu(name) {
    if (this.justDismissed(name)) return;
    const open = this.menu === name;
    this.closeMenus();
    this.popup = null;
    this.menu = open ? null : name;
    this.at = this.ptr;
    this.input.focus(); // so Esc (the composer's onKey) reaches an open menu
  }

  // Menus are placed by their real height (menuCard measures its rows: on_size_change), so they never
  // leave the pane (a narrow split pane, the composer near the top). area/ptr: the root's mouse moves.
  measure(id) {
    return (size, cx) => {
      const o = (this.sizes ??= {})[id];
      if (o && Math.abs(o.width - size.width) < 0.5 && Math.abs(o.height - size.height) < 0.5) return;
      this.sizes[id] = size;
      // A composer growing (tiles, more lines) shrinks the transcript: keep its end in view if it was.
      if (id === "composer" && o && this.following()) this.stick = true;
      // A notify from inside layout doesn't redraw: ask for the frame that places it by this size.
      cx.timer.after(0, (cx) => cx.notify());
    };
  }

  // A menu card's height: its rows plus padding and ring; `est` until it has been drawn once.
  measured(id, est) {
    const s = this.sizes?.[id];
    return s ? s.height + 14 : est;
  }

  // Down from the pointer when `h` fits below (claude.ai's empty page), else up when it fits above,
  // else the roomier way; with the room there (the card scrolls past it). upGap/downGap: from the
  // pointer to where the card starts, each way.
  fit(p, h, upGap, downGap) {
    const a = this.area;
    if (!a || !p) return { down: false, room: Infinity };
    const below = a.height - p.y - downGap - 8, above = p.y - upGap - 8;
    const down = below >= h || (above < h && below >= above);
    return { down, room: down ? below : above };
  }

  // The open menu: "+" opens up from the composer's top (the composer's height above its button,
  // which sits 22 px from its foot) or down from the chip row; the chips' menus from the chip row.
  menuFit() {
    const id = { plus: "plus-menu", models: "model-menu", mode: "mode-menu" }[this.menu];
    const plus = this.menu === "plus";
    const up = plus ? (this.sizes?.composer?.height ?? 100) - 22 + 8 : 22;
    return this.fit(this.at, this.measured(id, 300), up, plus ? 30 : 22);
  }

  menuDown() {
    return this.menuFit().down;
  }

  // A submenu row's box in pane coordinates, from a move over it (menus.js parentRow): submenus are
  // placed by it, not by where the pointer happened to enter, so every opening looks the same.
  rowBox(e) {
    const l = e.local_position, b = e.bounds, o = this.origin, z = this.zoom || 1;
    if (!l || !b || !o) return null;
    const x = (e.position.x - l.x - o.x) / z, y = (e.position.y - l.y - o.y) / z;
    return { left: x, top: y, right: x + b.width / z, bottom: y + b.height / z };
  }

  // Down from the row's top (6 px above it) when `h` fits, else up from its bottom, else the roomier way.
  subFit(box, h) {
    const a = this.area;
    if (!a || !box) return this.fit(this.subAt, h, -20, -20);
    const below = a.height - (box.top - 6) - 8, above = box.bottom + 6 - 8;
    const down = below >= h || (above < h && below >= above);
    return { down, room: down ? below : above };
  }

  // A submenu goes to `pref` when `need` px fit there (or that side has more room), else the other way.
  subSide(pref, need, box) {
    const a = this.area, p = this.subAt;
    if (!a || (!p && !box)) return pref;
    // From the parent card's edges (the row sits 6 px inside them), else from the pointer.
    const room = box ? { right: a.width - (box.right + 7), left: box.left - 7 } : { right: a.x + a.width - p.x, left: p.x - a.x };
    const other = pref === "right" ? "left" : "right";
    return room[pref] >= need || room[pref] >= room[other] ? pref : other;
  }

  toggleAccounts(_cx) {
    if (this.justDismissed("accounts")) return;
    const open = this.accountsOpen;
    this.closeMenus();
    this.accountsOpen = !open;
    if (this.accountsOpen) this.client.send({ t: "accounts" });
  }

  switchAccount(number) {
    if (this.switching || this.link !== "connected") return;
    this.switching = true;
    this.pendingSwitch = number;
    this.client.send({ t: "switch-account", number });
  }

  // New chat in this slot only; asks first while Claude is still working on this one.
  newConversation(_cx, cwd) {
    const go = () => {
      this.closeMenus();
      this.attachments = [];
      this.act(cwd ? { t: "new", cwd } : { t: "new" });
      this.input.focus();
    };
    if (this.conv?.busy) this.confirm = { text: "Claude is still working. Stop it and start a new chat?", ok: "New chat", run: go };
    else go();
  }

  openRecents() {
    if (this.justDismissed("recents")) return;
    const open = this.recentsOpen;
    this.closeMenus();
    this.popup = null;
    if (open) return;
    this.recentsOpen = true;
    this.recentsSearch.set_value("");
    this.loadSessions();
  }

  loadSessions() {
    this.sessions = null;
    this.act({ t: "sessions", all: this.recentsAll });
  }

  resume(s) {
    this.closeMenus();
    this.act({ t: "resume", sessionId: s.sessionId, ...(s.cwd ? { cwd: s.cwd } : {}) });
    this.follow = this.stick = true;
    this.input.focus();
  }

  addAttachments(paths) {
    for (const p of paths ?? []) {
      if (this.attachments.length >= MAX_ATTACH) { this.error = `At most ${MAX_ATTACH} files per message`; break; }
      if (this.attachments.some((a) => a.path === p)) continue;
      this.attachments.push({ path: p, name: String(p).split(/[\\/]/).pop() });
    }
  }

  // The attachment tiles' data: image() reads only under the app folder, so an image is copied to
  // data/herdr-chat-cache/<sha1 of path and size>.<ext> (the hash shim ignores byte input);
  // a text file gets its line count. Each path is read once. Not under mods/: a write there reloads the mod.
  // shortcut: the cache is never pruned; add a cleanup if it grows.
  loadThumbs(paths, cx) {
    for (const p of paths) {
      if (!p || this.thumbs.has(p)) continue;
      this.thumbs.set(p, null);
      cx.spawn(async (cx) => {
        try {
          if (IMAGE.test(p)) {
            const bytes = await readFile(p);
            const rel = `data/herdr-chat-cache/${createHash("sha1").update(`${p}:${bytes.length}`).digest("hex")}${p.slice(p.lastIndexOf(".")).toLowerCase()}`;
            if (!(await exists(`${appHome()}/${rel}`))) {
              await mkdir(`${appHome()}/data/herdr-chat-cache`, { recursive: true });
              await writeFile(`${appHome()}/${rel}`, bytes);
            }
            this.thumbs.set(p, { src: rel });
          } else if (!/\.pdf$/i.test(p)) {
            const text = await readFile(p, "utf8");
            this.thumbs.set(p, { lines: text ? text.split("\n").length - (text.endsWith("\n") ? 1 : 0) : 0 });
          }
        } catch {} // unreadable: the tile shows the name only
        cx.notify();
      });
    }
  }

  attach(cx) {
    this.closeMenus();
    cx.spawn(async (cx) => {
      try {
        this.addAttachments(await pickFiles({ prompt: "Add files or photos", multiple: true }));
      } catch (e) {
        this.error = `Couldn't open the file picker: ${e?.message ?? e}`;
      }
      cx.notify();
    });
  }

  addDir(cx) {
    this.closeMenus();
    cx.spawn(async (cx) => {
      const dir = await pickFolder({ prompt: "Add a folder Claude can work in" }).catch(() => null);
      if (dir) this.act({ t: "add-dir", path: dir });
      cx.notify();
    });
  }

  // The folder chip: a new chat in another folder (claude.ai's project picker).
  pickCwd(cx) {
    this.closeMenus();
    cx.spawn(async (cx) => {
      const dir = await pickFolder({ prompt: "Start a chat in this folder" }).catch(() => null);
      if (dir) {
        const go = () => { this.attachments = []; this.act({ t: "new", cwd: dir }); };
        if (visibleItems(this.conv).length) this.confirm = { text: `Start a new chat in ${shortCwd(dir)}? This chat stays in Recents.`, ok: "New chat", run: go };
        else go();
      }
      cx.notify();
    });
  }

  // A row of the Skills menu: put "/name " in the composer for the user to finish.
  insertCommand(name) {
    this.closeMenus();
    const v = `/${name} `;
    this.input.set_value(v);
    this.input.set_selected_range({ start: v.length, end: v.length });
    this.dismissed = v;
    this.popup = null;
    this.input.focus();
  }

  // Commands the mod answers itself when typed with no arguments.
  uiCommand(ui, cx) {
    this.popup = null;
    this.at = this.subAt = this.ptr;
    if (ui === "model") { this.closeMenus(); this.menu = "models"; }
    else if (ui === "effort") { this.closeMenus(); this.menu = "models"; this.sub = "effort"; }
    else if (ui === "output-style") { this.closeMenus(); this.menu = "plus"; this.sub = "output-style"; }
    else if (ui === "resume") { this.recentsOpen = false; this.openRecents(); }
    else if (ui === "exit") this.closeWindow();
    else if (ui === "add-dir") this.addDir(cx);
    else if (ui === "attach") this.attach(cx);
  }

  // Runs "/name args": a picker for argument-less UI commands, else a `command` for the sidecar to route.
  runSlash(name, args, cx) {
    this.closeMenus();
    const entry = resolve(name, this.commands);
    // Before the CLI lists its commands, the sidecar decides (it answers unknown names with an error).
    if (this.commands?.length && !entry) { this.error = `Unknown command /${name}`; return false; }
    if (entry?.ui && (!args || entry.ui === "exit" || entry.ui === "attach")) { this.uiCommand(entry.ui, cx); return true; }
    if (!this.conv || this.link !== "connected") return false;
    this.act({ t: "command", name: entry?.name ?? name, args: args ?? "" });
    this.follow = this.stick = true;
    return true;
  }

  stripNewline() {
    const v = this.input.value();
    if (/\r?\n$/.test(v)) this.input.set_value(v.replace(/\r?\n$/, ""));
  }

  sendInput(cx) {
    if (!this.conv || this.link !== "connected") return;
    // The textarea may already have inserted the Enter as a newline.
    const text = this.input.value().replace(/\r?\n$/, "");
    if (!text.trim() && !this.attachments.length) return;
    if (/^\//.test(text)) {
      const s = parseSlash(text);
      if (!s) { this.error = `Unknown command ${text.split(/\s/)[0]}`; return; }
      if (!this.runSlash(s.name, s.args, cx)) return;
    } else {
      // While Claude works this queues in the sidecar; it goes out when the turn ends.
      this.act({ t: "send", text, ...(this.attachments.length ? { attachments: this.attachments.map((a) => ({ path: a.path })) } : {}) });
      this.lastSend = { text, attachments: this.attachments }; // put back if the sidecar rejects it
      this.attachments = [];
      this.pinned = true;
    }
    this.input.set_value("");
    this.popup = null;
    this.dismissed = null;
    this.hist = null;
    this.closeMenus();
    this.follow = this.stick = true;
  }

  // The "/" popup while the composer is "/name", the "@" popup while the cursor is in an @token.
  // ultracode and ultrathink, colored as Claude Code colors them, are inline tokens (a Textarea has no
  // per-range color). Rebuilt only when the words change, so plain typing keeps the caret and undo.
  markKeywords() {
    const s = this.input, text = s.value(), want = keywordSpans(text);
    const have = s.tokens().map((t) => t.range).sort((a, b) => a.start - b.start);
    if (want.length === have.length && want.every((k, i) => have[i].start === k.start && have[i].end === k.end)) return;
    const sel = s.selected_range();
    try {
      s.set_value({ text, tokens: want.map((k) => ({ range: { start: k.start, end: k.end }, token: { id: `kw-${k.start}`, text: text.slice(k.start, k.end), label: k.word } })) });
      s.set_selected_range(sel);
    } catch {} // mid-IME, or the caret inside a word: the next change tries again
  }

  onChange() {
    this.markKeywords();
    const text = this.input.value();
    if (this.dismissed != null && text === this.dismissed) return;
    this.dismissed = null;
    const keep = (kind, query) => (this.popup?.kind === kind && this.popup.query === query ? this.popup : null);
    const q = slashQuery(text);
    if (q != null) {
      const old = keep("slash", q);
      // The CLI still lists retired commands ("(removed)" desc); claude.ai shows only live ones. Typed in full they still route.
      const items = rank((this.commands ?? []).filter((c) => !/\(removed\)/i.test(c.desc ?? "")), q);
      this.popup = { kind: "slash", query: q, items, index: old ? Math.min(old.index, Math.max(0, items.length - 1)) : 0, top: old?.top ?? 0 };
      return;
    }
    const m = mentionAt(text, this.input.selected_range?.()?.end ?? text.length);
    if (m && this.conv) {
      const old = keep("mention", m.query);
      if (!old) this.act({ t: "files", query: m.query.slice(0, 200) });
      // Until the reply comes, the last list stays (a fresh "@" shows nothing yet).
      const items = old?.items ?? (this.popup?.kind === "mention" ? this.popup.items : []);
      this.popup = { kind: "mention", query: m.query, start: m.start, end: m.end, items, index: old?.index ?? 0, top: old?.top ?? 0 };
      return;
    }
    this.popup = null;
  }

  movePopup(by) {
    const p = this.popup;
    if (!p.items.length) return;
    p.index = (p.index + by + p.items.length) % p.items.length;
    if (p.index < p.top) p.top = p.index;
    if (p.index >= p.top + POPUP_ROWS) p.top = p.index - POPUP_ROWS + 1;
  }

  acceptPopup(cx) {
    const p = this.popup;
    const e = p?.items[p.index];
    this.popup = null;
    if (!e) return;
    if (p.kind === "mention") {
      const v = this.input.value();
      // The CLI cuts an unquoted @path at its first space.
      const ref = /\s/.test(e.path) ? `@"${e.path}"` : `@${e.path}`;
      const next = `${v.slice(0, p.start)}${ref} ${v.slice(p.end).replace(/^\s+/, "")}`;
      const at = p.start + ref.length + 1;
      this.input.set_value(next);
      this.input.set_selected_range({ start: at, end: at });
      this.dismissed = next;
      return;
    }
    // Like claude.ai: a command that takes arguments is put in the composer; the others run at once.
    // A name typed in full ("/compact" then Enter) runs too, with no arguments.
    if (e.ui || !e.hint || p.query === e.name.toLowerCase() || (e.aliases ?? []).some((a) => a.toLowerCase() === p.query)) {
      this.input.set_value("");
      this.runSlash(e.name, "", cx);
      return;
    }
    this.insertCommand(e.name);
  }

  // Keys on the composer: popup navigation, Esc, input history, Shift+Tab mode, Ctrl+U attach.
  onKey(e, cx) {
    this.claimTab();
    const k = e.keystroke;
    const p = this.popup;
    if (p && (k === "up" || k === "down")) this.movePopup(k === "up" ? -1 : 1);
    // An empty popup (no match, or the list not here yet) lets Enter send what was typed.
    else if (p?.items.length && (k === "enter" || k === "tab")) { this.tookEnter = Date.now(); this.acceptPopup(cx); }
    else if (k === "escape") {
      if (p) { this.popup = null; this.dismissed = this.input.value(); }
      else if (this.sub) this.sub = null; // one level at a time, like claude.ai
      else if (this.menu || this.recentsOpen || this.accountsOpen || this.confirm) { this.closeMenus(); this.confirm = null; }
      else if (this.conv?.busy) this.act({ t: "interrupt" });
      else return;
    } else if (k === "up" && (!this.input.value() || this.input.value() === this.hist?.text)) {
      const prompts = visibleItems(this.conv).filter((i) => i.kind === "user" && i.text);
      const index = (this.hist?.index ?? prompts.length) - 1;
      if (index < 0) return;
      this.hist = { index, text: prompts[index].text };
      this.input.set_value(this.hist.text);
      this.dismissed = this.hist.text;
    } else if (k === "shift-tab") this.act({ t: "mode", mode: nextMode(this.conv?.permissionMode ?? "default") });
    else if (k === "cmd-u" || k === "ctrl-u") this.attach(cx);
    else return;
    cx.stop_propagation();
    cx.notify();
  }

  // Herdr gives a mod pane neither its pane nor its tab: while this copy has the keyboard, the
  // focused pane is this one.
  claimTab() {
    const f = focused();
    if (f?.pane && panes().find((p) => p.pane === f.pane)?.mod === "herdr-chat") this.pane = f.pane;
  }

  // The tab follows the chat's title, as auto-title names Claude Code tabs (36 columns).
  nameTab(name) {
    const tab = this.pane && panes().find((p) => p.pane === this.pane)?.tab;
    if (!tab || this.tabName === name) return;
    this.tabName = name;
    run("tab.rename", { id: tab, name });
  }

  render(cx) {
    const t = (this.theme = palette(theme()));
    const items = visibleItems(this.conv);
    this.nameTab(chatTitle(this, items, 36) || "Claude");
    // Herdr hands a new chat pane the keyboard after init (focus() there is lost), and says so
    // only through focused(): the first render that finds a chat pane focused puts it in the composer.
    const f = focused();
    if (f?.pane !== this.seenPane) {
      this.seenPane = f?.pane;
      if (f?.pane && panes().find((p) => p.pane === f.pane)?.mod === "herdr-chat") { this.pane = f.pane; run("pane.focus", { pane: f.pane }); cx.timer.after(100, () => this.input.focus()); }
    }
    this.loadThumbs([...this.attachments.map((a) => a.path), ...items.flatMap((i) => (i.attachments ?? []).filter((a) => a.kind === "image").map((a) => a.path))], cx);
    // Asked here, not on the event, so the request meets this frame's layout (a fresh
    // snapshot replaces the empty state, and the scroll area did not exist before).
    // Index items.length + 1 is the spacer after the status row: the end of the transcript.
    if (this.stick && items.length) {
      this.scroll.scroll_to_item(items.length + 1);
      this.stick = false;
      // The scroll lands after this layout: one more frame so the scroll-to-bottom button sees it.
      if (this.away) cx.timer.after(0, (cx) => cx.notify());
    } else if (items.length) {
      // A collapsed spacer (another conversation, a reconnect) leaves the offset past the end and
      // scroll_to_item keeps a visible end put: go to the top, then back to the end next frame.
      const o = this.scroll.offset(), v = this.scroll.viewport_size(), c = this.scroll.content_size();
      // Not right after a wheel: scrolling past the end leaves the offset there until the next layout clamps it.
      if (o.y > 0 && o.y + v.height > c.height + 1 && Date.now() - (this.wheelAt ?? 0) > 500) {
        this.scroll.scroll_to_item(0);
        cx.timer.after(0, (cx) => { this.stick = true; cx.notify(); });
      }
    }
    if (this.docked) {
      return v_flex().id("root").size_full().items_center().justify_center().p(16).bg(t.surface).text_size(13).text_color(t.dim)
        .child("Claude chat opens as a window: run mod.open herdr-chat");
    }
    const col = (el) => div().w_full().max_w(COL).flex_none().child(el);
    // claude.ai's enter motion for new prompts (a spring up from 6px) and replies (a rise from 10px, 1.1s).
    // Items already there when a conversation opens stay put; a new one is drawn offset, then moved next tick.
    if (!this.shown || this.shownConv !== this.conv?.id) { this.shownConv = this.conv?.id; this.shown = new Set(items.map((i) => i.id)); }
    const fresh = items.filter((i) => !this.shown.has(i.id));
    if (fresh.length) cx.timer.after(0, (cx) => { for (const i of fresh) this.shown.add(i.id); cx.notify(); });
    const enter = (el, item) => {
      if (item.kind !== "user" && item.kind !== "text") return el;
      const off = !this.shown.has(item.id), user = item.kind === "user";
      el = el.id(`enter-${item.id}`).relative().top(off ? (user ? 6 : 10) : 0).opacity(off ? 0 : 1);
      return user ? el.spring("top", { response: 450, damping: 0.6 }).transition("opacity", 200)
        : el.transition("top", { duration: 600, easing: "ease-out" }).transition("opacity", { duration: 600, easing: "ease-out" });
    };
    const kinds = items.map((i) => i.kind);
    // claude.ai's reply actions go under the text that ends a turn; the latest reply keeps them shown.
    const lastText = kinds.lastIndexOf("text");
    let prompt = null;
    const turns = items.map((item, n) => {
      if (item.kind === "user") prompt = item.text;
      const next = kinds[n + 1];
      const ends = item.kind === "text" && (next ? !IN_TURN.has(next) : !this.conv.busy);
      return { ends, latest: n === lastText, prompt };
    });
    // After a send, claude.ai pins the new prompt near the top: the spacer fills the rest of the
    // view until the reply is taller than it. Heights are the last layout's (window px / zoom).
    const lastUser = this.pinned ? kinds.lastIndexOf("user") : -1;
    let room = 1;
    if (lastUser >= 0) {
      const z = Number(settings()?.zoom) || 1;
      const h = (id) => (this.sizes?.[id]?.height ?? 0) / z;
      const turn = items.slice(lastUser).reduce((a, i) => a + h(`item-${i.id}`) + 12, h("status"));
      room = Math.max(1, this.scroll.viewport_size().height - 36 - turn); // 36: pt 16, pb 8, the gap before the spacer
    }
    const measured = (el, n, id) => (n >= lastUser && lastUser >= 0 ? el.on_size_change(this.measure(id)) : el);
    // The scroll-to-bottom button, once the end is well out of view (not while following a reply).
    const o = this.scroll.offset(), v = this.scroll.viewport_size(), c = this.scroll.content_size();
    const away = this.away = items.length > 0 && c.height > 0 && o.y + v.height < c.height - 48 && !this.stick && !this.jumped && // jumped: the scroll lands a frame or two later
      !(this.follow && this.conv?.busy);
    const floating = this.accountsOpen || this.recentsOpen;
    // The greeting fades in once per empty page (claude.ai: .35s); a conversation re-arms it.
    if (items.length) this.greeted = false;
    else if (!this.greeted) cx.timer.after(0, (cx) => { this.greeted = true; cx.notify(); });
    const linkDown = this.link !== "connected" && Date.now() - this.linkAt >= 1000;
    return v_flex().id("root").relative().size_full().bg(t.surface).text_size(14).text_color(t.foreground)
      // In the pane's own coordinates (local_position, bounds: window pixels; layout units are those / zoom).
      .on_mouse_move((e) => {
        const z = Number(settings()?.zoom) || 1, l = e.local_position, b = e.bounds;
        if (!l || !b) return;
        this.area = { x: 0, y: 0, width: b.width / z, height: b.height / z };
        this.ptr = { x: l.x / z, y: l.y / z };
        this.zoom = z;
        this.origin = { x: e.position.x - l.x, y: e.position.y - l.y }; // the pane's corner, window px
      })
      .when(Boolean(t.sans), (el) => el.font_family(t.sans))
      .child(header(this, t))
      .children(items.length
        ? [v_flex().relative().flex_1().min_h(0).w_full().child(v_flex().id("transcript").flex_1().min_h(0).w_full().items_center().px(24).pt(16).pb(8).gap(12)
          .overflow_y_scroll().track_scroll(this.scroll)
          .on_scroll_wheel((_e, cx) => { this.userScrolled = true; this.jumped = false; this.wheelAt = Date.now(); cx.timer.after(0, (cx) => cx.notify()); })
          .on_mouse_down("left", (_e, cx) => {
            this.userScrolled = true;
            if (this.menu || this.popup) { this.closeMenus(); this.popup = null; cx.notify(); }
            cx.stop_propagation();
          })
          .children(items.map((item, n) => measured(enter(col(transcriptItem(this, item, t, turns[n])), item), n, `item-${item.id}`)))
          .child(measured(col(statusRow(this, t)), items.length, "status"))
          .child(div().h(room).flex_none()))
          // claude.ai: a 36px circle centred over the column, 20px above the composer.
          .when(away, (el) => el.child(noDrag(div().id("to-end").absolute().bottom(12).left("50%").ml(-18).size(36)
            .flex().items_center().justify_center().rounded_full().cursor_pointer().bg("#1f1f1fcc").border_1().border_color(t.hairline)
            .text_color(t.foreground).shadow_md().hover((s) => s.shadow_lg())
            .on_click((_e, cx) => { this.follow = this.stick = this.jumped = true; cx.notify(); })
            .child(icon("arrow-down", 16))))),
        v_flex().flex_none().w_full().items_center().px(24).pt(8).pb(12).gap(8)
          .child(dock(this, t))]
        : [emptyState(this, t)])
      .when(floating, (el) => el
        .child(div().id("scrim").absolute().inset_0()
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click((_e, cx) => { this.closeMenus(); cx.notify(); }))
        .when(this.accountsOpen, (e) => e.child(accountsPanel(this, t)))
        .when(this.recentsOpen, (e) => e.child(recentsPanel(this, t, shortCwd))))
      // An overlay under the header, so a reconnect never pushes the page around.
      .when(linkDown, (el) => el.child(banner(this, t)));
  }

  async close(_cx) {
    this.client.close();
  }
}
