// node conversation4.test.mjs — Conversation state rules that need no claude process (fixes round).
import assert from "node:assert/strict";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder
const { Conversation } = await import("file:///" + ROOT + "/sidecar/conversation.mjs");

const make = (saved = {}) => {
  const ev = [];
  const c = new Conversation({ id: "c1", slot: "s", cwd: process.cwd(), saved, emit: (o) => ev.push(o) });
  c.turns = [];
  c.writeTurn = (content, cmd) => { c.turns.push(content); c.meta.busy = true; }; // no spawn
  return { c, ev };
};

// bypass never survives a restart; other modes do
assert.equal(make({ permissionMode: "bypassPermissions" }).c.meta.permissionMode, "default");
assert.equal(make({ permissionMode: "plan" }).c.meta.permissionMode, "plan");

// system/status carries mode changes the CLI makes itself
{ const { c } = make(); c.onLine({ type: "system", subtype: "status", status: null, permissionMode: "acceptEdits" });
  assert.equal(c.meta.permissionMode, "acceptEdits");
  c.onLine({ type: "system", subtype: "status", permissionMode: "bogus" });
  assert.equal(c.meta.permissionMode, "acceptEdits"); }

// a cancelled last permission leaves "blocked"
{ const { c } = make(); c.meta.busy = true;
  c.onPermission("p1", { tool_name: "Bash", input: {} });
  assert.equal(c.meta.status, "blocked");
  c.onLine({ type: "control_cancel_request", request_id: "p1" });
  assert.equal(c.meta.status, "working");
  c.onPermission("p2", { tool_name: "Bash", input: {} });
  c.cancelPermissions();
  assert.equal(c.meta.status, "working"); }

// claude exiting mid-turn sends the next queued message; a refusal drops the queue
{ const { c } = make(); const child = { pid: 0 }; c.child = child; c.meta.busy = true;
  c.send("q1"); c.send("q2");
  assert.equal(c.queue.length, 2);
  c.onExit(child, 1);
  assert.equal(c.turns.length, 1);
  assert.equal(c.queue.length, 1);
  assert.equal(c.items.find((i) => i.text === "q1").queued, false); }
{ const { c, ev } = make(); c.meta.busy = true; c.send("q1");
  c.refuse("no");
  assert.equal(c.queue.length, 0);
  assert.ok(!c.items.some((i) => i.kind === "user"));
  assert.ok(ev.some((e) => e.t === "item" && e.item.status === "removed"));
  assert.equal(c.meta.queued, 0); }

// auto-compaction gets a divider; /compact only its command output
{ const { c } = make(); c.onLine({ type: "system", subtype: "compact_boundary", compact_metadata: { pre_tokens: 5, post_tokens: 1 } });
  assert.equal(c.items.filter((i) => i.kind === "compact").length, 1); }

console.log("conversation4 tests passed");
