// Phase 4 protocol (v2) against stub-claude4.mjs. Own temp state dir and claude home; never the user's sidecar.
// Run: node sidecar4.test.mjs
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
function __ROOT() { return fileURLToPath(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const dir = path.dirname(fileURLToPath(import.meta.url));
const SIDECAR = ROOT + "/sidecar/server.mjs";
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "hc-sidecar4-"));
const STATE_DIR = path.join(TMP, "state");
const STATE_FILE = path.join(STATE_DIR, "sidecar.json");
const HOME = path.join(TMP, "claude-home");
const WORK = path.join(TMP, "work");
const WORK2 = path.join(TMP, "work2");
const ARGV = path.join(TMP, "argv.jsonl");
const LOG = path.join(TMP, "stub.jsonl");
for (const d of [WORK, WORK2, path.join(WORK, "extra")]) fs.mkdirSync(d, { recursive: true });
fs.writeFileSync(path.join(WORK, "hello.txt"), "PINEAPPLE");
fs.writeFileSync(path.join(WORK, "red.png"), Buffer.from([0x89, 0x50, 0x4e, 0x47]));
const PASTE_STUB = path.join(TMP, "paste.mjs");
fs.writeFileSync(PASTE_STUB, `import fs from "node:fs"; if (fs.existsSync(${JSON.stringify(path.join(TMP, "empty-clipboard"))})) process.exit(2); fs.writeFileSync(process.argv.at(-1), "png");`);

