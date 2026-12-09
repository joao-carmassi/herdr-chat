import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { createInterface } from "node:readline";
import { toolSummary, resultText, quotaFrom, stripAnsi } from "./summarize.mjs";
import { buildCatalog, route, EFFORTS, helpMarkdown, statusMarkdown, permissionsMarkdown, memoryMarkdown } from "./commands.mjs";
import { buildContent } from "./attach.mjs";
import { findSession, sessionInfo, loadItems } from "./sessions.mjs";

// Default install location; override with HERDR_CHAT_CLAUDE_BIN.
const CLAUDE = path.join(os.homedir(), ".local", "bin", "claude.exe");
// The openui-lang system prompt (tools/gen-openui.mjs); without it the chat is plain markdown.
const PROMPT_FILE = fileURLToPath(new URL("./openui-prompt.md", import.meta.url));
export const MODES = ["default", "acceptEdits", "plan", "auto", "bypassPermissions"];
const MODEL_RE = /^[a-z0-9][a-z0-9.\-\[\]]{0,63}$/;
const EFFORT_LABEL = { low: "Low", medium: "Medium", high: "High", xhigh: "Extra", max: "Max" };
const num = (n) => (typeof n === "number" ? n.toLocaleString("en-US") : "?");

export function isDir(p) {
  try { return typeof p === "string" && fs.statSync(p).isDirectory(); } catch { return false; }
}

// One claude process per conversation; the first turn of a new process costs a full cache build.
export class Conversation {
  // saved: the convs.json entry this conversation is restored from, if any (a new one gets prefs.json).
  // onChoice({key: value}): the person picked a model, effort, mode or output style (server.mjs keeps it).
  constructor({ id, slot = null, cwd, emit, saved = {}, onChoice = () => {} }) {
    this.id = id;
    this.onChoice = onChoice;
    this.slot = slot;
    this.cwd = cwd;
    this.emit = emit;
    this.meta = {
      model: saved.model ?? null, sessionId: saved.sessionId ?? null, busy: false, status: "idle", quota: null, cost: null,
      // Bypass never survives a restart, as in the CLI: it must be picked again on purpose.
      title: saved.title ?? null, effort: saved.effort ?? null,
      permissionMode: saved.permissionMode && saved.permissionMode !== "bypassPermissions" ? saved.permissionMode : "default",
      outputStyle: saved.outputStyle ?? null, outputStyles: [], models: [], addDirs: saved.addDirs ?? [],
      context: null, thinking: null, queued: 0,
    };
    this.styleChosen = Boolean(saved.outputStyle); // re-applied on every spawn: no CLI flag carries it
    this.items = [];
    this.historyLoaded = false;
    this.catalog = [];
    this.initCommands = null; // initialize.commands (+ names a later init adds), kept to rebuild the catalog
    this.skillNames = null; // Set of skill names: get_skills_dialog at spawn, then every system/init
    this.queue = []; // [{id, content, command}] waiting for the running turn to end
    this.cmd = null; // id of the command item the running CLI turn belongs to
    this.respawnAfterTurn = false;
    this.child = null;
    this.initPromise = null;
    this.stderr = "";
    this.seq = 0;
    this.pending = new Map(); // control request_id -> {resolve, reject}
    this.perms = new Map(); // can_use_tool request_id -> request
    this.blocks = new Map(); // stream block index -> text item id
    this.finalCounts = new Map(); // API message id -> text blocks seen in assistant messages
    this.interrupting = false;
  }

  get busy() { return this.meta.busy; }

  snapshot() {
    return { id: this.id, slot: this.slot, cwd: this.cwd, ...this.meta, items: this.items };
  }

  // The fields convs.json keeps.
  saved() {
    const m = this.meta;
    return { slot: this.slot, id: this.id, sessionId: m.sessionId, cwd: this.cwd, title: m.title, model: m.model, effort: m.effort,
      permissionMode: m.permissionMode, outputStyle: this.styleChosen ? m.outputStyle : null, addDirs: m.addDirs };
  }

  ensure() {
    if (!this.child) this.spawn();
  }

