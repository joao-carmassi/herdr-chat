import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { Conversation, MODES, isDir } from "./conversation.mjs";
import { listAccounts, switchAccount } from "./accounts.mjs";
import { EFFORTS } from "./commands.mjs";
import { projectDir, listSessions, listAllSessions } from "./sessions.mjs";
import { pasteImage, cleanPastes, listFiles, rankFiles } from "./attach.mjs";

const STATE_DIR = process.env.HERDR_CHAT_STATE_DIR ?? path.join(process.env.LOCALAPPDATA ?? os.homedir(), "herdr-chat");
const STATE_FILE = path.join(STATE_DIR, "sidecar.json");
const CONVS_FILE = path.join(STATE_DIR, "convs.json");
// The last model, effort, permission mode and output style picked in any chat: a new chat starts with them.
const PREFS_FILE = path.join(STATE_DIR, "prefs.json");
const PREF_KEYS = ["model", "effort", "permissionMode", "outputStyle"];
let prefs = {};
const PASTES = path.join(STATE_DIR, "pastes");
const IDLE_MS = Number(process.env.HERDR_CHAT_IDLE_MS ?? 10 * 60 * 1000);
const HELLO_MS = 3000;
const HELLO_MAX = 4096;
const LINE_MAX = 8 * 1024 * 1024;
const MAX_SLOTS = 50;
const SLOT_RE = /^[A-Za-z0-9_-]{1,64}$/;
const FILES_TTL = 30000;

const token = crypto.randomBytes(32).toString("hex");
const clients = new Set(); // {sock, authed, buf, sub: conv id | null}
const convs = new Map(); // id -> Conversation
const bySlot = new Map(); // slot -> id
let saved = []; // convs.json entries of slots not loaded in memory
let convSeq = 0;
let idleTimer = null;
let saveTimer = null;
let server;

function main() {
  loadConvs();
  loadPrefs();
  cleanPastes(PASTES);
  server = net.createServer(onConnection);
  server.listen(0, "127.0.0.1", () => {
    writeState(server.address().port, token);
    console.error(`herdr-chat sidecar pid ${process.pid} on port ${server.address().port}`);
    scheduleIdleCheck();
  });
  setInterval(sweepIdleConvs, Math.min(IDLE_MS, 60000)).unref();
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

function writeAtomic(file, text) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file); // readers never see half a file
}

function writeState(port, token) {
  writeAtomic(STATE_FILE, JSON.stringify({ port, token, pid: process.pid }));
}

// Another sidecar may have written its own state since; leave that one alone.
function removeState() {
  try { if (JSON.parse(fs.readFileSync(STATE_FILE, "utf8")).pid === process.pid) fs.unlinkSync(STATE_FILE); } catch {}
}

function loadPrefs() {
  try {
    const p = JSON.parse(fs.readFileSync(PREFS_FILE, "utf8"));
    for (const k of PREF_KEYS) if (typeof p?.[k] === "string" && p[k].length <= 128) prefs[k] = p[k];
  } catch {}
}

function savePref(choice) {
  prefs = { ...prefs, ...choice };
  try { writeAtomic(PREFS_FILE, JSON.stringify(prefs)); } catch (e) { console.error(`prefs.json: ${e.message}`); }
}

function loadConvs() {
  try {
    const list = JSON.parse(fs.readFileSync(CONVS_FILE, "utf8"));
    if (Array.isArray(list)) saved = list.filter((e) => SLOT_RE.test(e?.slot ?? "") && typeof e.id === "string");
  } catch {}
  for (const e of saved) convSeq = Math.max(convSeq, Number(/^c(\d+)$/.exec(e.id)?.[1] ?? 0));
}