const fwd = (p) => p.split(path.sep).join("/");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jsonl = (f) => (fs.existsSync(f) ? fs.readFileSync(f, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
async function until(fn, ms = 4000, what = "condition") {
  const end = Date.now() + ms;
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout waiting for ${what}`);
    await sleep(10);
  }
}

class Client {
  constructor(port) {
    this.msgs = [];
    this.convs = new Map();
    this.nonAscii = 0;
    this.buf = "";
    this.closed = false;
    this.sock = net.connect(port, "127.0.0.1");
    this.sock.on("data", (d) => {
      for (const x of d) if (x >= 0x80) this.nonAscii++;
      this.buf += d.toString("latin1");
      let nl;
      while ((nl = this.buf.indexOf("\n")) !== -1) {
        const m = JSON.parse(this.buf.slice(0, nl));
        this.buf = this.buf.slice(nl + 1);
        this.msgs.push(m);
        this.apply(m);
      }
    });
    this.sock.on("close", () => (this.closed = true));
    this.sock.on("error", () => {});
  }
  apply(m) {
    if (m.t === "snapshot") { this.convs.set(m.conv.id, structuredClone(m.conv)); this.cur = m.conv.id; return; }
    const c = this.convs.get(m.conv);
    if (!c) return;
    if (m.t === "item") {
      const i = c.items.findIndex((x) => x.id === m.item.id);
      if (m.item.status === "removed") { if (i !== -1) c.items.splice(i, 1); }
      else if (i === -1) c.items.push(m.item); else c.items[i] = m.item;
    } else if (m.t === "delta") c.items.find((x) => x.id === m.id).text += m.text;
    else if (m.t === "meta") Object.assign(c, m.patch);
  }
  get conv() { return this.convs.get(this.cur); }
  catalogNow() { return this.msgs.filter((m) => m.t === "commands" && m.conv === this.cur).at(-1)?.list ?? []; }
  send(o) { this.sock.write(JSON.stringify(o) + "\n"); }
  mark() { return this.msgs.length; }
  waitFrom(n, pred, ms, what) { return until(() => this.msgs.slice(n).find(pred), ms, what); }
  async hello(token) { this.send({ t: "hello", v: 2, token }); return until(() => this.msgs.find((m) => m.t === "welcome"), 3000, "welcome"); }
  async open(slot, cwd) {
    const n = this.mark();
    this.send({ t: "open", slot, cwd });
    return (await this.waitFrom(n, (m) => m.t === "snapshot", 3000, `snapshot ${slot}`)).conv;
  }
  async idle(n, ms = 5000) { return this.waitFrom(n, (m) => m.t === "meta" && m.patch.busy === false, ms, "turn end"); }
  async cmd(name, args = "", conv = this.cur) {
    const n = this.mark();
    this.send({ t: "command", conv, name, args });
    const m = await this.waitFrom(n, (m) => (m.t === "item" && m.item.kind === "command" && m.item.status !== "running") || (m.t === "error" && m.op === "command"), 5000, `/${name}`);
    return m.t === "error" ? m : m.item;
  }
}

const results = [];
async function test(name, fn) {
  const t0 = Date.now();
  try { const info = await fn(); results.push(true); console.log(`PASS ${name} (${Date.now() - t0} ms)${info ? " - " + info : ""}`); }
  catch (e) { results.push(false); console.log(`FAIL ${name}: ${e.stack}`); }
}

function startSidecar() {
  const p = spawn(process.execPath, [SIDECAR], {
    env: { ...process.env, HERDR_CHAT_CLAUDE_BIN: `node ${fwd(path.join(dir, "stub-claude4.mjs"))}`, HERDR_CHAT_STATE_DIR: STATE_DIR,
      HERDR_CHAT_CLAUDE_HOME: HOME, HERDR_CHAT_IDLE_MS: "60000", HERDR_CHAT_PASTE_CMD: `node ${fwd(PASTE_STUB)}`,
      STUB_ARGV_FILE: ARGV, STUB_LOG: LOG },
    stdio: ["ignore", "ignore", "pipe"],
  });
  p.stderr.on("data", (d) => process.stderr.write(`[sidecar] ${d}`));
  p.exited = new Promise((r) => p.on("exit", r));
  return p;
}
const readState = () => until(() => fs.existsSync(STATE_FILE) && JSON.parse(fs.readFileSync(STATE_FILE, "utf8")), 5000, "state file");

let sidecar = startSidecar();
let state = await readState();
const a = new Client(state.port);
const b = new Client(state.port);
await a.hello(state.token);
const w = await b.hello(state.token);
let A, B; // conv ids

await test("1 welcome v2; two slots, two convs, warm spawn; events reach only subscribers", async () => {
  assert.equal(w.v, 2);
  assert.deepEqual(w.convs, []);
  A = (await a.open("slotA", WORK)).id;
  B = (await b.open("slotB", WORK2)).id;
  assert.notEqual(A, B);
  assert.equal(a.conv.slot, "slotA");
  await until(() => jsonl(ARGV).length === 2, 4000, "two warm spawns");
  const n = b.mark();
  a.send({ t: "send", conv: A, text: "hi A" });
  await a.idle(a.mark() - 1);
  await until(() => a.conv.items.some((i) => i.kind === "text" && i.text === "echo: hi A"), 3000, "echo");
  assert.ok(!b.msgs.slice(n).some((m) => m.conv === A), "b saw nothing of A");
  return `A=${A} B=${B}`;
});

await test("2 commands arrive after open (catalog from initialize, no account)", async () => {
  const cmds = await until(() => a.msgs.find((m) => m.t === "commands" && m.conv === A), 3000, "commands");
  assert.ok(cmds.list.length >= 150);
  assert.ok(cmds.list.some((c) => c.name === "compact" && c.kind === "builtin"));
  // builtin-flagged bundled skills count as skills (get_skills_dialog at spawn, then init)
  assert.equal(a.catalogNow().find((c) => c.name === "simplify")?.kind, "skill");
  assert.ok(!JSON.stringify(a.msgs).includes("secret@"), "account email never sent");
  assert.ok(a.conv.models.some((m) => m.value === "haiku" && m.efforts.length));
  assert.ok(a.conv.models.some((m) => m.overflow === true) && a.conv.models.some((m) => m.value === "opus" && !m.overflow && m.resolvedModel), "model menu fields");
  assert.deepEqual(a.conv.outputStyles.slice(0, 2), ["default", "Proactive"]);
  // a late subscriber gets the cached list right after its snapshot
  const c = new Client(state.port);
  await c.hello(state.token);
  await c.open("slotA");
  const i = c.msgs.findIndex((m) => m.t === "snapshot");
  assert.equal(c.msgs[i + 1]?.t, "commands");
  c.sock.end();
  return `${cmds.list.length} commands`;
});

await test("3 /help, /cost, /model haiku, /status, /context, unknown, send '/x' refused", async () => {
  const help = await a.cmd("help");
  assert.equal(help.status, "done");
  assert.match(help.output, /\| `\/compact/);
  const modelBefore = a.conv.model;
  const cost = await a.cmd("cost");
  assert.equal(cost.output, "Session: 3% used \u00b7 resets 5pm");
  assert.equal(a.conv.model, modelBefore, "synthetic model not applied");
  assert.ok(!a.msgs.some((m) => m.t === "meta" && m.patch.model === "<synthetic>"));
  const model = await a.cmd("model", "haiku");
  assert.equal(model.output, "Model set to Haiku 5.5");
  assert.ok(jsonl(LOG).some((l) => l.control === "set_model" && l.request.model === "haiku"));
  assert.equal(a.conv.model, "haiku");
  const st = await a.cmd("status");
  assert.ok(!st.output.includes("@"), st.output);
  assert.match(st.output, /Version \| 9.9/);
  const ctx = await a.cmd("context");
  assert.equal(ctx.status, "done");
  const unk = await a.cmd("nonexistentcmd");
  assert.equal(unk.t, "error");
  assert.equal(unk.message, "Unknown command /nonexistentcmd");
  const n = a.mark();
  a.send({ t: "send", conv: A, text: "/compact" });
  assert.equal((await a.waitFrom(n, (m) => m.t === "error", 2000, "error")).message, "use command");
  const eff = await a.cmd("effort", "extra");
  assert.equal(eff.output, "Effort set to Extra");
  assert.equal(a.conv.effort, "xhigh");
  const bad = await a.cmd("effort", "huge");
  assert.equal(bad.status, "error");
  const mem = await a.cmd("memory");
  assert.match(mem.output, /User instructions/);
  const perms = await a.cmd("permissions");
  assert.equal(perms.output, "No permission rules.");
  const login = await a.cmd("login");
  assert.match(login.output, /account switcher/);
  const style = await a.cmd("output-style", "concise");
  assert.equal(style.output, "Output style set to Concise");
  const skill = await a.cmd("graphify", "x");
  assert.equal(skill.status, "done");
  const up = await a.cmd("model", "Sonnet");
  assert.equal(up.status, "done", up.output);
  assert.ok(jsonl(LOG).some((l) => l.control === "set_model" && l.request.model === "sonnet"));
  await a.cmd("model", "haiku");
  // a command added after initialize (reload-skills, a new plugin) joins the catalog at the next init
  const rn = a.mark();
  a.send({ t: "send", conv: A, text: "reload" });
  await a.idle(rn);
  assert.equal(a.catalogNow().find((c) => c.name === "fresh-skill")?.kind, "skill");
  assert.ok(!a.catalogNow().some((c) => c.name === "anthropic-skills:docx"), "an alias is not a new command");
  return `cost "${cost.output}", model ${a.conv.model}`;
});