  // After a sidecar restart the items come back from the CLI transcript.
  restoreHistory() {
    if (this.historyLoaded || this.items.length || !this.meta.sessionId) return;
    this.historyLoaded = true;
    const s = findSession(this.meta.sessionId, this.cwd);
    if (s) try { this.items = loadItems(s.file); } catch {}
  }

  // Throws Error(message) for a bad attachment or an empty message.
  send(text, attachments = []) {
    const { content, meta } = buildContent(text, attachments);
    if (!content.length) throw new Error("empty message");
    const item = { id: `u${++this.seq}`, kind: "user", text };
    if (meta.length) item.attachments = meta;
    this.enqueue(item, content, false);
  }

  enqueue(item, content, command) {
    if (!this.busy && !this.queue.length) {
      this.addItem(item);
      return this.writeTurn(content, command ? item.id : null);
    }
    item.queued = true;
    this.addItem(item);
    this.queue.push({ id: item.id, content, command });
    this.patchMeta({ queued: this.queue.length });
    this.drain();
  }

  drain() {
    if (this.busy || !this.queue.length) return;
    const q = this.queue.shift();
    this.patchMeta({ queued: this.queue.length });
    this.patchItem(q.id, { queued: false });
    this.writeTurn(q.content, q.command ? q.id : null);
  }

  writeTurn(content, cmdId) {
    const fresh = !this.child;
    if (fresh) this.spawn();
    this.cmd = cmdId;
    this.writeLine({ type: "user", session_id: "", message: { role: "user", content }, parent_tool_use_id: null });
    this.patchMeta({ busy: true, status: fresh ? "starting" : "thinking" });
  }

  unqueue(id) {
    const i = this.queue.findIndex((q) => q.id === id);
    if (i === -1) return false;
    this.queue.splice(i, 1);
    this.unqueueItem(id);
    this.patchMeta({ queued: this.queue.length });
    return true;
  }

  unqueueItem(id) {
    this.patchItem(id, { status: "removed" });
    this.items = this.items.filter((it) => it.id !== id);
  }

  sendNow(id) {
    const i = this.queue.findIndex((q) => q.id === id);
    if (i === -1) return false;
    this.queue.unshift(...this.queue.splice(i, 1));
    if (this.busy) this.interrupt(); // the queue drains at the result
    else this.drain();
    return true;
  }

  interrupt() {
    if (!this.child || !this.busy) return;
    this.interrupting = true;
    this.control({ subtype: "interrupt" }).catch(() => {});
    this.cancelPermissions();
  }

  decide(id, decision, answers) {
    const req = this.perms.get(id);
    if (!req) return false;
    this.perms.delete(id);
    let response;
    if (decision === "deny") {
      response = { behavior: "deny", message: "Denied in herdr-chat", toolUseID: req.tool_use_id };
    } else {
      const input = req.tool_name === "AskUserQuestion" && answers ? { ...req.input, answers } : req.input;
      response = { behavior: "allow", updatedInput: input, toolUseID: req.tool_use_id };
      // Rewrite the destination so "always" never writes a settings file.
      if (decision === "always") {
        response.updatedPermissions = (req.permission_suggestions ?? []).map((p) => ({ ...p, destination: "session" }));
      }
    }
    this.reply(id, response);
    this.patchItem(id, { status: decision === "deny" ? "denied" : "allowed" });
    if (this.perms.size === 0) this.patchMeta({ status: "working" });
    return true;
  }

  validModel(model) {
    return typeof model === "string" && (this.meta.models.some((m) => m.value === model) || MODEL_RE.test(model));
  }

  // Settings below are session-only: ctl on the live process, flags on later spawns.
  async setModel(model) {
    if (!this.validModel(model)) throw new Error("bad model");
    this.ensure();
    const r = await this.control({ subtype: "set_model", model });
    this.patchMeta({ model });
    this.onChoice({ model });
    return r;
  }

  async setEffort(level) {
    if (!EFFORTS.includes(level)) throw new Error("bad effort");
    this.ensure();
    await this.control({ subtype: "apply_flag_settings", settings: { effortLevel: level } });
    this.patchMeta({ effort: level });
    this.onChoice({ effort: level });
  }

