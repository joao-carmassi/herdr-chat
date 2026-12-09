// node slash.test.mjs — the mod's pure composer helpers (slash.js).
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import fs from "node:fs";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const MOD = ROOT;
const { parseSlash, slashQuery, rank, resolve, mentionAt, nextMode, ago, kTokens, score, keywordSpans } = await import(pathToFileURL(`${MOD}/slash.js`).href);

// parseSlash
assert.deepEqual(parseSlash("/model  haiku "), { name: "model", args: "haiku" });
assert.deepEqual(parseSlash("/compact"), { name: "compact", args: "" });
assert.deepEqual(parseSlash("/Compact keep the plan\nand tests"), { name: "Compact", args: "keep the plan\nand tests" });
assert.deepEqual(parseSlash("/mcp__SignalRGB__status"), { name: "mcp__SignalRGB__status", args: "" });
assert.deepEqual(parseSlash("/plugin:cmd x"), { name: "plugin:cmd", args: "x" });
assert.deepEqual(parseSlash("/mcp__srv__prompt"), { name: "mcp__srv__prompt", args: "" });
for (const bad of ["/ x", "a /b", "//x", "/", "", " /x", null]) assert.equal(parseSlash(bad), null, String(bad));

// slashQuery: open only while there is no space yet
assert.equal(slashQuery("/"), "");
assert.equal(slashQuery("/Co"), "co");
assert.equal(slashQuery("/model "), null);
assert.equal(slashQuery("hi /x"), null);
assert.equal(slashQuery("//"), null);

// rank: prefix > word start > substring > subsequence; ties keep catalog order (claude.ai's "/d")
const cat = [
  { name: "add-dir" }, { name: "dashboard" }, { name: "design" }, { name: "doc" }, { name: "explain-usage" },
  { name: "deep-research" }, { name: "slides" }, { name: "clear", aliases: ["reset", "new"] }, { name: "model" },
];
const names = (l) => l.map((e) => e.name);
const d = names(rank(cat, "d"));
assert.deepEqual(d.slice(0, 4), ["dashboard", "design", "doc", "deep-research"], "names starting with d first, catalog order");
assert.ok(d.indexOf("add-dir") > 3 && d.includes("slides"));
assert.ok(!d.includes("clear"));
assert.deepEqual(names(rank(cat, "dir")), ["add-dir"]); // word start
assert.equal(score("add-dir", "dir"), 2);
assert.equal(score("slides", "id"), 3);
assert.equal(score("explain-usage", "eu"), 4);
assert.equal(score("model", "zz"), null);
assert.deepEqual(names(rank(cat, "reset")), ["clear"], "aliases match");
assert.deepEqual(names(rank(cat, "doc")), ["doc"]);
assert.equal(rank(cat, "").length, cat.length);
assert.equal(names(rank(cat, "de"))[0], "design");

// resolve
assert.equal(resolve("NEW", cat).name, "clear");
assert.equal(resolve("model", cat).name, "model");
assert.equal(resolve("nope", cat), null);
assert.equal(resolve("x", null), null);
{ // names keep their case in the catalog; typed in any case they resolve to it
  const up = [{ name: "mcp__SignalRGB__status", aliases: [] }, { name: "MyCmd", aliases: ["MC"] }];
  assert.equal(resolve("mcp__SignalRGB__status", up).name, "mcp__SignalRGB__status");
  assert.equal(resolve("mcp__signalrgb__status", up).name, "mcp__SignalRGB__status");
  assert.equal(resolve("mc", up).name, "MyCmd");
}

// mentionAt: start of text or after whitespace; e-mail-like is not a mention
assert.deepEqual(mentionAt("@src/ma", 7), { start: 0, end: 7, query: "src/ma" });
assert.deepEqual(mentionAt("look at @rea please", 12), { start: 8, end: 12, query: "rea" });
assert.deepEqual(mentionAt("x @", 3), { start: 2, end: 3, query: "" });
assert.equal(mentionAt("mail a@b.com", 12), null);
assert.equal(mentionAt("@a b", 4), null, "cursor past the token");
assert.equal(mentionAt("plain", 5), null);

// nextMode: Shift+Tab cycle, bypass goes back to default
assert.equal(nextMode("default"), "acceptEdits");
assert.equal(nextMode("acceptEdits"), "plan");
assert.equal(nextMode("plan"), "auto");
assert.equal(nextMode("auto"), "default");
assert.equal(nextMode("bypassPermissions"), "default");

// ago / kTokens
const now = 1_000_000_000_000;
assert.equal(ago(now - 10e3, now), "just now");
assert.equal(ago(now - 5 * 60e3, now), "5m ago");
assert.equal(ago(now - 2 * 3600e3, now), "2h ago");
assert.equal(ago(now - 3 * 86400e3, now), "3d ago");
assert.equal(ago(NaN, now), "");
assert.equal(kTokens(1234), "1.2k");
assert.equal(kTokens(42100), "42k");
assert.equal(kTokens(800), "800");

// The real catalog (from the CLI's initialize, built by the sidecar) ranks without errors and resolves its aliases.
const fixture = new URL("./fixtures/initialize.json", import.meta.url);
const commandsJs = `${MOD}/sidecar/commands.mjs`;
if (fs.existsSync(fixture) && fs.existsSync(commandsJs)) {
  const { buildCatalog } = await import(pathToFileURL(commandsJs).href);
  const { initialize, init } = JSON.parse(fs.readFileSync(fixture, "utf8"));
  const list = buildCatalog(initialize, init);
  assert.equal(resolve("reset", list).name, "clear");
  assert.equal(resolve("quit", list).name, "exit");
  assert.ok(rank(list, "comp").some((e) => e.name === "compact"));
  assert.equal(rank(list, "compact")[0].name, "compact");
  assert.ok(list.filter((e) => e.ui).every((e) => ["model", "effort", "resume", "exit", "add-dir", "output-style", "attach"].includes(e.ui)));
}

// keywordSpans: the CLI's colored words, whole words only, never in a /command line or a path
assert.deepEqual(keywordSpans("do it ultracode please"), [{ start: 6, end: 15, word: "ultracode" }]);
assert.deepEqual(keywordSpans("UltraThink, then ultracode").map((k) => k.word), ["ultrathink", "ultracode"]);
for (const none of ["/model ultracode", "ultracodes", "see /ultracode", "ultracode-x", "ultracode.md", "ultracode?", "ultrareview", "", null])
  assert.deepEqual(keywordSpans(none), [], String(none));
assert.equal(keywordSpans("ultracode.").length, 1);
assert.deepEqual(keywordSpans("ultraplan it").map((k) => k.word), ["ultraplan"]);

console.log("slash tests passed");
