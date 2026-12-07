// Run: node commands.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder
const S = "file:///" + ROOT + "/sidecar/";
const { buildCatalog, route, rank, score, helpMarkdown, statusMarkdown, permissionsMarkdown, memoryMarkdown } = await import(S + "commands.mjs");
const fx = JSON.parse(fs.readFileSync(new URL("./fixtures/initialize.json", import.meta.url), "utf8"));
const ascii = (o) => JSON.stringify(o).replace(/[^\x00-\x7e]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

let n = 0;
const t = (name, fn) => { fn(); n++; console.log("PASS", name); };

const cat = buildCatalog(fx.initialize, fx.init);
const by = (name) => cat.find((c) => c.name === name);

t("catalog size, required entries, aliases", () => {
  assert.ok(cat.length >= 150, `${cat.length}`);
  assert.ok(!cat.some((c) => c.name.startsWith("__")), "CLI-internal __ names are hidden");
  for (const k of ["compact", "clear", "help", "cost", "usage", "model", "attach"]) assert.ok(by(k), k);
  assert.deepEqual(by("clear").aliases.sort(), ["new", "reset"]);
  assert.deepEqual(by("exit").aliases, ["quit"]);
  assert.ok(!by("usage").aliases.includes("cost"), "cost alias dropped: it is a command");
  assert.ok(by("usage").aliases.includes("stats"));
  assert.equal(new Set(cat.map((c) => c.name)).size, cat.length);
});

t("kinds and ui", () => {
  assert.equal(by("compact").kind, "builtin");
  assert.equal(by("cost").kind, "builtin");
  assert.equal(by("help").kind, "local");
  assert.equal(by("graphify").kind, "skill");
  assert.equal(by("caveman:caveman").kind, "plugin");
  assert.equal(by("model").ui, "model");
  assert.equal(by("attach").ui, "attach");
  assert.equal(by("compact").ui, undefined);
  // order: local/builtin first, then skills, plugins, mcp
  const order = { local: 0, builtin: 0, skill: 1, plugin: 2, mcp: 3 };
  for (let i = 1; i < cat.length; i++) assert.ok(order[cat[i - 1].kind] <= order[cat[i].kind]);
});

t("without system/init the builtin flag decides", () => {
  const c = buildCatalog(fx.initialize, null);
  assert.equal(c.find((x) => x.name === "compact").kind, "builtin");
  assert.equal(c.find((x) => x.name === "graphify").kind, "skill");
  assert.ok(buildCatalog(null, null).length >= 17);
});

t("every entry ASCII on the wire, desc <= 160, hint <= 40, no newlines", () => {
  for (const c of cat) {
    assert.ok(c.desc.length <= 160 && c.hint.length <= 40, c.name);
    assert.ok(!/\n/.test(c.desc));
    assert.ok(/^[\x00-\x7e]*$/.test(ascii(c)));
  }
});

t("route: every row of the command table", () => {
  const R = (s) => { const [name, ...rest] = s.split(" "); return route(name, rest.join(" "), cat); };
  const cases = [
    ["compact", "cli"], ["compact keep the plan", "cli"], ["cost", "cli"], ["usage", "cli"], ["stats", "cli"], ["context", "cli"],
    ["clear", "local"], ["reset", "local"], ["new", "local"], ["model", "ui"], ["model haiku", "ctl"], ["effort", "ui"],
    ["effort low", "ctl"], ["effort extra", "ctl"], ["effort bogus", "error"], ["help", "local"], ["status", "ctl"], ["resume", "ui"],
    ["resume abcd", "local"], ["exit", "ui"], ["quit", "ui"], ["rename foo bar", "ctl"], ["rename", "cli"], ["mcp", "cli"],
    ["agents", "cli"], ["config", "cli"], ["fast", "cli"], ["doctor", "cli"], ["init", "cli"], ["graphify x", "cli"],
    ["caveman:caveman", "cli"], ["memory", "ctl"], ["permissions", "ctl"], ["export", "ctl"], ["export a.txt", "ctl"],
    ["add-dir", "ui"], ["add-dir C:/x", "local"], ["output-style", "ui"], ["output-style Concise", "ctl"], ["login", "local"],
    ["logout", "local"], ["attach", "ui"], ["nonexistent", "unknown"], ["vim", "unknown"],
  ];
  for (const [s, via] of cases) assert.equal(R(s).via, via, s);
  assert.equal(R("reset").name, "clear");
  assert.equal(R("quit").ui, "exit");
  assert.equal(R("stats").name, "usage");
  assert.deepEqual(R("effort extra").ctl, { subtype: "apply_flag_settings", settings: { effortLevel: "xhigh" } });
  assert.deepEqual(R("model haiku").ctl, { subtype: "set_model", model: "haiku" });
  assert.deepEqual(R("rename foo bar").ctl, { subtype: "rename_session", title: "foo bar" });
  assert.equal(route("MODEL", "  haiku  ", cat).args, "haiku");
  const up = buildCatalog({ commands: [{ name: "mcp__SignalRGB__status", description: "x" }, { name: "MyCmd", description: "y" }] }, null);
  assert.deepEqual([route("mcp__SignalRGB__status", "", up).via, route("mcp__SignalRGB__status", "", up).name], ["cli", "mcp__SignalRGB__status"]);
  assert.equal(route("mycmd", "hi", up).name, "MyCmd");
});

t("rank: prefix > word start > substring > subsequence", () => {
  const names = ["add-dir", "model", "doctor", "md-tools", "compact", "ultra-doc", "redo"];
  const r = rank(names, "d");
  assert.equal(r[0], "doctor");
  assert.deepEqual(r.slice(1, 3).sort(), ["add-dir", "ultra-doc"], "word starts next");
  assert.ok(r.indexOf("ultra-doc") < r.indexOf("model"), "word start before substring");
  assert.ok(!r.includes("compact"));
  assert.equal(score("compact", "cmt"), 1);
  assert.equal(score("compact", "xyz"), 0);
  assert.equal(score("a.b", "("), 0, "regex chars are literal");
});

t("markdown formatters", () => {
  assert.match(helpMarkdown(cat), /\| `\/compact <optional/);
  const st = statusMarkdown({ sections: [{ title: "Session", rows: [{ label: "Version", value: "2" }, { label: "Email", value: "a@b.c" }, { label: "Organization", value: "a@b.c's Organization" }] }] });
  assert.ok(!st.includes("@"), st);
  assert.match(st, /Version \| 2/);
  assert.equal(permissionsMarkdown({ state: { rules: [] } }), "No permission rules.");
  assert.match(permissionsMarkdown({ state: { rules: [{ ruleValue: { toolName: "Bash", ruleContent: "ls" }, ruleBehavior: "allow", source: "session" }] } }), /`Bash\(ls\)` \| allow \| session/);
  assert.match(memoryMarkdown({ files: [{ label: "User instructions", path: "C:\\x\\CLAUDE.md", exists: false }] }), /not created yet/);
});

console.log(`commands tests passed (${n})`);