  async setMode(mode) {
    if (!MODES.includes(mode)) throw new Error("bad mode");
    this.ensure();
    await this.control({ subtype: "set_permission_mode", mode });
    this.patchMeta({ permissionMode: mode });
    this.onChoice({ permissionMode: mode });
  }

  async setOutputStyle(style) {
    const list = this.meta.outputStyles;
    const name = list.find((s) => s.toLowerCase() === String(style).toLowerCase()) ?? (list.length ? null : style);
    if (typeof name !== "string" || !name) throw new Error(`Unknown output style "${style}"${list.length ? `. Use one of: ${list.join(", ")}` : ""}`);
    this.ensure();
    await this.control({ subtype: "apply_flag_settings", settings: { outputStyle: name } });
    this.styleChosen = true;
    this.patchMeta({ outputStyle: name });
    this.onChoice({ outputStyle: name });
    return name;
  }

  async rename(title) {
    this.ensure();
    await this.control({ subtype: "rename_session", title });
    this.patchMeta({ title });
  }

  // Throws for a missing directory. Returns the notice text.
  addDir(p) {
    const dir = typeof p === "string" ? path.resolve(this.cwd, p) : null;
    if (!isDir(dir)) throw new Error(`${p} is not a directory`);
    if (!this.meta.addDirs.includes(dir)) this.patchMeta({ addDirs: [...this.meta.addDirs, dir] });
    if (this.busy) this.respawnAfterTurn = true;
    else this.restart();
    return `Added ${dir} (restarts claude; the next reply rebuilds the cache)`;
  }

  async refreshContext() {
    if (!this.child) return;
    const r = await this.control({ subtype: "get_context_usage", detail: "summary" });
    this.patchMeta({ context: { percentage: r?.percentage ?? null, totalTokens: r?.totalTokens ?? null, maxTokens: r?.maxTokens ?? null, autoCompactThreshold: r?.autoCompactThreshold ?? null } });
  }

  // New chat in this slot: settings stay, the session, items and queue go. Subscribers get a snapshot.
  reset(cwd) {
    this.clearState();
    if (cwd) this.cwd = cwd;
    Object.assign(this.meta, { sessionId: null, title: null, cost: null });
    this.spawn();
    this.emit({ t: "snapshot", conv: this.snapshot() });
  }

  // Throws when the session is not found.
  resume(sessionId, cwd) {
    const s = findSession(sessionId, cwd ?? this.cwd);
    if (!s) throw new Error(`No session matches ${sessionId}`);
    const info = sessionInfo(s.file);
    this.clearState();
    if (isDir(info.cwd)) this.cwd = info.cwd;
    else if (isDir(cwd)) this.cwd = cwd;
    Object.assign(this.meta, { sessionId: s.sessionId, title: info.title, cost: null });
    this.items = loadItems(s.file);
    this.historyLoaded = true;
    this.spawn();
    this.emit({ t: "snapshot", conv: this.snapshot() });
  }

  clearState() {
    this.kill();
    this.items = [];
    this.queue = [];
    this.cmd = null;
    this.perms.clear();
    this.blocks.clear();
    this.finalCounts.clear();
    this.interrupting = false;
    this.respawnAfterTurn = false;
    Object.assign(this.meta, { busy: false, status: "idle", context: null, thinking: null, queued: 0 });
  }

  restart() {
    if (!this.child) return; // the next spawn picks up the new flags
    this.kill();
    this.spawn();
  }