function saveConvs() {
  clearTimeout(saveTimer);
  saveTimer = null;
  const now = Date.now();
  const live = [...convs.values()].map((c) => ({ ...c.saved(), updatedAt: c.updatedAt ?? now }));
  const slots = new Set(live.map((e) => e.slot));
  let list = [...live, ...saved.filter((e) => !slots.has(e.slot))].sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  if (list.length > MAX_SLOTS) {
    // Drop the oldest slots nobody is looking at.
    const subbed = new Set([...clients].map((c) => convs.get(c.sub)?.slot).filter(Boolean));
    const keep = list.filter((e) => subbed.has(e.slot));
    for (const e of list) if (keep.length < MAX_SLOTS && !subbed.has(e.slot)) keep.push(e);
    const dropped = list.filter((e) => !keep.includes(e));
    for (const e of dropped) {
      const c = convs.get(bySlot.get(e.slot));
      if (c) { c.kill(); convs.delete(c.id); bySlot.delete(e.slot); }
    }
    list = keep;
  }
  saved = list.filter((e) => !bySlot.has(e.slot));
  try { writeAtomic(CONVS_FILE, JSON.stringify(list)); } catch (e) { console.error(`convs.json: ${e.message}`); }
}

function scheduleSave() {
  if (!saveTimer) saveTimer = setTimeout(saveConvs, 500);
}

const SAVED_META = ["sessionId", "title", "model", "effort", "permissionMode", "outputStyle", "addDirs"];

function makeConv(slot, cwd, entry) {
  const id = entry?.id && !convs.has(entry.id) ? entry.id : `c${++convSeq}`;
  const conv = new Conversation({ id, slot, cwd, saved: entry ?? { ...prefs }, emit: (obj) => onConvEvent(conv, obj), onChoice: savePref });
  conv.updatedAt = entry?.updatedAt ?? Date.now();
  convs.set(id, conv);
  bySlot.set(slot, id);
  saved = saved.filter((e) => e.slot !== slot);
  scheduleSave();
  return conv;
}

function onConvEvent(conv, obj) {
  toSubscribers(conv, obj);
  if (obj.t === "snapshot" || (obj.t === "meta" && SAVED_META.some((k) => k in obj.patch))) {
    conv.updatedAt = Date.now();
    scheduleSave();
  }
  if (obj.t === "meta" && obj.patch.busy === false) {
    conv.idleSince = Date.now();
    scheduleIdleCheck();
  }
}

function onConnection(sock) {
  const client = { sock, authed: false, buf: Buffer.alloc(0), sub: null };
  const helloTimer = setTimeout(() => sock.destroy(), HELLO_MS);
  sock.on("error", () => {});
  sock.on("close", () => {
    clearTimeout(helloTimer);
    if (clients.delete(client)) {
      unsubscribe(client);
      scheduleIdleCheck();
    }
  });
  sock.on("data", (chunk) => {
    client.buf = Buffer.concat([client.buf, chunk]);
    let nl;
    while ((nl = client.buf.indexOf(0x0a)) !== -1) {
      const line = client.buf.subarray(0, nl).toString("utf8");
      client.buf = client.buf.subarray(nl + 1);
      if (!client.authed) {
        if (!authenticate(client, line)) return sock.destroy();
        clearTimeout(helloTimer);
        continue;
      }
      let msg;
      try { msg = JSON.parse(line); } catch { write(sock, { t: "error", message: "bad JSON" }); continue; }
      if (msg && typeof msg === "object") handle(client, msg);
    }
    if (client.buf.length > (client.authed ? LINE_MAX : HELLO_MAX)) sock.destroy();
  });
}

function authenticate(client, line) {
  if (line.length > HELLO_MAX) return false;
  let msg;
  try { msg = JSON.parse(line); } catch { return false; }
  if (msg?.t !== "hello" || typeof msg.token !== "string") return false;
  const a = Buffer.from(msg.token), b = Buffer.from(token);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return false;
  client.authed = true;
  clients.add(client);
  clearTimeout(idleTimer);
  write(client.sock, { t: "welcome", v: 2, convs: [...convs.values()].map((c) => ({ id: c.id, slot: c.slot, cwd: c.cwd, busy: c.busy, title: c.meta.title })) });
  return true;
}

