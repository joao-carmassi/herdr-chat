// Account list/switch through the sidecar, against stub-cswap.mjs. Run: node accounts.test.mjs
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
function __ROOT() { return fileURLToPath(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const dir = path.dirname(fileURLToPath(import.meta.url));
const MOD = ROOT;
const SIDECAR = `${MOD}/sidecar/server.mjs`;
const STUB_CLAUDE = path.join(dir, "..", "..", "phase1", "test", "stub-claude.mjs").replace(/\\/g, "/");
const STUB_CSWAP = path.join(dir, "stub-cswap.mjs").replace(/\\/g, "/");
const CSWAP_STATE = path.join(dir, "stub-cswap-state.json");
const CSWAP_LOG = path.join(dir, "stub-cswap-log.jsonl");
const STATE_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "herdr-chat-acct-"));
const STATE_FILE = path.join(STATE_DIR, "sidecar.json");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = () => (fs.existsSync(CSWAP_LOG) ? fs.readFileSync(CSWAP_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
const switches = () => log().filter((l) => l.argv?.[0] === "switch");
const setState = (o) => fs.writeFileSync(CSWAP_STATE, JSON.stringify({ ...JSON.parse(fs.readFileSync(CSWAP_STATE, "utf8")), ...o }));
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
    this.raw = "";
    this.buf = "";
    this.sock = net.connect(port, "127.0.0.1");
    this.sock.on("data", (d) => {
      this.raw += d.toString("latin1");
      this.buf += d.toString("latin1");
      let nl;
      while ((nl = this.buf.indexOf("\n")) !== -1) {
        this.msgs.push(JSON.parse(this.buf.slice(0, nl)));
        this.buf = this.buf.slice(nl + 1);
      }
    });
    this.sock.on("error", () => {});
  }
  send(o) { this.sock.write(JSON.stringify(o) + "\n"); }
  mark() { return this.msgs.length; }
  waitFrom(n, pred, ms, what) { return until(() => this.msgs.slice(n).find(pred), ms, what); }
}

const results = [];
async function test(name, fn) {
  try { const info = await fn(); results.push(true); console.log(`PASS ${name}${info ? " - " + info : ""}`); }
  catch (e) { results.push(false); console.log(`FAIL ${name}: ${e.stack}`); }
}

fs.rmSync(CSWAP_LOG, { force: true });
fs.writeFileSync(CSWAP_STATE, JSON.stringify({ active: 1 }));

await test("0 toPublic drops private fields and survives odd input", async () => {
  const { toPublic } = await import(pathToFileURL(`${MOD}/sidecar/accounts.mjs`).href);
  assert.deepEqual(toPublic(null), { active: null, list: [] });
  assert.deepEqual(toPublic({ activeAccountNumber: "1", accounts: [{ number: 2, email: "x@y.z", alias: "" }, { email: "n@o.p" }] }),
    { active: null, list: [{ number: 2, alias: null, label: "#2", five: null, seven: null, disabled: false }] });
});

const sidecar = spawn(process.execPath, [SIDECAR], {
  env: { ...process.env, HERDR_CHAT_CLAUDE_BIN: `node ${STUB_CLAUDE}`, HERDR_CHAT_CSWAP_BIN: `node ${STUB_CSWAP}`,
    HERDR_CHAT_STATE_DIR: STATE_DIR, HERDR_CHAT_IDLE_MS: "1500", CLAUDE_CONFIG_DIR: "C:/x" },
  stdio: ["ignore", "ignore", "pipe"],
});
sidecar.stderr.on("data", (d) => process.stderr.write(`[sidecar] ${d}`));
const state = await until(() => fs.existsSync(STATE_FILE) && JSON.parse(fs.readFileSync(STATE_FILE, "utf8")), 5000, "state file");
const a = new Client(state.port), b = new Client(state.port);
a.send({ t: "hello", v: 1, token: state.token });
b.send({ t: "hello", v: 1, token: state.token });
await until(() => a.msgs.length && b.msgs.length, 3000, "welcome");