  // Slash command typed in the composer. reply(obj) answers only the requester.
  async runCommand(name, args, reply) {
    if (!this.catalog.length && this.initPromise) await this.initPromise.catch(() => {});
    const r = route(name, args, this.catalog.length ? this.catalog : buildCatalog(null, null));
    const fail = (message) => reply({ t: "error", conv: this.id, op: "command", message });
    if (r.via === "unknown") return fail(`Unknown command /${r.name}`);
    if (r.via === "ui") return fail(`/${r.name} needs an argument here`);
    if (r.via === "local" && r.name === "clear") return this.reset();
    const item = { id: `x${++this.seq}`, kind: "command", name: r.name, args: r.args, status: "running", output: "" };
    if (r.via === "error") return this.addItem({ ...item, status: "error", output: r.message });
    if (r.via === "cli") return this.enqueue(item, [{ type: "text", text: `/${r.name}${r.args ? " " + r.args : ""}` }], true);
    if (r.via === "local" && r.name === "resume") {
      try { return this.resume(r.args); } catch (e) { return this.addItem({ ...item, status: "error", output: e.message }); }
    }
    this.addItem(item);
    const done = (output, status = "done") => this.patchItem(item.id, { status, output });
    try {
      switch (r.name) {
        case "help": return done(helpMarkdown(this.catalog));
        case "login": case "logout": return done("Use the account switcher in the header.");
        case "add-dir": return done(this.addDir(r.args));
        case "model": {
          // The CLI takes "/model Sonnet": match the listed values (one is "Default") case-insensitively.
          const m = this.meta.models.find((x) => x.value.toLowerCase() === r.args.toLowerCase());
          const want = m?.value ?? r.args.toLowerCase();
          const res = await this.setModel(want);
          return done(`Model set to ${m?.displayName ?? res?.model ?? want}`);
        }
        case "effort": {
          const level = r.ctl.settings.effortLevel;
          await this.setEffort(level);
          return done(`Effort set to ${EFFORT_LABEL[level]}`);
        }
        case "output-style": return done(`Output style set to ${await this.setOutputStyle(r.args)}`);
        case "rename": await this.rename(r.args); return done(`Renamed to ${r.args}`);
        case "status": this.ensure(); return done(statusMarkdown(await this.control(r.ctl)));
        case "memory": this.ensure(); return done(memoryMarkdown(await this.control(r.ctl)));
        case "permissions": this.ensure(); return done(permissionsMarkdown(await this.control(r.ctl)));
        case "export": {
          this.ensure();
          const res = await this.control(r.ctl);
          const text = String(res?.text ?? "");
          if (!r.args) {
            reply({ t: "export", conv: this.id, text });
            return done("Copied to clipboard");
          }
          const file = path.resolve(this.cwd, r.args);
          try { fs.writeFileSync(file, text, { flag: "wx" }); } catch (e) {
            return done(e.code === "EEXIST" ? `${file} already exists` : `Could not save ${file}: ${e.message}`, "error");
          }
          return done(`Saved to ${file}`);
        }
        default: return done(`/${r.name} is not supported here`, "error");
      }
    } catch (e) {
      done(e.message, "error");
    }
  }

  // sync: wait for taskkill, for a sidecar about to exit.
  kill(sync = false) {
    const child = this.child;
    this.child = null;
    for (const p of this.pending.values()) p.reject(new Error("claude stopped"));
    this.pending.clear();
    if (!child) return;
    // child.kill() ends only claude.exe on Windows; its MCP servers and tool shells would outlive it,
    // and the sidecar exiting does not reap them either (libuv's job object lets children break away).
    if (process.platform !== "win32") return child.kill();
    const args = ["/T", "/F", "/PID", String(child.pid)];
    if (!sync) return void spawn("taskkill", args, { windowsHide: true, stdio: "ignore" });
    try { execFileSync("taskkill", args, { windowsHide: true, stdio: "ignore", timeout: 5000 }); } catch {}
  }

