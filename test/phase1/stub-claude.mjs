// Fake claude.exe: speaks the stream-json protocol and replays recorded output. No quota used.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const LOG = path.join(dir, "stub-log.jsonl");
const FIXTURE = path.join(dir, "..", "fixtures", "exp2-stream.jsonl");

const log = (o) => fs.appendFileSync(LOG, JSON.stringify(o) + "\n");
const arg = (name) => { const i = process.argv.indexOf(name); return i === -1 ? null : process.argv[i + 1]; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");

const leaked = Object.keys(process.env).filter((k) => /^(ANTHROPIC_|CLAUDE_|CLAUDECODE$)/i.test(k) && !/^CLAUDE_CODE_GIT_BASH_PATH$/i.test(k));
log({ argv: process.argv.slice(2), hasClaudeConfigDir: Object.keys(process.env).some((k) => /^CLAUDE_CONFIG_DIR$/i.test(k)), leaked, pid: process.pid });

const sessionId = arg("--resume") ?? `stub-${crypto.randomBytes(4).toString("hex")}`;
let model = arg("--model") ?? "claude-stub";
let cost = 0;
let initSent = false;
let turn = null; // { aborted }
const waiting = new Map(); // request_id -> resolve

const fixture = fs.readFileSync(FIXTURE, "utf8").replace(/^﻿/, "").split("\r\n").filter(Boolean).map((l) => JSON.parse(l));
const FIXTURE_TEXT = fixture.filter((m) => m.type === "assistant").flatMap((m) => m.message.content).filter((b) => b.type === "text").map((b) => b.text).join("");
const RATE = fixture.find((m) => m.type === "rate_limit_event");

const base = { session_id: sessionId };
const ev = (event) => out({ type: "stream_event", event, parent_tool_use_id: null, ...base });

async function streamText(t, text, { chunk = 20, delay = 2 } = {}) {
  const id = `msg_${crypto.randomBytes(6).toString("hex")}`;
  ev({ type: "message_start", message: { id, model, role: "assistant", content: [] } });
  ev({ type: "content_block_start", index: 0, content_block: { type: "text", text: "" } });
  for (let i = 0; i < text.length; i += chunk) {
    if (t.aborted) return false;
    ev({ type: "content_block_delta", index: 0, delta: { type: "text_delta", text: text.slice(i, i + chunk) } });
    await sleep(delay);
  }
  ev({ type: "content_block_stop", index: 0 });
  out({ type: "assistant", message: { id, model, role: "assistant", content: [{ type: "text", text }] }, parent_tool_use_id: null, ...base });
  return id;
}

function result(t, subtype = "success", extra = {}) {
  if (t.done) return;
  t.done = true;
  cost += 0.01;
  out({ type: "result", subtype, is_error: subtype !== "success", total_cost_usd: +cost.toFixed(4), ...base, ...extra });
  if (turn === t) turn = null;
}

function ask(input, toolUseId) {
  const request_id = crypto.randomUUID();
  out({ type: "control_request", request_id, request: {
    subtype: "can_use_tool", tool_name: "Bash", input, tool_use_id: toolUseId, decision_reason: "\x1b[1mBash\x1b[0m needs approval",
    permission_suggestions: [{ type: "addRules", rules: [{ toolName: "Bash", ruleContent: "echo hi" }], behavior: "allow", destination: "localSettings" }],
  } });
  return new Promise((r) => waiting.set(request_id, r));
}

const scripts = {
  async default(t) {
    if (!(await streamText(t, FIXTURE_TEXT + " ção 🚀"))) return;
    out(RATE);
    result(t);
  },
  async tool(t) {
    await streamText(t, "Running it.");
    const toolUseId = `toolu_${crypto.randomBytes(6).toString("hex")}`;
    const input = { command: "echo hi", description: "say hi" };
    out({ type: "assistant", message: { id: `msg_${toolUseId}`, model, role: "assistant", content: [{ type: "tool_use", id: toolUseId, name: "Bash", input }] }, parent_tool_use_id: null, ...base });
    const r = await ask(input, toolUseId);
    if (t.aborted) return;
    const allowed = r.behavior === "allow";
    out({ type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: toolUseId, content: allowed ? "hi" : "Permission denied", is_error: !allowed }] }, parent_tool_use_id: null, ...base });
    if (allowed) await streamText(t, "Done.");
    result(t);
  },
  async "/compact"(t) {
    out({ type: "system", subtype: "status", status: "compacting", ...base });
    await sleep(20);
    out({ type: "system", subtype: "compact_boundary", compact_metadata: { trigger: "manual", pre_tokens: 12000, post_tokens: 3000 }, ...base });
    out({ type: "system", subtype: "status", status: null, ...base });
    result(t);
  },
  async slow(t) {
    await streamText(t, "slow ".repeat(50), { chunk: 5, delay: 100 });
    result(t);
  },
  async elicit(t) {
    const req = (request) => {
      const request_id = crypto.randomUUID();
      out({ type: "control_request", request_id, request });
      return new Promise((r) => waiting.set(request_id, r));
    };
    await Promise.all([req({ subtype: "elicitation", mcp_server_name: "x", message: "pick" }), req({ subtype: "mcp_message", server_name: "x", message: {} })]);
    result(t);
  },
  async toolcrash(t) {
    const toolUseId = `toolu_${crypto.randomBytes(6).toString("hex")}`;
    out({ type: "assistant", message: { id: `msg_${toolUseId}`, model, role: "assistant", content: [{ type: "tool_use", id: toolUseId, name: "Bash", input: { command: "sleep 9" } }] }, parent_tool_use_id: null, ...base });
    process.stderr.write("boom\n", () => process.exit(3));
    await new Promise(() => {});
  },
  async error(t) {
    result(t, "error_during_execution", { errors: ["stub error"] });
  },
  async ui(t) {
    const text = "Here is the comparison.\n\n```openui-lang\nroot = Card(\"Model speed\", [stats, chart, more])\n" +
      "stats = Row([Stat(\"Fastest\", \"Haiku\", \"+40%\"), Stat(\"Smartest\", \"Opus\"), Stat(\"Balanced\", \"Sonnet\", \"-5%\")])\n" +
      "chart = BarChart([\"Opus\", \"Sonnet\", \"Haiku\"], [38, 62, 100], \"Relative speed (tokens/s, made up)\")\n" +
      "more = Button(\"Compare prices\", \"Compare the prices of Opus, Sonnet and Haiku\")\n```\n\nNumbers are illustrative.";
    if (!(await streamText(t, text, { chunk: 7, delay: 40 }))) return;
    result(t);
  },
  async "ui-gallery"(t) {
    const text = "Every component:\n\n```openui-lang\nroot = Stack([h, intro, badges, card, table, row2, line, Divider(), list, ol])\n" +
      "h = Heading(\"Gallery\")\nintro = Text(\"Plain text with **bold** and `code`.\")\n" +
      "badges = Row([Badge(\"neutral\"), Badge(\"good\", \"good\"), Badge(\"warn\", \"warn\"), Badge(\"bad\", \"bad\"), Badge(\"info\", \"info\")])\n" +
      "card = Card(\"Build\", [Row([Stat(\"Duration\", \"4m 12s\", \"-8%\"), Stat(\"Tests\", \"1,284\", \"+12\"), Stat(\"Flaky\", \"3\")]), Progress(\"Coverage\", 87), Text(\"2 warnings\", \"warn\"), Code(\"sh\", \"npm test\\nnpm run lint\"), Button(\"Rerun\", \"Rerun the build\")])\n" +
      "table = Table([\"Model\", \"Speed\", \"Cost\"], [[\"Opus\", 38, \"$$$\"], [\"Sonnet\", 62, \"$$\"], [\"Haiku\", 100, \"$\"]])\n" +
      "row2 = Row([BarChart([\"Mon\", \"Tue\", \"Wed\", \"Thu\"], [1200, 3400, 2800, 5100], \"Requests\")])\n" +
      "line = LineChart([\"Jan\", \"Feb\", \"Mar\", \"Apr\", \"May\", \"Jun\"], [3, 7, 4, 9, 12, 10], \"Signups (k)\")\n" +
      "list = List([\"First point\", \"Second point\"])\nol = List([\"Step one\", \"Step two\"], true)\n```";
    if (!(await streamText(t, text, { chunk: 40, delay: 2 }))) return;
    result(t);
  },
  // The top of ui-gallery alone, so a screenshot can show it without scrolling.
  async "ui-gallery-top"(t) {
    const text = "Top of the gallery:\n\n```openui-lang\nroot = Stack([h, intro, badges, card])\n" +
      "h = Heading(\"Gallery\")\nintro = Text(\"Plain text with **bold** and `code`.\")\n" +
      "badges = Row([Badge(\"neutral\"), Badge(\"good\", \"good\"), Badge(\"warn\", \"warn\"), Badge(\"bad\", \"bad\"), Badge(\"info\", \"info\")])\n" +
      "card = Card(\"Build\", [Row([Stat(\"Duration\", \"4m 12s\", \"-8%\"), Stat(\"Tests\", \"1,284\", \"+12\"), Stat(\"Flaky\", \"3\")]), Progress(\"Coverage\", 87), Text(\"2 warnings\", \"warn\"), Code(\"sh\", \"npm test\\nnpm run lint\"), Button(\"Rerun\", \"Rerun the build\")])\n```";
    if (!(await streamText(t, text, { chunk: 40, delay: 2 }))) return;
    result(t);
  },
  async "ui-bad"(t) {
    const text = "Unknown component:\n\n```openui-lang\nroot = Stack([Text(\"Before\"), Foo(\"x\"), Text(\"After\")])\n```\n\nNot a program:\n\n```openui-lang\nhere is (a broken \"block\n```\n\nCut off:\n\n```openui-lang\nroot = Stack([Card(\"Half\", [Stat(\"A\", \"1\"), Prog";
    if (!(await streamText(t, text, { chunk: 20, delay: 2 }))) return;
    result(t);
  },
  async crash(t) {
    await streamText(t, "about to crash ", { chunk: 7, delay: 5 }).catch(() => {});
    process.stderr.write("boom\n", () => process.exit(3));
    await new Promise(() => {});
  },
};

