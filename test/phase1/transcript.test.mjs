// node transcript.test.mjs  — checks the mod's pure protocol helpers.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const { asciiJson, takeLines, applyEvent } = await import(
  pathToFileURL(ROOT + "/transcript.js").href);

// asciiJson: ASCII only, round-trips non-BMP chars and newlines.
const obj = { text: "ção 🚀\nline2", n: 1, del: "\x7f" };
const wire = asciiJson(obj);
assert.ok([...wire].every((c) => c.charCodeAt(0) < 0x7f), "ascii only");
assert.ok(!wire.includes("\n"));
assert.deepEqual(JSON.parse(wire), obj);

// takeLines: lines split across chunks, blank lines dropped.
const bytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0));
const st = { buf: "" };
assert.deepEqual(takeLines(st, bytes('{"a":1}\n{"b"')), ['{"a":1}']);
assert.deepEqual(takeLines(st, bytes(':2}\n\n{"c":3')), ['{"b":2}']);
assert.equal(st.buf, '{"c":3');
assert.deepEqual(takeLines(st, bytes("}\n")), ['{"c":3}']);
const big = "x".repeat(20000);
assert.deepEqual(takeLines({ buf: "" }, bytes(big + "\n")), [big]);
// A multibyte char split across reads survives because the wire is escaped ASCII.
const line = asciiJson({ t: "delta", text: "🚀" }) + "\n";
const s2 = { buf: "" };
const got = [...takeLines(s2, bytes(line.slice(0, 20))), ...takeLines(s2, bytes(line.slice(20)))];
assert.equal(JSON.parse(got[0]).text, "🚀");

// applyEvent
const view = {};
assert.equal(applyEvent(view, { t: "welcome", convs: [] }), false);
assert.deepEqual(view.convs, []);
assert.equal(applyEvent(view, { t: "snapshot", conv: { id: "c1", busy: false, items: [] } }), true);
assert.equal(applyEvent(view, { t: "item", conv: "c1", item: { id: "m:t0", kind: "text", text: "Hel", live: true } }), true);
assert.equal(applyEvent(view, { t: "delta", conv: "c1", id: "m:t0", text: "lo" }), true);
assert.equal(view.conv.items[0].text, "Hello");
applyEvent(view, { t: "item", conv: "c1", item: { id: "m:t0", kind: "text", text: "Hello!", live: false } });
assert.equal(view.conv.items.length, 1);
assert.equal(view.conv.items[0].text, "Hello!");
assert.equal(applyEvent(view, { t: "meta", conv: "c1", patch: { busy: true, status: "working" } }), false);
assert.equal(view.conv.status, "working");
assert.equal(applyEvent(view, { t: "item", conv: "c9", item: { id: "x", kind: "user", text: "other" } }), false);
assert.equal(applyEvent(view, { t: "delta", conv: "c1", id: "missing", text: "x" }), false);
assert.equal(view.conv.items.length, 1);
applyEvent(view, { t: "error", message: "busy" });
assert.equal(view.error, "busy");
applyEvent(view, { t: "item", conv: "c1", item: { id: "u2", kind: "user", text: "ok" } });
assert.equal(view.error, null);

// accounts: stores the list; only the tagged reply to a switch ends "switching" (a crossing refresh doesn't).
const list = [{ number: 1, label: "#1" }, { number: 3, label: "qf" }];
const v2 = { switching: true, pendingSwitch: 3, accountsOpen: true };
assert.equal(applyEvent(v2, { t: "accounts", active: 1, list }), false);
assert.deepEqual(v2, { switching: true, pendingSwitch: 3, accountsOpen: true, accounts: { active: 1, list } });
applyEvent(v2, { t: "accounts", switched: 3, active: 3, list });
assert.deepEqual(v2, { switching: false, pendingSwitch: null, accountsOpen: false, accounts: { active: 3, list } });
const v3 = { accountsOpen: true, pendingSwitch: 3, switching: false };
applyEvent(v3, { t: "accounts", active: 1, list });
applyEvent(v3, { t: "accounts", switched: 1, active: 1, list }); // another client's switch
assert.equal(v3.accountsOpen, true);
assert.equal(v3.pendingSwitch, 3, "a refresh or someone else's switch keeps an open confirmation");
const v4 = { accountsOpen: true, pendingSwitch: 3, switching: true };
applyEvent(v4, { t: "accounts", switched: 3, active: 1, list }); // cswap did not move
assert.equal(v4.switching, false);
assert.equal(v4.accountsOpen, true);

console.log("transcript tests passed");