  spawn() {
    const [bin, ...pre] = this.claudeCommand();
    const m = this.meta;
    // --allow-dangerously-skip-permissions only makes a later switch to bypass possible; the mode stays m.permissionMode.
    const args = [...pre, "-p", "--input-format", "stream-json", "--output-format", "stream-json", "--verbose",
      "--include-partial-messages", "--permission-prompt-tool", "stdio", "--permission-mode", m.permissionMode || "default",
      "--allow-dangerously-skip-permissions"];
    if (m.effort) args.push("--effort", m.effort);
    for (const d of m.addDirs) args.push("--add-dir", d);
    if (m.model) args.push("--model", m.model);
    if (m.sessionId) args.push("--resume", m.sessionId);
    if (fs.existsSync(PROMPT_FILE)) args.push("--append-system-prompt-file", PROMPT_FILE);
    this.stderr = "";
    const child = spawn(bin, args, { cwd: this.cwd, env: this.claudeEnv(), windowsHide: true, stdio: "pipe" });
    this.child = child;
    child.stdin.on("error", () => {}); // EPIPE after a crash; exit handling reports it
    child.stderr.on("data", (d) => { this.stderr = (this.stderr + d).slice(-4096); });
    createInterface({ input: child.stdout, crlfDelay: Infinity }).on("line", (line) => {
      if (this.child !== child || !line.trim()) return;
      let msg;
      try { msg = JSON.parse(line); } catch { return; }
      this.onLine(msg);
    });
    let ended = false;
    const end = (code) => { if (!ended) { ended = true; this.onExit(child, code); } };
    child.on("exit", end);
    child.on("error", (e) => { this.stderr += e.message; end(-1); });
    this.initPromise = this.control({ subtype: "initialize" }).then((r) => { if (this.child === child) this.onInitialize(r); });
    this.initPromise.catch(() => {});
    if (this.styleChosen && m.outputStyle) this.control({ subtype: "apply_flag_settings", settings: { outputStyle: m.outputStyle } }).catch(() => {});
  }

  claudeCommand() {
    // shortcut: split on spaces, so paths with spaces are unsupported; add quoting if ever needed.
    return process.env.HERDR_CHAT_CLAUDE_BIN ? process.env.HERDR_CHAT_CLAUDE_BIN.split(" ") : [CLAUDE];
  }

  claudeEnv() {
    const env = { ...process.env };
    // Windows env keys are case-insensitive. The chat must run on the default (personal) config and
    // subscription: API keys, tokens, base URLs and a parent Claude session's vars must not leak in.
    for (const k of Object.keys(env)) {
      if (/^(NODE_OPTIONS|ANTHROPIC_\w*|CLAUDE_\w*|CLAUDECODE)$/i.test(k) && !/^CLAUDE_CODE_GIT_BASH_PATH$/i.test(k)) delete env[k];
    }
    return env;
  }

  // The `account` field (email) is never read.
  onInitialize(r) {
    this.initCommands = Array.isArray(r?.commands) ? r.commands : [];
    const patch = {
      models: (Array.isArray(r?.models) ? r.models : []).filter((x) => typeof x?.value === "string").map((x) => ({
        value: x.value, displayName: String(x.displayName ?? x.value), description: String(x.description ?? ""),
        efforts: Array.isArray(x.supportedEffortLevels) ? x.supportedEffortLevels.filter((e) => typeof e === "string") : [],
        // The UI's model menu: `overflow` rows go under "More models"; `resolvedModel` matches meta.model after init.
        overflow: x.overflow === true, resolvedModel: typeof x.resolvedModel === "string" ? x.resolvedModel : null,
      })),
      outputStyles: Array.isArray(r?.available_output_styles) ? r.available_output_styles.filter((s) => typeof s === "string") : [],
    };
    if (!this.styleChosen && typeof r?.output_style === "string") patch.outputStyle = r.output_style;
    if (MODES.includes(r?.current_permission_mode)) patch.permissionMode = r.current_permission_mode;
    this.patchMeta(patch);
    this.rebuildCatalog();
    // Before the first system/init only the `builtin` flag tells skills apart, and 21 bundled skills carry it.
    const child = this.child;
    this.control({ subtype: "get_skills_dialog" }).then((d) => {
      if (this.child !== child || this.skillNames || !Array.isArray(d?.skills)) return;
      this.skillNames = new Set(d.skills.map((s) => s?.name).filter((n) => typeof n === "string"));
      this.rebuildCatalog();
    }, () => {});
  }

  rebuildCatalog() {
    if (this.initCommands) this.setCatalog(buildCatalog({ commands: this.initCommands }, this.skillNames ? { skills: [...this.skillNames] } : null));
  }