await test("1 accounts: 3 entries, active 1, qf on 3, no @ on the wire", async () => {
  const n = a.mark();
  a.send({ t: "accounts" });
  const m = await a.waitFrom(n, (x) => x.t === "accounts", 4000, "accounts");
  assert.equal(m.active, 1);
  assert.deepEqual(m.list.map((x) => x.label), ["#1", "#2", "qf"]);
  assert.deepEqual(m.list[1], { number: 2, alias: null, label: "#2", five: 10, seven: 22, disabled: true });
  assert.ok(!a.raw.includes("@") && !a.raw.includes("Org") && !a.raw.includes("uuid"), "private data leaked");
  assert.equal(log().find((l) => l.argv).hasClaudeConfigDir, false);
});

await test("2 switch-account 3 broadcasts active 3", async () => {
  const na = a.mark(), nb = b.mark();
  a.send({ t: "switch-account", number: 3 });
  const [ma, mb] = await Promise.all([
    a.waitFrom(na, (x) => x.t === "accounts", 4000, "a accounts"),
    b.waitFrom(nb, (x) => x.t === "accounts", 4000, "b accounts"),
  ]);
  assert.equal(ma.active, 3);
  assert.equal(mb.active, 3);
  assert.equal(ma.switched, 3, "switch reply is tagged");
  const sw = switches();
  assert.equal(sw.length, 1);
  assert.deepEqual(sw[0].argv, ["switch", "3", "--json"]);
  assert.equal(sw[0].hasClaudeConfigDir, false);
  assert.ok(!a.raw.includes("@") && !b.raw.includes("@"));
});

await test("3 bad numbers give an error and never run switch", async () => {
  const before = switches().length;
  for (const number of ["1; x", 99, 1.5, null, "3"]) {
    const n = a.mark();
    a.send({ t: "switch-account", number });
    const m = await a.waitFrom(n, (x) => x.t === "error" || x.t === "accounts", 4000, `reply to ${number}`);
    assert.equal(m.t, "error", `number ${JSON.stringify(number)}`);
    assert.equal(m.message, "unknown account");
    assert.equal(m.op, "switch-account");
  }
  assert.equal(switches().length, before);
});

await test("4 cswap failure gives a redacted error", async () => {
  setState({ failNext: true });
  const n = a.mark();
  a.send({ t: "accounts" });
  const m = await a.waitFrom(n, (x) => x.t === "error", 4000, "error");
  assert.ok(!m.message.includes("@"), m.message);
  assert.match(m.message, /<account>/);
});

await test("5 back-to-back switches run one cswap at a time", async () => {
  setState({ slowSwitchMs: 250 });
  const start = log().length;
  const n = a.mark();
  a.send({ t: "switch-account", number: 1 });
  a.send({ t: "switch-account", number: 2 });
  await until(() => a.msgs.slice(n).filter((x) => x.t === "accounts").length === 2, 6000, "two accounts replies");
  const replies = a.msgs.slice(n).filter((x) => x.t === "accounts").map((x) => x.active);
  // Each reply is a fresh list, so it shows the account that is active by then: the last one is 2.
  assert.equal(replies.at(-1), 2);
  // Each start line must be followed by its own end line before the next start.
  const lines = log().slice(start);
  for (let i = 0; i < lines.length; i += 2) {
    assert.ok(lines[i].argv && lines[i + 1]?.end === lines[i].argv[0], `interleaved at ${i}: ${JSON.stringify(lines.slice(i, i + 2))}`);
  }
  return `${lines.length / 2} cswap calls, none overlapped`;
});

a.sock.destroy();
b.sock.destroy();
await until(() => sidecar.exitCode !== null, 5000, "sidecar idle exit").catch(() => sidecar.kill());
fs.rmSync(STATE_DIR, { recursive: true, force: true });
const failed = results.filter((r) => !r).length;
console.log(failed ? `${failed} FAILED` : `all ${results.length} passed`);
process.exit(failed ? 1 : 0);