await test("3b /compact: command output and compact item; context meta after result; thinking meta", async () => {
  const k = await a.cmd("compact");
  assert.equal(k.output, "Compacted \u00b7 84,975 \u2192 21,717 tokens");
  assert.ok(!a.conv.items.some((i) => i.kind === "compact"), "no second divider for /compact");
  await until(() => a.conv.context?.percentage === 21, 2000, "context meta");
  const n = a.mark();
  a.send({ t: "send", conv: A, text: "think" });
  await a.idle(n);
  const th = a.msgs.slice(n).filter((m) => m.t === "meta" && "thinking" in m.patch).map((m) => m.patch.thinking);
  assert.deepEqual(th, [50, 1200, null]);
  return `context ${JSON.stringify(a.conv.context)}`;
});

await test("3c /rename, /export (clipboard and file, no overwrite)", async () => {
  const r = await a.cmd("rename", "e2e title");
  assert.equal(r.output, "Renamed to e2e title");
  assert.equal(a.conv.title, "e2e title");
  const n = a.mark();
  const ex = await a.cmd("export");
  assert.equal(ex.output, "Copied to clipboard");
  assert.equal(a.msgs.slice(n).find((m) => m.t === "export").text, "exported transcript");
  const f = await a.cmd("export", "out.txt");
  assert.equal(f.output, `Saved to ${path.join(WORK, "out.txt")}`);
  assert.equal(fs.readFileSync(path.join(WORK, "out.txt"), "utf8"), "exported transcript");
  const again = await a.cmd("export", "out.txt");
  assert.equal(again.status, "error");
  assert.match(again.output, /already exists/);
});

