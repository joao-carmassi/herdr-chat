// Run: node sessions.test.mjs  (uses a temp HERDR_CHAT_CLAUDE_HOME, never ~/.claude)
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder
const home = fs.mkdtempSync(path.join(os.tmpdir(), "hc-sessions-"));
process.env.HERDR_CHAT_CLAUDE_HOME = home;
const S = "file:///" + ROOT + "/sidecar/";
const { projectDir, listSessions, listAllSessions, findSession, loadItems, sessionInfo } = await import(S + "sessions.mjs");

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("PASS", name); };
const J = (...recs) => recs.map((r) => JSON.stringify(r)).join("\n") + "\n";
const cwd = "C:\\Users\\user\\proj";
const dir = projectDir(cwd);
fs.mkdirSync(dir, { recursive: true });
const write = (id, text, mtime) => { const f = path.join(dir, `${id}.jsonl`); fs.writeFileSync(f, text); fs.utimesSync(f, mtime, mtime); return f; };

const user = (content, extra = {}) => ({ type: "user", cwd, message: { role: "user", content }, ...extra });
const asst = (id, content, model = "claude-haiku-5-5") => ({ type: "assistant", cwd, message: { id, model, role: "assistant", content } });
const A = "aaaaaaaa-1111-2222-3333-444444444444", B = "bbbbbbbb-1111-2222-3333-444444444444", C = "cccccccc-1111-2222-3333-444444444444";
const fA = write(A, J({ type: "custom-title", customTitle: "old" }, user("<local-command-caveat>x</local-command-caveat>", { isMeta: true }), user("first prompt A"),
  { type: "ai-title", aiTitle: "ai A" }, { type: "custom-title", customTitle: "Renamed A" }, { type: "last-prompt", lastPrompt: "lp" }), 1000);
write(B, J(user("hello B"), { type: "ai-title", aiTitle: "first ai" }, { type: "last-prompt", lastPrompt: "lp B" }, { type: "ai-title", aiTitle: "Second ai" }), 3000);
write(C, J({ type: "permission-mode", mode: "default" }, user("only the prompt C")), 2000);
write("dddddddd-1111-2222-3333-444444444444", J({ type: "mode", mode: "x" }), 4000); // nothing said: skipped
fs.mkdirSync(path.join(home, "sessions"));
fs.writeFileSync(path.join(home, "sessions", "123.json"), JSON.stringify({ pid: 123, sessionId: C }));

t("projectDir slug", () => {
  assert.equal(path.basename(projectDir("C:\\Users\\user")), "C--Users-user");
  assert.equal(path.dirname(projectDir("x")), path.join(home, "projects"));
});

t("titles: custom > ai > last prompt > first prompt; last occurrence wins", () => {
  const l = listSessions(dir);
  assert.deepEqual(l.map((s) => s.sessionId), [B, C, A], "mtime order, empty session skipped");
  assert.equal(l[2].title, "Renamed A");
  assert.equal(l[0].title, "Second ai");
  assert.equal(l[1].title, "only the prompt C");
  assert.equal(l[1].live, true);
  assert.equal(l[0].live, false);
  assert.equal(l[0].cwd, cwd);
  assert.equal(typeof l[0].updatedAt, "number");
  assert.equal(listSessions(dir, 1).length, 1);
  assert.equal(listAllSessions().length, 3);
});

t("findSession by prefix and full id", () => {
  assert.equal(findSession("aaaa", cwd).file, fA);
  assert.equal(findSession(B, "C:\\elsewhere").sessionId, B, "falls back to every project");
  assert.equal(findSession("zzzz", cwd), null);
  assert.equal(findSession("../x", cwd), null);
  assert.equal(findSession("ab", cwd), null, "prefix too short");
});

t("loadItems mapping", () => {
  const f = write("eeeeeeee-1111-2222-3333-444444444444", J(
    user("What is in hello.txt?"),
    user("<local-command-caveat>c</local-command-caveat>", { isMeta: true }),
    asst("m1", [{ type: "thinking", thinking: "" }]),
    asst("m1", [{ type: "text", text: "Let me read it." }]),
    asst("m1", [{ type: "tool_use", id: "tu1", name: "Read", input: { file_path: "C:/x/hello.txt" } }]),
    user([{ type: "tool_result", tool_use_id: "tu1", content: "PINEAPPLE", is_error: false }]),
    asst("m2", [{ type: "text", text: "It says PINEAPPLE." }]),
    asst("m2", [{ type: "text", text: "Second block." }]),
    { type: "system", subtype: "compact_boundary", compactMetadata: { preTokens: 900, postTokens: 100 } },
    user("summary...", { isCompactSummary: true }),
    user("<command-name>/compact</command-name>\n<command-message>compact</command-message>\n<command-args>keep it</command-args>"),
    user("<local-command-stdout>Compacted </local-command-stdout>"),
    user("<command-name>/model</command-name>\n<command-args>haiku</command-args>"),
    asst("s1", [{ type: "text", text: "Set model to Haiku" }], "<synthetic>"),
    user([{ type: "text", text: "[Attached: red.png]" }, { type: "image", source: { type: "base64", media_type: "image/png", data: "x" } }, { type: "text", text: "Color?" }]),
    user([{ type: "text", text: "[Request interrupted by user]" }]),
  ), 500);
  const items = loadItems(f);
  assert.deepEqual(items.map((i) => i.kind), ["user", "text", "tool", "text", "text", "compact", "command", "command", "user", "notice"]);
  assert.equal(items[9].text, "Interrupted");
  assert.equal(items[0].text, "What is in hello.txt?");
  assert.deepEqual([items[2].status, items[2].output, items[2].summary], ["ok", "PINEAPPLE", "C:/x/hello.txt"]);
  assert.deepEqual([items[3].id, items[4].id], ["m2:t0", "m2:t1"]);
  assert.deepEqual([items[5].pre, items[5].post], [900, 100]);
  assert.deepEqual([items[6].name, items[6].args, items[6].output, items[6].status], ["compact", "keep it", "Compacted", "done"]);
  assert.deepEqual([items[7].name, items[7].output], ["model", "Set model to Haiku"]);
  assert.deepEqual(items[8].attachments, [{ name: "red.png", kind: "image" }]);
  assert.equal(items[8].text, "Color?");
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  assert.equal(loadItems(f, 2).length, 2);
  assert.ok(items.every((i) => i.kind !== "text" || i.live === false));
});

t("loadItems turns leading @path lines into file attachments", () => {
  const f = write("eeeeeeee-1111-2222-3333-555555555555", J(
    user([{ type: "text", text: '@C:\\x\\notas.txt\n@"C:\\my dir\\b.md"\n\nDescribe them.' }]),
    user("@someone said hi"),
  ), 500);
  const items = loadItems(f);
  assert.deepEqual(items[0].attachments, [{ name: "notas.txt", kind: "file", path: "C:\\x\\notas.txt" }, { name: "b.md", kind: "file", path: "C:\\my dir\\b.md" }]);
  assert.equal(items[0].text, "Describe them.");
  assert.equal(items[1].text, "@someone said hi");
  assert.equal(items[1].attachments, undefined);
});

t("sessionInfo reads only the tail for titles (large file)", () => {
  const big = J(user("first")) + J({ type: "x", pad: "y".repeat(300 * 1024) }) + J({ type: "custom-title", customTitle: "tail title" });
  const f = write("ffffffff-1111-2222-3333-444444444444", big, 100);
  assert.equal(sessionInfo(f).title, "tail title");
});

fs.rmSync(home, { recursive: true, force: true });
console.log(`sessions tests passed (${n})`);