function subscribe(client, conv) {
  unsubscribe(client);
  client.sub = conv.id;
}

function unsubscribe(client) {
  const conv = convs.get(client.sub);
  client.sub = null;
  if (conv && !subscribers(conv).length) conv.idleSince = Date.now();
}

const subscribers = (conv) => [...clients].filter((c) => c.sub === conv.id);

function handle(client, msg) {
  const fail = (message, op) => write(client.sock, { t: "error", conv: msg.conv, ...(op ? { op } : {}), message });
  const reply = (obj) => write(client.sock, obj);
  // Accounts belong to the PC, not to a conversation.
  if (msg.t === "accounts") {
    return listAccounts().then((a) => reply({ t: "accounts", ...a }), (e) => fail(e.message));
  }
  if (msg.t === "switch-account") {
    // Tagged, so a client tells the end of its switch apart from a list refresh that crossed it.
    return switchAccount(msg.number).then((a) => broadcast({ t: "accounts", switched: msg.number, ...a }),
      (e) => write(client.sock, { t: "error", op: "switch-account", message: e.message }));
  }
  if (msg.t === "open") {
    if (typeof msg.slot !== "string" || !SLOT_RE.test(msg.slot)) return fail("bad slot");
    let conv = convs.get(bySlot.get(msg.slot));
    if (!conv) {
      const entry = saved.find((e) => e.slot === msg.slot);
      conv = makeConv(msg.slot, isDir(entry?.cwd) ? entry.cwd : existingDir(msg.cwd), entry);
      conv.restoreHistory();
    }
    subscribe(client, conv);
    reply({ t: "snapshot", conv: conv.snapshot() });
    if (conv.catalog.length) reply({ t: "commands", conv: conv.id, list: conv.catalog });
    conv.ensure(); // warm spawn: initialize fills commands, models and modes before the first message
    return;
  }
  const conv = convs.get(msg.conv);
  if (!conv) return fail("unknown conversation");
  const str = (v, max) => typeof v === "string" && v.length <= max;
  switch (msg.t) {
    case "new":
      subscribe(client, conv);
      return conv.reset(msg.cwd !== undefined ? existingDir(msg.cwd) : undefined);
    case "send": {
      // op "send": the mod puts the rejected text and attachments back in the composer.
      if (typeof msg.text !== "string") return fail("empty message", "send");
      const atts = msg.attachments ?? [];
      if (!Array.isArray(atts) || atts.length > 10) return fail("too many attachments", "send");
      if (!msg.text.trim() && !atts.length) return fail("empty message", "send");
      if (msg.text.startsWith("/")) return fail("use command", "send");
      try { conv.send(msg.text, atts); } catch (e) { fail(e.message, "send"); }
      return;
    }
    case "command":
      if (!str(msg.name, 64) || !str(msg.args ?? "", 100000)) return fail("bad command", "command");
      return conv.runCommand(msg.name, msg.args ?? "", reply).catch((e) => fail(e.message, "command"));
    case "interrupt": return conv.interrupt();
    case "unqueue": if (!conv.unqueue(msg.id)) fail("not queued"); return;
    case "send-now": if (!conv.sendNow(msg.id)) fail("not queued"); return;
    case "permission": {
      if (!["allow", "always", "deny"].includes(msg.decision)) return fail("bad decision");
      const a = msg.answers;
      if (a !== undefined && (typeof a !== "object" || a === null || Array.isArray(a) || Object.values(a).some((v) => typeof v !== "string"))) return fail("bad answers");
      if (!conv.decide(msg.id, msg.decision, a)) fail("no such permission request");
      return;
    }
    case "model":
      if (!conv.validModel(msg.model)) return fail("bad model");
      return conv.setModel(msg.model).catch((e) => fail(e.message, "model"));
    case "effort":
      if (!EFFORTS.includes(msg.level)) return fail("bad effort");
      return conv.setEffort(msg.level).catch((e) => fail(e.message, "effort"));
    case "mode":
      if (!MODES.includes(msg.mode)) return fail("bad mode");
      return conv.setMode(msg.mode).catch((e) => fail(e.message, "mode"));
    case "output-style":
      if (!str(msg.style, 64)) return fail("bad style");
      return conv.setOutputStyle(msg.style).catch((e) => fail(e.message, "output-style"));
    case "add-dir":
      try { conv.addNotice(conv.addDir(msg.path), "info"); } catch (e) { fail(e.message, "add-dir"); }
      return;
    case "sessions": {
      const list = msg.all ? listAllSessions(50) : listSessions(projectDir(conv.cwd), 50);
      return reply({ t: "sessions", conv: conv.id, list });
    }
    case "resume":
      if (!str(msg.sessionId, 64)) return fail("bad session", "resume");
      try { subscribe(client, conv); conv.resume(msg.sessionId, isDir(msg.cwd) ? msg.cwd : undefined); } catch (e) { fail(e.message, "resume"); }
      return;
    case "files": {
      if (!str(msg.query ?? "", 200)) return fail("bad query");
      const q = msg.query ?? "";
      return filesFor(conv).then((files) => reply({ t: "files", conv: conv.id, query: q, items: rankFiles(files, q).map((p) => ({ path: p })) }),
        (e) => fail(e.message));
    }
    case "paste-image": {
      fs.mkdirSync(PASTES, { recursive: true });
      const out = path.join(PASTES, `paste-${Date.now()}-${crypto.randomBytes(3).toString("hex")}.png`);
      return pasteImage(out).then((ok) => (ok ? reply({ t: "attachment", conv: conv.id, path: out, name: path.basename(out) })
        : fail("The clipboard holds no image", "paste-image")));
    }
    case "context": return conv.refreshContext().catch((e) => fail(e.message));
    default: return fail(`unknown message ${msg.t}`);
  }
}