  // Every system/init: skills or commands added since (reload-skills, a new plugin) join the catalog.
  onInitCatalog(msg) {
    if (Array.isArray(msg.skills)) this.skillNames = new Set(msg.skills.filter((s) => typeof s === "string"));
    if (this.initCommands && Array.isArray(msg.slash_commands)) {
      // slash_commands lists some commands by an alias (anthropic-skills:docx for docx): those are not new.
      const known = new Set(this.initCommands.flatMap((c) => [c?.name, ...(Array.isArray(c?.aliases) ? c.aliases : [])]));
      for (const n of msg.slash_commands) if (typeof n === "string" && !known.has(n)) this.initCommands.push({ name: n, description: "" });
    }
    this.rebuildCatalog();
  }

  setCatalog(list) {
    if (JSON.stringify(list) === JSON.stringify(this.catalog)) return;
    this.catalog = list;
    this.emit({ t: "commands", conv: this.id, list });
  }

  reply(request_id, response) {
    this.writeLine({ type: "control_response", response: { subtype: "success", request_id, response } });
  }

  writeLine(obj) {
    this.child?.stdin.write(JSON.stringify(obj) + "\n");
  }

  control(request) {
    if (!this.child) return Promise.reject(new Error("claude is not running"));
    const request_id = `r${++this.seq}`;
    return new Promise((resolve, reject) => {
      this.pending.set(request_id, { resolve, reject });
      this.writeLine({ type: "control_request", request_id, request });
    });
  }

  runningCommand() {
    const it = this.cmd && this.items.find((i) => i.id === this.cmd);
    return it && it.status === "running" ? it : null;
  }

  onLine(msg) {
    if (msg.parent_tool_use_id) return; // subagent traffic: not shown
    switch (msg.type) {
      case "control_response": {
        const r = msg.response ?? {};
        const p = this.pending.get(r.request_id);
        this.pending.delete(r.request_id);
        if (r.subtype === "error") p?.reject(new Error(String(r.error)));
        else p?.resolve(r.response);
        return;
      }
      case "control_request": {
        // The CLI waits for a reply to every request, so unsupported ones must be answered too.
        const subtype = msg.request?.subtype;
        if (subtype === "can_use_tool") this.onPermission(msg.request_id, msg.request);
        else if (subtype === "elicitation") this.reply(msg.request_id, { action: "decline" });
        else this.writeLine({ type: "control_response", response: { subtype: "error", request_id: msg.request_id, error: "unsupported in herdr-chat" } });
        return;
      }
      case "control_cancel_request":
        if (this.perms.delete(msg.request_id)) {
          this.patchItem(msg.request_id, { status: "cancelled" });
          if (this.perms.size === 0 && this.busy) this.patchMeta({ status: "working" });
        }
        return;
      case "stream_event": return this.onStreamEvent(msg.event);
      case "assistant": return this.onAssistant(msg.message);
      case "user": return this.onToolResults(msg.message);
      case "rate_limit_event": {
        const quota = quotaFrom(msg.rate_limit_info ?? {});
        if (quota) this.patchMeta({ quota: { ...this.meta.quota, ...quota } });
        return;
      }
      case "result": return this.onResult(msg);
      case "system": break;
      default: return; // conversation_reset among others: the next init carries the new session id
    }
    switch (msg.subtype) {
      case "init": {
        if (msg.apiKeySource && msg.apiKeySource !== "none") return this.refuse(`claude reports apiKeySource "${msg.apiKeySource}": herdr-chat runs only on the subscription, so it stopped.`);
        const patch = { sessionId: msg.session_id, model: msg.model, status: "thinking" };
        if (MODES.includes(msg.permissionMode)) patch.permissionMode = msg.permissionMode;
        // A chosen style stays: whether init reflects apply_flag_settings{outputStyle} is unverified.
        if (typeof msg.output_style === "string" && !this.styleChosen) patch.outputStyle = msg.output_style;
        this.patchMeta(patch);
        this.onInitCatalog(msg);
        return;
      }
      case "compact_boundary": {
        // A /compact command item says it already; the divider is only for auto-compaction.
        const m = msg.compact_metadata ?? {};
        const c = this.runningCommand();
        if (c?.name === "compact") this.patchItem(c.id, { output: `Compacted \u00b7 ${num(m.pre_tokens)} \u2192 ${num(m.post_tokens)} tokens` });
        else this.addItem({ id: `k${++this.seq}`, kind: "compact", pre: m.pre_tokens, post: m.post_tokens });
        return;
      }
      case "status":
        // The CLI changes the mode itself too (a plan approved, a setMode suggestion applied).
        if (MODES.includes(msg.permissionMode) && msg.permissionMode !== this.meta.permissionMode) this.patchMeta({ permissionMode: msg.permissionMode });
        if (msg.status === "compacting") this.patchMeta({ status: "compacting" });
        if (msg.compact_result === "failed") this.addNotice("compact failed", "error");
        return;
      case "local_command_output": {
        const c = this.runningCommand();
        if (c) this.patchItem(c.id, { output: c.output + String(msg.content ?? "") });
        else this.addNotice(String(msg.content ?? ""), "info");
        return;
      }
      case "thinking_tokens":
        if (typeof msg.estimated_tokens === "number") this.patchMeta({ thinking: msg.estimated_tokens });
        return;
      case "session_title_changed":
        if (typeof msg.title === "string") this.patchMeta({ title: msg.title });
        return;
      case "api_retry":
        this.addNotice(`retrying (attempt ${msg.attempt}/${msg.max_retries})`, "info");
        return;
    }
  }

