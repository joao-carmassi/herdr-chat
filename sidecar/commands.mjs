// Pure: the slash-command catalog and the routing table. Tested by phase4/test/commands.test.mjs.

// Commands the app runs itself, or that the CLI answers "isn't available in this environment".
// `ui`: the mod opens a picker when the command has no arguments.
const LOCAL = [
  { name: "help", desc: "Show the available commands" },
  { name: "clear", desc: "Start a new conversation (the old one stays in Recents)", aliases: ["reset", "new"] },
  { name: "model", desc: "Set the AI model for Claude Code", hint: "<model>", ui: "model" },
  { name: "effort", desc: "Set the effort level for this session", hint: "<low|medium|high|xhigh|max>", ui: "effort" },
  { name: "resume", desc: "Resume an earlier conversation", hint: "<session id>", ui: "resume" },
  { name: "exit", desc: "Close this chat", aliases: ["quit"], ui: "exit" },
  { name: "rename", desc: "Rename the current conversation", hint: "<title>" },
  { name: "status", desc: "Show version, model, session and environment" },
  { name: "memory", desc: "List the memory files (CLAUDE.md) Claude reads" },
  { name: "permissions", desc: "List the permission rules in effect" },
  { name: "export", desc: "Copy the conversation to the clipboard, or save it to a file", hint: "<file>" },
  { name: "add-dir", desc: "Add a working directory", hint: "<path>", ui: "add-dir" },
  { name: "output-style", desc: "Set the output style for this session", hint: "<style>", ui: "output-style" },
  { name: "login", desc: "Sign in to a Claude account" },
  { name: "logout", desc: "Sign out of the Claude account" },
  { name: "attach", desc: "Add files or photos", ui: "attach" },
  // The CLI runs /cost, but it is only an alias of /usage in the initialize list.
  { name: "cost", desc: "Show the plan usage of this session", kind: "builtin" },
];

export const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
const KIND_ORDER = { local: 0, builtin: 0, skill: 1, plugin: 2, mcp: 3 };

const clean = (s, n) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

function kindOf(c, skills) {
  if (c.name.startsWith("mcp__")) return "mcp";
  if (c.name.includes(":")) return "plugin";
  // Before the first turn there is no system/init: fall back to the initialize `builtin` flag.
  if (skills) return skills.has(c.name) || (c.aliases ?? []).some((a) => skills.has(a)) ? "skill" : "builtin";
  return c.builtin ? "builtin" : "skill";
}

// initResp: the `initialize` control response; initMsg: a system/init message, or null.
export function buildCatalog(initResp, initMsg) {
  const skills = Array.isArray(initMsg?.skills) ? new Set(initMsg.skills) : null;
  const byName = new Map();
  for (const c of initResp?.commands ?? []) {
    // "__" names are CLI-internal (e.g. __remote-workflow: server-launched sessions only).
    if (typeof c?.name !== "string" || !c.name || c.name.startsWith("__")) continue;
    byName.set(c.name, {
      name: c.name, desc: clean(c.description, 160), hint: clean(c.argumentHint, 40),
      aliases: Array.isArray(c.aliases) ? c.aliases.filter((a) => typeof a === "string") : [],
      kind: kindOf(c, skills),
    });
  }
  for (const l of LOCAL) {
    const cli = byName.get(l.name);
    const e = { name: l.name, desc: clean(l.desc, 160), hint: clean(l.hint ?? cli?.hint ?? "", 40),
      aliases: [...new Set([...(l.aliases ?? []), ...(cli?.aliases ?? [])])], kind: l.kind ?? "local" };
    if (l.ui) e.ui = l.ui;
    byName.set(l.name, e);
  }
  // An alias that is also a command name (usage's "cost") would make routing ambiguous: the name wins.
  for (const e of byName.values()) e.aliases = e.aliases.filter((a) => !byName.has(a));
  return [...byName.values()].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.name.localeCompare(b.name));
}

// Case-insensitive; route() sends entry.name, the CLI's own case.
export function resolve(name, catalog) {
  const n = String(name ?? "").toLowerCase(), eq = (s) => s.toLowerCase() === n;
  return catalog.find((c) => eq(c.name)) ?? catalog.find((c) => c.aliases.some(eq)) ?? null;
}