createInterface({ input: process.stdin, crlfDelay: Infinity }).on("line", (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  const ok = (response = {}) => out({ type: "control_response", response: { subtype: "success", request_id: msg.request_id, response } });
  if (msg.type === "control_request") {
    const r = msg.request;
    log({ control: r.subtype, model: r.model });
    if (r.subtype === "initialize") ok({ models: [{ value: "opus" }, { value: "sonnet" }, { value: "haiku" }], commands: [{ name: "compact", description: "Compact", argumentHint: "", builtin: true }], account: {} });
    else if (r.subtype === "set_model") { model = r.model; ok(); }
    else if (r.subtype === "interrupt") {
      ok();
      if (turn) { turn.aborted = true; result(turn, "error_during_execution"); }
    } else out({ type: "control_response", response: { subtype: "error", request_id: msg.request_id, error: `stub: unsupported ${r.subtype}` } });
  } else if (msg.type === "control_response") {
    log({ controlResponse: msg.response });
    waiting.get(msg.response.request_id)?.(msg.response.response);
    waiting.delete(msg.response.request_id);
  } else if (msg.type === "user") {
    if (!initSent) {
      initSent = true;
      const apiKeySource = msg.message.content[0]?.text === "apikey" ? "ANTHROPIC_API_KEY" : "none";
      out({ type: "system", subtype: "init", session_id: sessionId, model, apiKeySource, cwd: process.cwd(), tools: [], slash_commands: ["compact", "cost"] });
    }
    const text = msg.message.content.map((b) => b.text).join("");
    log({ user: text });
    const t = (turn = { aborted: false, done: false });
    (scripts[text] ?? scripts.default)(t);
  }
});
