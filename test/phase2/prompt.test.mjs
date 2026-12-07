// The sidecar passes the openui prompt file to claude, and runs fine without it.
// Run: node prompt.test.mjs (uses phase1/test/stub-claude.mjs; no quota)
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
function __ROOT() { return fileURLToPath(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const STUB_DIR = fileURLToPath(new URL("../phase1/", import.meta.url));
const SIDECAR = ROOT + "/sidecar/server.mjs";
const PROMPT = ROOT + "/sidecar/openui-prompt.md";
const STUB_LOG = path.join(STUB_DIR, "stub-log.jsonl");

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const stubLog = () => (fs.existsSync(STUB_LOG) ? fs.readFileSync(STUB_LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) {
    const v = fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timeout waiting for ${what}`);
    await sleep(10);
  }
}

// Starts a sidecar on the stub, opens a conversation, sends one message and returns the
// stub argv and the assembled assistant text.
async function run(text) {
  fs.rmSync(STUB_LOG, { force: true });
  const stateDir = fs.mkdtempSync(path.join(os.tmpdir(), "herdr-chat-test-"));
  const sidecar = spawn(process.execPath, [SIDECAR], {
    env: { ...process.env, HERDR_CHAT_CLAUDE_BIN: `node ${STUB_DIR}/stub-claude.mjs`, HERDR_CHAT_STATE_DIR: stateDir,
      HERDR_CHAT_IDLE_MS: "1500", CLAUDE_CONFIG_DIR: "C:/x" },
    stdio: ["ignore", "ignore", "pipe"],
  });
  sidecar.stderr.on("data", (d) => process.stderr.write(`[sidecar] ${d}`));
  const msgs = [];
  let sock;
  try {
    const stateFile = path.join(stateDir, "sidecar.json");
    const state = await until(() => fs.existsSync(stateFile) && JSON.parse(fs.readFileSync(stateFile, "utf8")), 5000, "state file");
    sock = net.connect(state.port, "127.0.0.1");
    let buf = "";
    sock.on("data", (d) => {
      buf += d.toString("latin1");
      let nl;
      while ((nl = buf.indexOf("\n")) !== -1) { msgs.push(JSON.parse(buf.slice(0, nl))); buf = buf.slice(nl + 1); }
    });
    const send = (o) => sock.write(JSON.stringify(o) + "\n");
    send({ t: "hello", v: 1, token: state.token });
    await until(() => msgs.find((m) => m.t === "welcome"), 3000, "welcome");
    send({ t: "open", slot: "prompt", cwd: os.tmpdir() });
    const snap = await until(() => msgs.find((m) => m.t === "snapshot"), 3000, "snapshot");
    send({ t: "send", conv: snap.conv.id, text });
    await until(() => msgs.find((m) => m.t === "meta" && m.patch.busy === false), 15000, "turn end");
    const deltas = msgs.filter((m) => m.t === "delta").map((m) => m.text).join("");
    const final = msgs.filter((m) => m.t === "item" && m.item.kind === "text" && !m.item.live).pop()?.item.text;
    return { argv: stubLog().find((l) => l.argv).argv, deltas, final };
  } finally {
    sock?.destroy();
    sidecar.kill();
    await sleep(200);
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
}

let failed = 0;
async function test(name, fn) {
  try { const info = await fn(); console.log(`PASS ${name}${info ? " - " + info : ""}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.stack}`); }
}

await test("1 prompt file is passed; ui deltas hold one closed openui-lang fence", async () => {
  const { argv, deltas, final } = await run("ui");
  const i = argv.indexOf("--append-system-prompt-file");
  assert.ok(i >= 0, "flag present");
  const file = argv[i + 1];
  assert.ok(path.isAbsolute(file) && fs.existsSync(file), file);
  assert.ok(fs.readFileSync(file, "utf8").startsWith("# UI blocks"));
  assert.equal(deltas, final);
  assert.equal((deltas.match(/^```openui-lang$/gm) ?? []).length, 1);
  assert.match(deltas, /\n```\n/);
  return `${deltas.length} chars streamed`;
});

await test("2 without the prompt file: no flag, chat still answers", async () => {
  const away = PROMPT + ".away";
  fs.renameSync(PROMPT, away);
  try {
    const { argv, final } = await run("ui");
    assert.ok(!argv.includes("--append-system-prompt-file"));
    assert.ok(final?.includes("openui-lang"));
  } finally {
    fs.renameSync(away, PROMPT);
  }
});

console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