await test("4 queue: send while busy -> queued, sent after result; unqueue; send-now", async () => {
  let n = a.mark();
  a.send({ t: "send", conv: A, text: "slow" });
  await a.waitFrom(n, (m) => m.t === "delta", 3000, "slow streaming");
  a.send({ t: "send", conv: A, text: "q1" });
  a.send({ t: "send", conv: A, text: "q2" });
  a.send({ t: "send", conv: A, text: "q3" });
  await until(() => a.conv.queued === 3, 2000, "3 queued");
  const q = a.conv.items.filter((i) => i.queued);
  assert.deepEqual(q.map((i) => i.text), ["q1", "q2", "q3"]);
  a.send({ t: "unqueue", conv: A, id: q[1].id });
  await until(() => a.conv.queued === 2 && !a.conv.items.some((i) => i.id === q[1].id), 2000, "unqueued");
  // send-now: q3 jumps ahead of q1 and interrupts the slow turn
  n = a.mark();
  a.send({ t: "send-now", conv: A, id: q[2].id });
  await until(() => a.conv.items.some((i) => i.text === "echo: q1"), 6000, "queue drained");
  const users = jsonl(LOG).filter((l) => l.user).map((l) => l.user);
  assert.deepEqual(users.slice(-3), ["slow", "q3", "q1"]);
  assert.ok(!users.includes("q2"));
  assert.ok(jsonl(LOG).some((l) => l.control === "interrupt"));
  assert.equal(a.conv.queued, 0);
  await until(() => !a.conv.busy, 3000, "idle");
  return `order ${users.slice(-3).join(",")}`;
});

await test("5 interrupt keeps the queue", async () => {
  const n = a.mark();
  a.send({ t: "send", conv: A, text: "slow" });
  await a.waitFrom(n, (m) => m.t === "delta", 3000, "slow streaming");
  a.send({ t: "send", conv: A, text: "after stop" });
  await until(() => a.conv.queued === 1, 2000, "queued");
  a.send({ t: "interrupt", conv: A });
  await a.waitFrom(n, (m) => m.t === "item" && m.item.kind === "notice" && m.item.text === "Interrupted", 3000, "interrupted");
  await until(() => a.conv.items.some((i) => i.text === "echo: after stop"), 4000, "queued message sent after the interrupted turn");
  await until(() => !a.conv.busy, 3000, "idle");
});