// -> {via: "local"|"ctl"|"cli"|"ui"|"unknown", name, args, ...}
export function route(name, args, catalog) {
  args = String(args ?? "").trim();
  const entry = resolve(name, catalog);
  if (!entry) return { via: "unknown", name: String(name ?? ""), args };
  const r = (via, extra = {}) => ({ via, name: entry.name, args, ...extra });
  if (entry.ui && (!args || entry.ui === "exit" || entry.ui === "attach")) return r("ui", { ui: entry.ui });
  switch (entry.name) {
    case "help": case "clear": case "login": case "logout": case "resume": case "add-dir":
      return r("local");
    case "model": return r("ctl", { ctl: { subtype: "set_model", model: args } });
    case "effort": {
      const level = args.toLowerCase() === "extra" ? "xhigh" : args.toLowerCase();
      if (!EFFORTS.includes(level)) return r("error", { message: `Unknown effort "${args}". Use one of: ${EFFORTS.join(", ")}` });
      return r("ctl", { ctl: { subtype: "apply_flag_settings", settings: { effortLevel: level } } });
    }
    case "output-style": return r("ctl", { ctl: { subtype: "apply_flag_settings", settings: { outputStyle: args } } });
    case "rename": return args ? r("ctl", { ctl: { subtype: "rename_session", title: args } }) : r("cli");
    case "status": return r("ctl", { ctl: { subtype: "get_status" } });
    case "memory": return r("ctl", { ctl: { subtype: "get_memory_dialog" } });
    case "permissions": return r("ctl", { ctl: { subtype: "list_permission_rules" } });
    case "export": return r("ctl", { ctl: { subtype: "export_conversation" } });
    default: return r("cli");
  }
}

// prefix > word start > subsequence; 0 = no match. Same order as the mod's slash popup.
export function score(text, query) {
  const t = text.toLowerCase(), q = query.toLowerCase();
  if (!q) return 1;
  if (t.startsWith(q)) return 4;
  if (new RegExp(`(^|[-_:/\\\\. ])${q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(t)) return 3;
  if (t.includes(q)) return 2;
  let i = 0;
  for (const ch of t) if (ch === q[i]) i++;
  return i === q.length ? 1 : 0;
}

export function rank(list, query, key = (x) => x, limit = Infinity) {
  return list.map((x) => ({ x, s: score(key(x), query) })).filter((e) => e.s > 0)
    .sort((a, b) => b.s - a.s || key(a.x).length - key(b.x).length || key(a.x).localeCompare(key(b.x)))
    .slice(0, limit).map((e) => e.x);
}

const esc = (s) => String(s ?? "").replace(/\|/g, "\\|").replace(/\n/g, " ");
const redact = (s) => String(s ?? "").replace(/\S+@\S+/g, "<hidden>");

export function helpMarkdown(catalog) {
  const rows = catalog.map((c) => `| \`/${c.name}${c.hint ? " " + esc(c.hint) : ""}\` | ${esc(c.desc)} |`);
  return ["| Command | Description |", "|---|---|", ...rows].join("\n");
}

export function statusMarkdown(resp) {
  const out = [];
  for (const s of resp?.sections ?? []) {
    const rows = (s.rows ?? []).filter((r) => !/e-?mail/i.test(String(r.label)));
    out.push(`**${esc(s.title)}**`, "", "| | |", "|---|---|", ...rows.map((r) => `| ${esc(r.label)} | ${esc(redact(r.value))} |`), "");
  }
  return out.join("\n").trim() || "No status";
}

export function permissionsMarkdown(resp) {
  const st = resp?.state ?? {};
  const rules = Array.isArray(st.rules) ? st.rules : [];
  const out = [];
  if (!rules.length) out.push("No permission rules.");
  else {
    out.push("| Rule | Behavior | Source |", "|---|---|---|");
    for (const r of rules) {
      const rule = r.ruleValue ? `${r.ruleValue.toolName}${r.ruleValue.ruleContent ? `(${r.ruleValue.ruleContent})` : ""}`
        : r.rule ?? (r.toolName ? `${r.toolName}${r.ruleContent ? `(${r.ruleContent})` : ""}` : JSON.stringify(r));
      out.push(`| \`${esc(rule)}\` | ${esc(r.ruleBehavior ?? r.behavior ?? "")} | ${esc(r.source ?? "")} |`);
    }
  }
  const dirs = Array.isArray(st.workspaceDirectories) ? st.workspaceDirectories : [];
  if (dirs.length) out.push("", "Working directories: " + dirs.map((d) => `\`${esc(d.path ?? d)}\``).join(", "));
  return out.join("\n");
}

export function memoryMarkdown(resp) {
  const files = Array.isArray(resp?.files) ? resp.files : [];
  if (!files.length) return "No memory files.";
  return files.map((f) => `- **${esc(f.label ?? f.kind)}**: \`${esc(f.path)}\`${f.exists ? "" : " (not created yet)"}`).join("\n");
}