// Cached per conv for FILES_TTL; the cwd can change with new/resume.
function filesFor(conv) {
  const c = conv.filesCache;
  if (c && c.cwd === conv.cwd && Date.now() - c.at < FILES_TTL) return c.promise;
  const promise = listFiles(conv.cwd);
  conv.filesCache = { cwd: conv.cwd, at: Date.now(), promise };
  return promise;
}

function existingDir(cwd) {
  return isDir(cwd) ? cwd : os.homedir();
}

// The mod reads bytes with fromCharCode and has no UTF-8 decoder, so every line is ASCII.
function asciiJson(obj) {
  return JSON.stringify(obj).replace(/[^\x00-\x7e]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

function write(sock, obj) {
  if (!sock.destroyed) sock.write(asciiJson(obj) + "\n");
}

function toSubscribers(conv, obj) {
  const line = asciiJson(obj) + "\n";
  for (const c of clients) if (c.sub === conv.id && !c.sock.destroyed) c.sock.write(line);
}

function broadcast(obj) {
  const line = asciiJson(obj) + "\n";
  for (const c of clients) if (!c.sock.destroyed) c.sock.write(line);
}

// A conversation nobody looks at and that is not running a turn gives its process back after IDLE_MS.
// A turn blocked on a permission nobody can answer (its tab closed) is interrupted; the next sweep kills it.
function sweepIdleConvs() {
  const now = Date.now();
  for (const conv of convs.values()) {
    if (!conv.child || subscribers(conv).length || now - (conv.idleSince ?? 0) < IDLE_MS) continue;
    if (!conv.busy) conv.kill();
    else if (conv.perms.size > 0) conv.interrupt();
  }
}

function scheduleIdleCheck() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (clients.size > 0) return;
    // A turn waiting on a permission nobody can answer counts as idle.
    if ([...convs.values()].every((c) => !c.busy || c.perms.size > 0)) shutdown();
    else scheduleIdleCheck();
  }, IDLE_MS);
}

function shutdown() {
  try { saveConvs(); } catch {}
  for (const c of convs.values()) c.kill(true); // async taskkill would die with process.exit below
  removeState();
  server.close();
  process.exit(0);
}

main();
