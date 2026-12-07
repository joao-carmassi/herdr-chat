// node shutdown-tree.test.mjs — the sidecar's idle shutdown ends claude's children (MCP servers, shells) too.
// Own temp state dir and a fake claude; never the user's sidecar.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hc-shutdown-"));
const fake = path.join(dir, "fake.mjs").replace(/\\/g, "/");
const pidFile = path.join(dir, "grandchild.pid");
fs.writeFileSync(fake, `import { spawn } from "node:child_process"; import fs from "node:fs";
const g = spawn(process.execPath, ["-e", "setInterval(()=>{},1e6)"], { stdio: "ignore" });
fs.writeFileSync(${JSON.stringify(pidFile)}, String(g.pid)); setInterval(() => {}, 1e6);`);
const STATE = path.join(dir, "state");
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const sc = spawn(process.execPath, [ROOT + "/sidecar/server.mjs"], {
  env: { ...process.env, HERDR_CHAT_CLAUDE_BIN: `node ${fake}`, HERDR_CHAT_STATE_DIR: STATE, HERDR_CHAT_CLAUDE_HOME: path.join(dir, "home"), HERDR_CHAT_IDLE_MS: "1500" },
  stdio: "ignore",
});
const exited = new Promise((r) => sc.on("exit", r));
const stateFile = path.join(STATE, "sidecar.json");
for (let i = 0; i < 50 && !fs.existsSync(stateFile); i++) await wait(100);
const { port, token } = JSON.parse(fs.readFileSync(stateFile, "utf8"));
const sock = net.connect(port, "127.0.0.1");
sock.on("error", () => {});
sock.write(JSON.stringify({ t: "hello", v: 2, token }) + "\n");
await wait(200);
sock.write(JSON.stringify({ t: "open", slot: "t1", cwd: dir }) + "\n"); // warm spawn of the fake claude
for (let i = 0; i < 50 && !fs.existsSync(pidFile); i++) await wait(100);
const grand = Number(fs.readFileSync(pidFile, "utf8"));
assert(alive(grand), "grandchild started");
sock.end();
const code = await Promise.race([exited, wait(8000).then(() => "timeout")]);
assert.equal(code, 0, "idle shutdown");
await wait(300);
const left = alive(grand);
if (left) process.kill(grand);
assert(!left, "grandchild ended with the sidecar");
console.log(`shutdown-tree passed (grandchild ${grand})`);
fs.rmSync(dir, { recursive: true, force: true });
