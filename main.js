// herdr-chat: a Claude Code client styled like claude.ai. The sidecar runs one claude process per
// conversation; this view owns one conversation slot ("overlay", or one per tab).
import { View, div } from "gpui-kit";
import { v_flex, TextareaState, InputState, ScrollHandle } from "gpui-base";
import { theme, checking, focused, home, nextCommand, props, closeOverlay, run, pickFiles, pickFolder } from "herdr";
import { SidecarClient } from "./client.js";
import { applyEvent } from "./transcript.js";
import { parseSlash, slashQuery, rank, resolve, mentionAt, nextMode } from "./slash.js";
import { POPUP_ROWS, recentsPanel } from "./menus.js";
import { palette, header, accountsPanel, banner, emptyState, transcriptItem, statusRow, dock, visibleItems, shortCwd, COL } from "./ui.js";

// The overlay keeps one slot, so ctrl-alt-c always comes back to the same chat; each tab has its own.
function slotOf(p) {
  if (p?.overlay) return "overlay";
  const raw = p?.slot ?? p?.pane ?? "tab";
  return String(raw).replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 64) || "tab";
}

const MAX_ATTACH = 10;

export default class Chat extends View {
  init(_props, cx) {
    this.slot = slotOf(props());
    this.conv = null;
    this.convs = [];
    this.link = "connecting";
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
    this.recentsOpen = false;
    this.recentsAll = false;
    this.confirm = null;
    this.hist = null; // {index, text}: Up in an empty composer walks back through this chat's prompts
    this.scroll = ScrollHandle.new();
    this.input = TextareaState.new({ placeholder: "How can I help you today?" });
    this.input.set_auto_grow(2, 10);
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
    this.client = new SidecarClient((msg, cx) => this.onMessage(msg, cx), (status, cx) => { this.link = status; cx?.notify(); });
    // Herdr may dock a copy into a layout; only the window copy talks to the sidecar.
    // Runs as the overlay window or as a tab from the "+" menu (props.tab); a layout block stays inert.
    this.docked = !props()?.overlay && !props()?.tab;
    if (checking() || this.docked) return;
    this.client.connect(cx);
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
    if (msg.t === "snapshot" && this.conv?.id !== before) { this.openTools.clear(); this.answers.clear(); this.hist = null; }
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

  toggleMenu(name) {
    const open = this.menu === name;
    this.closeMenus();
    this.popup = null;
    this.menu = open ? null : name;
  }

  toggleAccounts(_cx) {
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
    };
    if (this.conv?.busy) this.confirm = { text: "Claude is still working. Stop it and start a new chat?", ok: "New chat", run: go };
    else go();
  }

  openRecents() {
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
  }

  addAttachments(paths) {
    for (const p of paths ?? []) {
      if (this.attachments.length >= MAX_ATTACH) { this.error = `At most ${MAX_ATTACH} files per message`; break; }
      if (this.attachments.some((a) => a.path === p)) continue;
      this.attachments.push({ path: p, name: String(p).split(/[\\/]/).pop() });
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
    }
    this.input.set_value("");
    this.popup = null;
    this.dismissed = null;
    this.hist = null;
    this.closeMenus();
    this.follow = this.stick = true;
  }

  // The "/" popup while the composer is "/name", the "@" popup while the cursor is in an @token.
  onChange() {
    const text = this.input.value();
    if (this.dismissed != null && text === this.dismissed) return;
    this.dismissed = null;
    const keep = (kind, query) => (this.popup?.kind === kind && this.popup.query === query ? this.popup : null);
    const q = slashQuery(text);
    if (q != null) {
      const old = keep("slash", q);
      const items = rank(this.commands ?? [], q);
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
    const k = e.keystroke;
    const p = this.popup;
    if (p && (k === "up" || k === "down")) this.movePopup(k === "up" ? -1 : 1);
    // An empty popup (no match, or the list not here yet) lets Enter send what was typed.
    else if (p?.items.length && (k === "enter" || k === "tab")) { this.tookEnter = Date.now(); this.acceptPopup(cx); }
    else if (k === "escape") {
      if (p) { this.popup = null; this.dismissed = this.input.value(); }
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

  render(_cx) {
    const t = (this.theme = palette(theme()));
    const items = visibleItems(this.conv);
    // Asked here, not on the event, so the request meets this frame's layout (a fresh
    // snapshot replaces the empty state, and the scroll area did not exist before).
    // Index items.length is the status row, the last row before the spacer.
    if (this.stick && items.length) {
      this.scroll.scroll_to_item(items.length);
      this.stick = false;
    }
    if (this.docked) {
      return v_flex().id("root").size_full().items_center().justify_center().p(16).bg(t.surface).text_size(13).text_color(t.dim)
        .child("Claude chat opens as a window: run mod.open herdr-chat");
    }
    const col = (el) => div().w_full().max_w(COL).flex_none().child(el);
    const floating = this.accountsOpen || this.recentsOpen;
    return v_flex().id("root").relative().size_full().bg(t.surface).text_size(14).text_color(t.foreground)
      .when(Boolean(t.sans), (el) => el.font_family(t.sans))
      .child(header(this, t))
      .when(this.link !== "connected", (el) => el.child(banner(this, t)))
      .children(items.length
        ? [v_flex().id("transcript").flex_1().min_h(0).w_full().items_center().px(24).pt(16).pb(8).gap(12)
          .overflow_y_scroll().track_scroll(this.scroll)
          .on_scroll_wheel(() => { this.userScrolled = true; })
          .on_mouse_down("left", (_e, cx) => {
            this.userScrolled = true;
            if (this.menu || this.popup) { this.closeMenus(); this.popup = null; cx.notify(); }
            cx.stop_propagation();
          })
          .children(items.map((item) => col(transcriptItem(this, item, t))))
          .child(col(statusRow(this, t)))
          .child(div().h(1).flex_none()),
        v_flex().flex_none().w_full().items_center().px(24).pt(8).pb(12).gap(8)
          .child(dock(this, t))
          .child(div().text_size(12).text_color(t.dim).child("Claude can make mistakes. Please double-check responses."))]
        : [emptyState(this, t)])
      .when(floating, (el) => el
        .child(div().id("scrim").absolute().inset_0()
          .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
          .on_click((_e, cx) => { this.closeMenus(); cx.notify(); }))
        .when(this.accountsOpen, (e) => e.child(accountsPanel(this, t)))
        .when(this.recentsOpen, (e) => e.child(recentsPanel(this, t, shortCwd))));
  }

  async close(_cx) {
    this.client.close();
  }
}