  onStreamEvent(ev) {
    if (ev.type === "message_start") {
      // A command that became a model turn (skills, /init, ...) is done once the model answers.
      const c = this.runningCommand();
      if (c) this.patchItem(c.id, { status: "done" });
      this.streamMsg = ev.message.id;
      this.streamCount = 0;
      this.blocks.clear();
    } else if (ev.type === "content_block_start" && ev.content_block?.type === "text") {
      const id = `${this.streamMsg}:t${this.streamCount++}`;
      this.blocks.set(ev.index, id);
      this.addItem({ id, kind: "text", text: ev.content_block.text ?? "", live: true });
      if (this.perms.size === 0) this.patchMeta({ status: "working" });
    } else if (ev.type === "content_block_delta" && ev.delta?.type === "text_delta") {
      const id = this.blocks.get(ev.index);
      const item = id && this.items.find((i) => i.id === id);
      if (!item) return;
      item.text += ev.delta.text;
      this.emit({ t: "delta", conv: this.id, id, text: ev.delta.text });
    }
  }

  onAssistant(message) {
    // Local slash commands answer with a "<synthetic>" message: no model call, and not the model in use.
    if (message.model === "<synthetic>") {
      const text = (message.content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
      const c = this.runningCommand();
      if (c) this.patchItem(c.id, { output: c.output ? `${c.output}\n${text}` : text });
      else if (text) this.addNotice(text, "info");
      return;
    }
    if (message.model) this.meta.model = message.model;
    for (const b of message.content ?? []) {
      if (b.type === "text") {
        const n = this.finalCounts.get(message.id) ?? 0;
        this.finalCounts.set(message.id, n + 1);
        const id = `${message.id}:t${n}`;
        if (this.items.some((i) => i.id === id)) this.patchItem(id, { text: b.text, live: false });
        else this.addItem({ id, kind: "text", text: b.text, live: false });
      } else if (b.type === "tool_use") {
        this.addItem({ id: b.id, kind: "tool", name: b.name, summary: toolSummary(b.name, b.input), status: "running", output: "" });
      }
    }
    const patch = { model: this.meta.model };
    if (this.perms.size === 0 && this.busy) patch.status = "working";
    this.patchMeta(patch);
  }

  onToolResults(message) {
    if (!Array.isArray(message?.content)) return;
    for (const b of message.content) {
      if (b.type === "tool_result") {
        this.patchItem(b.tool_use_id, { status: b.is_error ? "error" : "ok", output: resultText(b.content) });
      }
    }
  }

  onPermission(id, req) {
    this.perms.set(id, req);
    const item = {
      id, kind: "permission",
      tool: req.display_name ?? req.tool_name,
      summary: toolSummary(req.tool_name, req.input),
      reason: stripAnsi(req.decision_reason ?? ""),
      canAlways: !!req.permission_suggestions?.length && req.suppress_always_allow_rule !== true,
      status: "pending",
    };
    if (req.tool_name === "ExitPlanMode") item.plan = String(req.input?.plan ?? "");
    if (req.tool_name === "AskUserQuestion") {
      item.questions = (Array.isArray(req.input?.questions) ? req.input.questions : []).map((q) => ({
        question: String(q?.question ?? ""), header: String(q?.header ?? ""), multiSelect: Boolean(q?.multiSelect),
        options: (Array.isArray(q?.options) ? q.options : []).map((o) => ({ label: String(o?.label ?? ""), description: String(o?.description ?? "") })),
      }));
    }
    this.addItem(item);
    this.patchMeta({ status: "blocked" });
  }

  onResult(msg) {
    const failed = msg.is_error || msg.subtype !== "success";
    if (this.interrupting) this.addNotice("Interrupted", "info");
    else if (failed) {
      const detail = msg.result ?? msg.errors?.join("; ") ?? "";
      this.addNotice(`Turn ended with ${msg.subtype}${detail ? ": " + detail : ""}`, "error");
    }
    const c = this.runningCommand();
    if (c) {
      const output = c.output || (msg.num_turns === 0 && typeof msg.result === "string" ? msg.result : "");
      this.patchItem(c.id, { status: failed ? "error" : "done", output });
    }
    this.cmd = null;
    this.interrupting = false;
    for (const i of this.items) if (i.live) this.patchItem(i.id, { live: false });
    this.finalCounts.clear();
    this.patchMeta({ busy: false, status: "idle", thinking: null, cost: msg.total_cost_usd ?? this.meta.cost });
    if (this.respawnAfterTurn) {
      this.respawnAfterTurn = false;
      this.restart();
    }
    this.refreshContext().catch(() => {});
    this.drain();
  }

  onExit(child, code) {
    if (this.child !== child) return; // killed on purpose
    this.child = null;
    for (const p of this.pending.values()) p.reject(new Error("claude exited"));
    this.pending.clear();
    this.cancelPermissions();
    this.settleItems();
    this.addNotice(`claude exited (code ${code}): ${this.stderr.trim()}\nThe next message resumes the session, which rebuilds the cache.`, "error");
    this.interrupting = false;
    this.patchMeta({ busy: false, status: "exited", thinking: null });
    this.drain(); // the next queued turn respawns with --resume; one crash costs at most one queued item
  }

  refuse(text) {
    this.kill();
    this.cancelPermissions();
    this.settleItems();
    // A respawn would be refused again: drop the queue rather than show messages that never go out.
    for (const q of this.queue.splice(0)) this.unqueueItem(q.id);
    this.addNotice(text, "error");
    this.patchMeta({ busy: false, status: "exited", thinking: null, queued: 0 });
  }

  // No result arrives for a turn whose process is gone.
  settleItems() {
    for (const i of this.items) {
      if (i.live) this.patchItem(i.id, { live: false });
      if (i.kind === "tool" && i.status === "running") this.patchItem(i.id, { status: "error" });
      if (i.kind === "command" && i.status === "running" && !i.queued) this.patchItem(i.id, { status: "error" });
    }
    this.cmd = null;
  }

  cancelPermissions() {
    if (!this.perms.size) return;
    for (const id of this.perms.keys()) this.patchItem(id, { status: "cancelled" });
    this.perms.clear();
    if (this.busy) this.patchMeta({ status: "working" }); // onExit/refuse set "exited" right after
  }

  addNotice(text, level) {
    this.addItem({ id: `n${++this.seq}`, kind: "notice", text, level });
  }

  addItem(item) {
    item.at ??= Date.now(); // the time under a message (claude.ai's "now", "2m ago")
    this.items.push(item);
    this.emit({ t: "item", conv: this.id, item });
  }

  patchItem(id, patch) {
    const item = this.items.find((i) => i.id === id);
    if (!item) return;
    Object.assign(item, patch);
    this.emit({ t: "item", conv: this.id, item });
  }

  patchMeta(patch) {
    Object.assign(this.meta, patch);
    this.emit({ t: "meta", conv: this.id, patch });
  }
}
