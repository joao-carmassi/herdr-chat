// node transcript4.test.mjs — phase 4 additions to the mod's applyEvent (transcript.js).
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const { applyEvent } = await import(pathToFileURL(ROOT + "/transcript.js").href);

const view = {};
const list = [{ name: "compact", desc: "Compact", hint: "", aliases: [], kind: "builtin" }];
applyEvent(view, { t: "snapshot", conv: { id: "c1", slot: "overlay", items: [] } });

// Client-scoped replies are stored for the view; other conversations' replies are ignored.
assert.equal(applyEvent(view, { t: "commands", conv: "c1", list }), false);
assert.equal(view.commands, list);
applyEvent(view, { t: "commands", conv: "c9", list: [] });
assert.equal(view.commands, list);
applyEvent(view, { t: "sessions", conv: "c1", list: [{ sessionId: "s1" }] });
assert.deepEqual(view.sessions, [{ sessionId: "s1" }]);
applyEvent(view, { t: "files", conv: "c1", query: "sr", items: [{ path: "src/" }] });
assert.deepEqual(view.files, { query: "sr", items: [{ path: "src/" }] });
applyEvent(view, { t: "attachment", conv: "c1", path: "C:/p/1.png", name: "1.png" });
assert.deepEqual(view.attachments, [{ path: "C:/p/1.png", name: "1.png" }]);
for (let i = 0; i < 12; i++) applyEvent(view, { t: "attachment", conv: "c1", path: `C:/p/${i}`, name: String(i) });
assert.equal(view.attachments.length, 10, "at most 10 attachments");
applyEvent(view, { t: "export", conv: "c1", text: "# chat" });
assert.equal(view.exported, "# chat");

// A new snapshot of the same slot keeps the command list; another slot drops it.
applyEvent(view, { t: "snapshot", conv: { id: "c2", slot: "overlay", items: [] } });
assert.equal(view.commands, list);
applyEvent(view, { t: "snapshot", conv: { id: "c3", slot: "t1", items: [] } });
assert.equal(view.commands, null);

// Command items stream like other items; a queued user item taken back is removed.
applyEvent(view, { t: "item", conv: "c3", item: { id: "x1", kind: "command", name: "cost", args: "", status: "running", output: "" } });
applyEvent(view, { t: "item", conv: "c3", item: { id: "x1", kind: "command", name: "cost", args: "", status: "done", output: "$0.01" } });
assert.deepEqual(view.conv.items.map((i) => [i.id, i.status]), [["x1", "done"]]);
assert.equal(applyEvent(view, { t: "item", conv: "c3", item: { id: "u1", kind: "user", text: "later", queued: true } }), true);
assert.equal(view.conv.items.length, 2);
assert.equal(applyEvent(view, { t: "item", conv: "c3", item: { id: "u1", kind: "user", text: "later", status: "removed" } }), false);
assert.deepEqual(view.conv.items.map((i) => i.id), ["x1"]);
assert.equal(applyEvent(view, { t: "item", conv: "c3", item: { id: "nope", kind: "user", status: "removed" } }), false);
assert.equal(view.conv.items.length, 1);

// Meta patches carry the new fields.
applyEvent(view, { t: "meta", conv: "c3", patch: { permissionMode: "plan", effort: "low", thinking: 1200, queued: 1 } });
assert.equal(view.conv.permissionMode, "plan");
assert.equal(view.conv.thinking, 1200);

console.log("transcript4 tests passed");
