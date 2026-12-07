// Drives the sidecar like the mod does, against stub-claude.mjs. Run: node sidecar.test.mjs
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
const STUB_LOG = path.join(dir, "stub-log.jsonl");
const STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "herdr-chat-test-"));
const STATE_FILE = path.join(STATE_DIR, "sidecar.json");
const FIXTURE_TEXT = fs.readFileSync(path.join(dir, "..", "fixtures", "exp2-stream.jsonl"), "utf8").replace(/^\uFEFF/, "")
  .split("\r\n").filter(Boolean).map((l) => JSON.parse(l)).filter((m) => m.type === "assistant")
  .flatMap((m) => m.message.content).filter((b) => b.type === "text").map((b) => b.text).join("");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stubLog = () => (fs.existsSync(STUB_LOG) ? fs.readFileSync(STUB_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
async function until(fn, ms = 3000, what = "condition") {
  const end = Date.now() + ms;
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout waiting for ${what}`);
    await sleep(10);
  }
}

// Minimal mirror of the mod: applies events to a local copy of the conversation.
class Client {
  constructor(port) {
    this.msgs = [];
    this.raw = [];
    this.conv = null;
    this.closed = false;
    this.buf = "";
    this.sock = net.connect(port, "127.0.0.1");
    this.sock.on("data", (d) => {
      this.raw.push(d);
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
    if (m.t === "snapshot") this.conv = structuredClone(m.conv);
    else if (m.t === "item") {
      const i = this.conv.items.findIndex((x) => x.id === m.item.id);
      if (i === -1) this.conv.items.push(m.item); else this.conv.items[i] = m.item;
    } else if (m.t === "delta") this.conv.items.find((x) => x.id === m.id).text += m.text;
    else if (m.t === "meta") Object.assign(this.conv, m.patch);
  }
  send(o) { this.sock.write(JSON.stringify(o) + "\n"); }
  mark() { return this.msgs.length; }
  since(n) { return this.msgs.slice(n); }
  wait(pred, ms, what) { return until(() => this.msgs.find(pred), ms, what); }
  waitFrom(n, pred, ms, what) { return until(() => this.msgs.slice(n).find(pred), ms, what); }
  item(pred) { return this.conv.items.find(pred); }
  async turn(text, ms = 5000) {
    const n = this.mark();
    this.send({ t: "send", conv: this.conv.id, text });
    await this.waitFrom(n, (m) => m.t === "meta" && m.patch.busy === true, ms, `busy true (${text})`);
    await this.waitFrom(n, (m) => m.t === "meta" && m.patch.busy === false, ms, `busy false (${text})`);
    return this.since(n);
  }
}

const results = [];
async function test(name, fn) {
  const t0 = Date.now();
  try { const info = await fn(); results.push({ name, ok: true }); console.log(`PASS ${name} (${Date.now() - t0} ms)${info ? " - " + info : ""}`); }
  catch (e) { results.push({ name, ok: false }); console.log(`FAIL ${name}: ${e.stack}`); }
}

fs.rmSync(STUB_LOG, { force: true });
const sidecar = spawn(process.execPath, [SIDECAR], {
  env: { ...process.env, HERDR_CHAT_CLAUDE_BIN: `node ${path.join(dir, "stub-claude.mjs").replace(/\\/g, "/")}`,
    HERDR_CHAT_STATE_DIR: STATE_DIR, HERDR_CHAT_IDLE_MS: "1500", CLAUDE_CONFIG_DIR: "C:/x",
    ANTHROPIC_API_KEY: "x", CLAUDE_CODE_OAUTH_TOKEN: "x", CLAUDECODE: "1" },
  stdio: ["ignore", "ignore", "pipe"],
});
let sidecarExited = false;
sidecar.on("exit", () => (sidecarExited = true));
sidecar.stderr.on("data", (d) => process.stderr.write(`[sidecar] ${d}`));

const state = await until(() => fs.existsSync(STATE_FILE) && JSON.parse(fs.readFileSync(STATE_FILE, "utf8")), 5000, "state file");
assert.match(state.token, /^[0-9a-f]{64}$/);
let a = new Client(state.port);
a.send({ t: "hello", v: 1, token: state.token });

await test("1 wrong token / HTTP / silence closed with no bytes", async () => {
  const probe = (payload) => new Promise((resolve) => {
    const t0 = Date.now(); let bytes = 0;
    const s = net.connect(state.port, "127.0.0.1", () => payload && s.write(payload));
    s.on("data", (d) => (bytes += d.length));
    s.on("error", () => {});
    s.on("close", () => resolve({ bytes, ms: Date.now() - t0 }));
  });
  const [wrong, http, silent] = await Promise.all([
    probe(JSON.stringify({ t: "hello", v: 1, token: "0".repeat(64) }) + "\n"),
    probe("POST / HTTP/1.1\r\nHost: x\r\n\r\n"),
    probe(null),
  ]);
  for (const r of [wrong, http, silent]) assert.equal(r.bytes, 0);
  assert.ok(silent.ms >= 2900 && silent.ms < 4500, `silent closed after ${silent.ms}`);
  return `wrong ${wrong.ms} ms, http ${http.ms} ms, silent ${silent.ms} ms, 0 bytes each`;
});

await test("2 hello then open: empty snapshot, warm spawn without a turn", async () => {
  const w = await a.wait((m) => m.t === "welcome", 2000, "welcome");
  assert.deepEqual(w.convs, []);
  a.send({ t: "open", slot: "s1", cwd: dir });
  await a.wait((m) => m.t === "snapshot", 2000, "snapshot");
  assert.deepEqual(a.conv.items, []);
  assert.equal(a.conv.busy, false);
  assert.equal(a.conv.cwd, dir);
  await until(() => stubLog().some((l) => l.control === "initialize"), 3000, "initialize");
  assert.ok(!stubLog().some((l) => l.user));
  return `conv ${a.conv.id}, warm process sent initialize only`;
});

await test("3 send hi: streamed text, ASCII wire, busy, quota, cost", async () => {
  const rawStart = a.raw.length;
  const ev = await a.turn("hi");
  const deltas = ev.filter((m) => m.t === "delta");
  assert.ok(deltas.length > 10);
  const busy = ev.filter((m) => m.t === "meta" && "busy" in m.patch).map((m) => m.patch.busy);
  assert.deepEqual(busy, [true, false]);
  const text = a.item((i) => i.kind === "text");
  assert.equal(text.text, FIXTURE_TEXT + " ção 🚀");
  assert.equal(text.live, false);
  for (const b of a.raw.slice(rawStart)) for (const x of b) assert.ok(x < 0x80, `byte ${x}`);
  assert.equal(a.conv.quota.five_hour.utilization, 0.27);
  assert.equal(a.conv.quota.seven_day.utilization, 0.31);
  assert.equal(a.conv.cost, 0.01);
  assert.equal(a.conv.status, "idle");
  assert.ok(a.conv.sessionId.startsWith("stub-"));
  return `${deltas.length} deltas, id ${text.id}, quota ${JSON.stringify(a.conv.quota)}, cost ${a.conv.cost}`;
});

await test("4 second send reuses the process, CLAUDE_CONFIG_DIR removed", async () => {
  await a.turn("hi again");
  const spawns = stubLog().filter((l) => l.argv);
  assert.equal(spawns.length, 1);
  assert.equal(spawns[0].hasClaudeConfigDir, false);
  assert.deepEqual(spawns[0].leaked, []);
  assert.equal(a.conv.cost, 0.02);
  return `spawns=1, argv: ${spawns[0].argv.join(" ")}`;
});

await test("5 tool: allow, deny, always", async () => {
  const out = [];
  for (const decision of ["allow", "deny", "always"]) {
    const n = a.mark();
    a.send({ t: "send", conv: a.conv.id, text: "tool" });
    const p = await a.waitFrom(n, (m) => m.t === "item" && m.item.kind === "permission" && m.item.status === "pending", 3000, "permission");
    assert.equal(p.item.canAlways, true);
    assert.equal(p.item.summary, "echo hi");
    assert.equal(p.item.reason, "Bash needs approval");
    await a.waitFrom(n, (m) => m.t === "meta" && m.patch.status === "blocked", 1000, "blocked");
    a.send({ t: "permission", conv: a.conv.id, id: p.item.id, decision });
    const want = decision === "deny" ? "denied" : "allowed";
    await a.waitFrom(n, (m) => m.t === "item" && m.item.id === p.item.id && m.item.status === want, 2000, want);
    await a.waitFrom(n, (m) => m.t === "meta" && m.patch.busy === false, 3000, "turn end");
    const tool = a.since(n).filter((m) => m.t === "item" && m.item.kind === "tool").at(-1).item;
    assert.equal(tool.status, decision === "deny" ? "error" : "ok");
    if (decision !== "deny") assert.equal(tool.output, "hi");
    out.push(`${decision}: perm ${want}, tool ${tool.status}`);
  }
  const resp = stubLog().filter((l) => l.controlResponse).at(-1).controlResponse.response;
  assert.equal(resp.behavior, "allow");
  assert.equal(resp.updatedPermissions[0].destination, "session");
  assert.deepEqual(resp.updatedInput, { command: "echo hi", description: "say hi" });
  return out.join("; ") + `; always -> destination ${resp.updatedPermissions[0].destination}`;
});

await test("6 /compact", async () => {
  const n = a.mark();
  a.send({ t: "command", conv: a.conv.id, name: "compact", args: "" });
  await a.waitFrom(n, (m) => m.t === "meta" && m.patch.busy === false, 5000, "compact end");
  const ev = a.since(n);
  assert.ok(ev.some((m) => m.t === "meta" && m.patch.status === "compacting"));
  // phase4 fixes: a /compact command carries the numbers itself; the divider is only for auto-compaction.
  assert.ok(!ev.some((m) => m.t === "item" && m.item.kind === "compact"));
  const k = ev.filter((m) => m.t === "item" && m.item.kind === "command" && m.item.name === "compact").at(-1).item;
  assert.match(k.output, /12,000 → 3,000 tokens/);
  return `compact command ${JSON.stringify(k.output)}`;
});

await test("7 slow then interrupt", async () => {
  const n = a.mark();
  a.send({ t: "send", conv: a.conv.id, text: "slow" });
  await a.waitFrom(n, (m) => m.t === "delta", 3000, "first delta");
  const t0 = Date.now();
  a.send({ t: "interrupt", conv: a.conv.id });
  await a.waitFrom(n, (m) => m.t === "meta" && m.patch.busy === false, 2000, "busy false");
  const ms = Date.now() - t0;
  assert.ok(stubLog().some((l) => l.control === "interrupt"));
  assert.ok(!a.conv.items.some((i) => i.live));
  return `busy false ${ms} ms after interrupt, stub logged interrupt`;
});

await test("8 error result", async () => {
  const ev = await a.turn("error");
  const notice = ev.find((m) => m.t === "item" && m.item.kind === "notice").item;
  assert.equal(notice.level, "error");
  assert.equal(a.conv.busy, false);
  return `notice "${notice.text}"`;
});

await test("9 reconnect: snapshot equals event-built state", async () => {
  const items = a.conv.items;
  a.sock.end();
  await until(() => a.closed, 2000, "close");
  const b = new Client(state.port);
  b.send({ t: "hello", v: 1, token: state.token });
  const w = await b.wait((m) => m.t === "welcome", 2000, "welcome");
  assert.equal(w.convs[0].id, a.conv.id);
  b.send({ t: "open", slot: w.convs[0].slot });
  await b.wait((m) => m.t === "snapshot", 2000, "snapshot");
  assert.deepEqual(b.conv.items, items);
  a = b;
  return `${items.length} items equal`;
});

await test("10 model haiku", async () => {
  const n = a.mark();
  a.send({ t: "model", conv: a.conv.id, model: "haiku" });
  await a.waitFrom(n, (m) => m.t === "meta" && m.patch.model === "haiku", 2000, "meta model");
  assert.ok(stubLog().some((l) => l.control === "set_model" && l.model === "haiku"));
  return "set_model logged, meta model haiku";
});

await test("11 crash then resume", async () => {
  const sid = a.conv.sessionId;
  const ev = await a.turn("crash");
  const notice = ev.find((m) => m.t === "item" && m.item.kind === "notice").item;
  assert.match(notice.text, /code 3/);
  assert.match(notice.text, /boom/);
  assert.equal(a.conv.status, "exited");
  await a.turn("hi");
  const spawns = stubLog().filter((l) => l.argv);
  assert.equal(spawns.length, 2);
  const argv = spawns[1].argv;
  assert.equal(argv[argv.indexOf("--resume") + 1], sid);
  assert.equal(argv[argv.indexOf("--model") + 1], "haiku");
  return `notice "${notice.text.split("\n")[0]}", respawn argv has --resume ${sid} --model haiku`;
});

await test("13 elicitation and unknown control requests get replies", async () => {
  await a.turn("elicit");
  const rs = stubLog().filter((l) => l.controlResponse).slice(-2).map((l) => l.controlResponse);
  assert.deepEqual(rs.map((r) => r.subtype).sort(), ["error", "success"]);
  assert.deepEqual(rs.find((r) => r.subtype === "success").response, { action: "decline" });
  return rs.map((r) => r.subtype + (r.error ? `: ${r.error}` : ` ${JSON.stringify(r.response)}`)).join("; ");
});

await test("14 running tool settles when claude dies", async () => {
  await a.turn("toolcrash");
  const tool = a.conv.items.filter((i) => i.kind === "tool").at(-1);
  assert.equal(tool.status, "error");
  assert.equal(a.conv.status, "exited");
  return `tool ${tool.id} -> ${tool.status}`;
});

await test("15 open of the same slot attaches instead of replacing", async () => {
  const b = new Client(state.port);
  b.send({ t: "hello", v: 1, token: state.token });
  await b.wait((m) => m.t === "welcome", 2000, "welcome");
  const n = a.mark();
  b.send({ t: "open", slot: "s1", cwd: dir });
  await b.wait((m) => m.t === "snapshot", 2000, "snapshot");
  assert.equal(b.conv.id, a.conv.id);
  await sleep(100);
  assert.ok(!a.since(n).some((m) => m.t === "snapshot"));
  b.sock.end();
  return `b attached to ${b.conv.id}, a got no snapshot`;
});

await test("16 apiKeySource other than none is refused", async () => {
  a.send({ t: "open", slot: "s2", cwd: dir });
  await until(() => a.conv && a.conv.items.length === 0 && a.conv.id !== "c1", 2000, "new conv");
  await a.turn("apikey");
  const notice = a.conv.items.find((i) => i.kind === "notice");
  assert.match(notice.text, /apiKeySource "ANTHROPIC_API_KEY"/);
  assert.equal(a.conv.status, "exited");
  return `notice "${notice.text}"`;
});

await test("12 idle exit after clients close, even with a permission pending", async () => {
  const n = a.mark();
  a.send({ t: "send", conv: a.conv.id, text: "tool" });
  await a.waitFrom(n, (m) => m.t === "meta" && m.patch.status === "blocked", 3000, "blocked");
  const t0 = Date.now();
  a.sock.end();
  await until(() => sidecarExited, 3000, "sidecar exit");
  assert.equal(fs.existsSync(STATE_FILE), false);
  return `exited ${Date.now() - t0} ms after last client closed, state file gone`;
});

if (!sidecarExited) sidecar.kill();
fs.rmSync(STATE_DIR, { recursive: true, force: true });
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