await test("6 AskUserQuestion answers reach claude; ExitPlanMode item has plan", async () => {
  let n = a.mark();
  a.send({ t: "send", conv: A, text: "ask" });
  const p = await a.waitFrom(n, (m) => m.t === "item" && m.item.kind === "permission" && m.item.status === "pending", 3000, "question");
  assert.deepEqual(p.item.questions[0].options.map((o) => o.label), ["yes", "no"]);
  a.send({ t: "permission", conv: A, id: p.item.id, decision: "allow", answers: { "Yes or no?": "yes" } });
  await a.idle(n);
  const resp = jsonl(LOG).filter((l) => l.askResponse).at(-1).askResponse;
  assert.deepEqual(resp.updatedInput.answers, { "Yes or no?": "yes" });
  assert.equal(resp.updatedInput.questions[0].question, "Yes or no?");
  n = a.mark();
  a.send({ t: "send", conv: A, text: "plan" });
  const pl = await a.waitFrom(n, (m) => m.t === "item" && m.item.kind === "permission" && m.item.status === "pending", 3000, "plan");
  assert.equal(pl.item.plan, "## Plan\n1. do it");
  assert.equal(pl.item.canAlways, true);
  a.send({ t: "permission", conv: A, id: pl.item.id, decision: "always" });
  await a.idle(n);
  const pr = jsonl(LOG).filter((l) => l.planResponse).at(-1).planResponse;
  assert.equal(pr.updatedPermissions[0].destination, "session");
  assert.equal(a.conv.permissionMode, "acceptEdits", "system/status permissionMode followed");
});

await test("6b model/effort/mode/output-style messages; attachments; paste-image; files", async () => {
  let n = a.mark();
  a.send({ t: "mode", conv: A, mode: "plan" });
  await a.waitFrom(n, (m) => m.t === "meta" && m.patch.permissionMode === "plan", 2000, "plan mode");
  a.send({ t: "mode", conv: A, mode: "bogus" });
  assert.equal((await a.waitFrom(n, (m) => m.t === "error", 2000, "bad mode")).message, "bad mode");
  n = a.mark();
  a.send({ t: "effort", conv: A, level: "low" });
  await a.waitFrom(n, (m) => m.t === "meta" && m.patch.effort === "low", 2000, "effort");
  a.send({ t: "model", conv: A, model: "Bad Model!" });
  assert.equal((await a.waitFrom(n, (m) => m.t === "error", 2000, "bad model")).message, "bad model");
  n = a.mark();
  a.send({ t: "output-style", conv: A, style: "nope" });
  assert.equal((await a.waitFrom(n, (m) => m.t === "error", 2000, "bad style")).op, "output-style");
  // attachments
  n = a.mark();
  a.send({ t: "send", conv: A, text: "look", attachments: [{ path: path.join(WORK, "red.png") }, { path: path.join(WORK, "hello.txt") }] });
  await a.idle(n);
  const u = jsonl(LOG).filter((l) => l.user).at(-1);
  assert.deepEqual(u.kinds, ["text", "image", "text"]);
  assert.equal(u.user, `[Attached: red.png]@${path.join(WORK, "hello.txt")}\n\nlook`);
  assert.deepEqual(a.conv.items.filter((i) => i.kind === "user").at(-1).attachments, [{ name: "red.png", kind: "image", path: path.join(WORK, "red.png") }, { name: "hello.txt", kind: "file", path: path.join(WORK, "hello.txt") }]);
  n = a.mark();
  a.send({ t: "send", conv: A, text: "x", attachments: [{ path: path.join(WORK, "missing.png") }] });
  const miss = await a.waitFrom(n, (m) => m.t === "error", 2000, "missing");
  assert.deepEqual([miss.op, /does not exist/.test(miss.message)], ["send", true]);
  // paste-image
  n = a.mark();
  a.send({ t: "paste-image", conv: A });
  const att = await a.waitFrom(n, (m) => m.t === "attachment", 5000, "attachment");
  assert.ok(att.path.startsWith(path.join(STATE_DIR, "pastes")) && fs.existsSync(att.path));
  fs.writeFileSync(path.join(TMP, "empty-clipboard"), "");
  n = a.mark();
  a.send({ t: "paste-image", conv: A });
  const e = await a.waitFrom(n, (m) => m.t === "error", 5000, "no image");
  assert.deepEqual([e.op, e.message], ["paste-image", "The clipboard holds no image"]);
  // files
  n = a.mark();
  a.send({ t: "files", conv: A, query: "hel" });
  const f = await a.waitFrom(n, (m) => m.t === "files", 8000, "files");
  assert.equal(f.query, "hel");
  assert.equal(f.items[0].path, "hello.txt");
  return `paste ${path.basename(att.path)}`;
});

