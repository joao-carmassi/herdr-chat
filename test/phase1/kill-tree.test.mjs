// Conversation.kill() must end the whole claude tree, not only claude itself.
import assert from "node:assert";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kill-tree-"));
const fake = path.join(dir, "fake.mjs").replace(/\\/g, "/");
const pidFile = path.join(dir, "grandchild.pid");
// A fake claude that starts one long-lived grandchild, like an MCP server.
fs.writeFileSync(fake, `import { spawn } from "node:child_process"; import fs from "node:fs";
const g = spawn(process.execPath, ["-e", "setInterval(()=>{},1e6)"], { stdio: "ignore" });
fs.writeFileSync(${JSON.stringify(pidFile)}, String(g.pid)); setInterval(() => {}, 1e6);`);
process.env.HERDR_CHAT_CLAUDE_BIN = `node ${fake}`;

const { Conversation } = await import("file:///" + ROOT + "/sidecar/conversation.mjs");
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const conv = new Conversation({ id: "c1", cwd: dir, emit: () => {} });
conv.send("hi");
const childPid = conv.child.pid;
for (let i = 0; i < 50 && !fs.existsSync(pidFile); i++) await wait(100);
const grand = Number(fs.readFileSync(pidFile, "utf8"));
assert(alive(childPid) && alive(grand), "tree started");
conv.kill();
await wait(1500);
assert(!alive(childPid), "claude stub gone");
assert(!alive(grand), "grandchild gone");
console.log(`kill-tree passed (child ${childPid}, grandchild ${grand})`);
fs.rmSync(dir, { recursive: true, force: true });
process.exit(0);