await test("6c add-dir restarts claude with --add-dir and --resume", async () => {
  const before = jsonl(ARGV).length;
  const r = await a.cmd("add-dir", "extra");
  assert.match(r.output, /^Added .*extra \(restarts claude/);
  await until(() => jsonl(ARGV).length === before + 1, 3000, "respawn");
  const argv = jsonl(ARGV).at(-1).argv;
  assert.equal(argv[argv.indexOf("--add-dir") + 1], path.join(WORK, "extra"));
  assert.equal(argv[argv.indexOf("--resume") + 1], a.conv.sessionId);
  const n = a.mark();
  a.send({ t: "add-dir", conv: A, path: path.join(WORK, "nope") });
  assert.equal((await a.waitFrom(n, (m) => m.t === "error", 2000, "bad dir")).op, "add-dir");
});

await test("1b new on A leaves B's process and items alone; /clear = new", async () => {
  let n = b.mark();
  b.send({ t: "send", conv: B, text: "hi B" });
  await b.idle(n);
  const bPid = jsonl(ARGV).find((x) => x.cwd === WORK2).pid;
  const oldSid = a.conv.sessionId;
  n = a.mark();
  a.send({ t: "new", conv: A });
  const snap = await a.waitFrom(n, (m) => m.t === "snapshot", 2000, "snapshot");
  assert.deepEqual(snap.conv.items, []);
  assert.equal(snap.conv.sessionId, null);
  assert.equal(snap.conv.effort, "low", "settings kept");
  assert.equal(snap.conv.permissionMode, "plan");
  assert.ok(!jsonl(LOG).some((l) => l.pid === bPid && l.control === "interrupt"));
  assert.ok(b.conv.items.some((i) => i.text === "echo: hi B"));
  assert.ok(!b.msgs.slice(b.mark() - 3).some((m) => m.t === "snapshot"));
  n = a.mark();
  a.send({ t: "send", conv: A, text: "fresh" });
  await a.idle(n);
  assert.notEqual(a.conv.sessionId, oldSid);
  n = a.mark();
  a.send({ t: "command", conv: A, name: "reset", args: "" });
  const s2 = await a.waitFrom(n, (m) => m.t === "snapshot", 2000, "clear snapshot");
  assert.deepEqual(s2.conv.items, []);
  globalThis.oldSid = oldSid;
});

await test("7 sessions list and resume rebuild history", async () => {
  let n = a.mark();
  a.send({ t: "sessions", conv: A });
  const s = await a.waitFrom(n, (m) => m.t === "sessions", 3000, "sessions");
  const old = s.list.find((x) => x.sessionId === globalThis.oldSid);
  assert.ok(old, JSON.stringify(s.list));
  assert.equal(old.title, "e2e title");
  n = a.mark();
  a.send({ t: "sessions", conv: A, all: true });
  const all = await a.waitFrom(n, (m) => m.t === "sessions", 3000, "all sessions");
  assert.ok(all.list.length >= s.list.length + 1, "B's project too");
  n = a.mark();
  a.send({ t: "resume", conv: A, sessionId: globalThis.oldSid });
  const snap = await a.waitFrom(n, (m) => m.t === "snapshot", 3000, "resume snapshot");
  assert.equal(snap.conv.sessionId, globalThis.oldSid);
  assert.ok(snap.conv.items.some((i) => i.kind === "text" && i.text === "echo: hi A"), "history rebuilt");
  assert.ok(snap.conv.items.some((i) => i.kind === "compact"));
  await until(() => jsonl(ARGV).at(-1).argv.includes(globalThis.oldSid), 3000, "spawn with --resume");
  n = a.mark();
  a.send({ t: "resume", conv: A, sessionId: "zzzzzzzz" });
  assert.equal((await a.waitFrom(n, (m) => m.t === "error", 2000, "bad resume")).op, "resume");
  return `${snap.conv.items.length} items rebuilt`;
});

await test("8 restart the sidecar on the same state dir: same slot resumes with flags", async () => {
  const sid = a.conv.sessionId;
  a.sock.end(); b.sock.end();
  await sleep(700); // convs.json is saved 500 ms after the last change
  sidecar.kill();
  await sidecar.exited;
  const saved = JSON.parse(fs.readFileSync(path.join(STATE_DIR, "convs.json"), "utf8"));
  assert.deepEqual(saved.map((e) => e.slot).sort(), ["slotA", "slotB"]);
  assert.ok(!JSON.stringify(saved).includes("@"));
  fs.rmSync(STATE_FILE, { force: true });
  sidecar = startSidecar();
  state = await readState();
  const c = new Client(state.port);
  globalThis.c = c;
  await c.hello(state.token);
  const before = jsonl(ARGV).length;
  const conv = await c.open("slotA", WORK2);
  assert.equal(conv.id, A);
  assert.equal(conv.cwd, WORK, "saved cwd wins over the open cwd");
  assert.equal(conv.sessionId, sid);
  assert.ok(conv.items.some((i) => i.text === "echo: hi A"), "history from the transcript");
  await until(() => jsonl(ARGV).length === before + 1, 3000, "warm spawn");
  const argv = jsonl(ARGV).at(-1).argv;
  const flag = (f) => argv[argv.indexOf(f) + 1];
  assert.equal(flag("--resume"), sid);
  assert.equal(flag("--effort"), "low");
  assert.equal(flag("--permission-mode"), "plan");
  assert.match(flag("--model"), /haiku/); // the resolved id from system/init
  assert.equal(flag("--add-dir"), path.join(WORK, "extra"));
  await until(() => jsonl(LOG).some((l) => l.pid === jsonl(ARGV).at(-1).pid && l.control === "apply_flag_settings" && l.request.settings.outputStyle === "Concise"), 3000, "output style re-applied");
  globalThis.c = c;
  return `argv ${argv.slice(argv.indexOf("--permission-mode")).join(" ")}`;
});

await test("8b a new slot starts with the last picked model, effort, mode and output style (prefs.json)", async () => {
  const prefs = JSON.parse(fs.readFileSync(path.join(STATE_DIR, "prefs.json"), "utf8"));
  assert.ok(prefs.model && prefs.effort && prefs.permissionMode && prefs.outputStyle, JSON.stringify(prefs));
  const c = globalThis.c;
  const before = jsonl(ARGV).length;
  const conv = await c.open("slotNew", WORK);
  assert.equal(conv.permissionMode, prefs.permissionMode);
  assert.equal(conv.effort, prefs.effort);
  assert.equal(conv.outputStyle, prefs.outputStyle);
  await until(() => jsonl(ARGV).length === before + 1, 3000, "spawn");
  const argv = jsonl(ARGV).at(-1).argv;
  const flag = (f) => argv[argv.indexOf(f) + 1];
  assert.equal(flag("--permission-mode"), prefs.permissionMode);
  assert.equal(flag("--effort"), prefs.effort);
  assert.equal(flag("--model"), prefs.model);
  assert.ok(!argv.includes("--resume"), "a new slot starts a new session");
  return `prefs ${JSON.stringify(prefs)}`;
});

await test("9 ASCII-only wire lines", async () => {
  for (const cl of [a, b, globalThis.c]) assert.equal(cl.nonAscii, 0);
  assert.ok(a.msgs.some((m) => JSON.stringify(m).includes("\u00b7")), "non-ASCII text did travel, escaped");
});

globalThis.c?.sock.end();
sidecar.kill();
await sidecar.exited;
await sleep(300);
fs.rmSync(TMP, { recursive: true, force: true });
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
