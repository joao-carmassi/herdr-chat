// Fake claude for phase 4 (no quota). Answers initialize from fixtures/initialize.json and the ctl requests the
// sidecar uses; writes a minimal transcript under $HERDR_CHAT_CLAUDE_HOME so Recents/resume can be tested.
// Logs: $STUB_ARGV_FILE gets {argv} per spawn; $STUB_LOG gets controls, user texts and control responses.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const FX = JSON.parse(fs.readFileSync(path.join(dir, "fixtures", "initialize.json"), "utf8"));
const log = (o) => process.env.STUB_LOG && fs.appendFileSync(process.env.STUB_LOG, JSON.stringify({ pid: process.pid, ...o }) + "\n");
if (process.env.STUB_ARGV_FILE) fs.appendFileSync(process.env.STUB_ARGV_FILE, JSON.stringify({ argv: process.argv.slice(2), cwd: process.cwd(), pid: process.pid }) + "\n");
const arg = (name) => { const i = process.argv.indexOf(name); return i === -1 ? null : process.argv[i + 1]; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = (o) => process.stdout.write(JSON.stringify(o) + "\n");

let sessionId = arg("--resume") ?? crypto.randomUUID();
let model = arg("--model") ?? "claude-stub-5";
let mode = arg("--permission-mode") ?? "default";
let cost = 0;
let turn = null;
const lines = []; // stdin user lines wait here while a turn runs, like the CLI's own queue
const waiting = new Map();
const base = () => ({ session_id: sessionId });

const home = process.env.HERDR_CHAT_CLAUDE_HOME;
const transcript = () => home && path.join(home, "projects", process.cwd().replace(/[^A-Za-z0-9]/g, "-"), `${sessionId}.jsonl`);
function record(rec) {
  const f = transcript();
  if (!f) return;
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.appendFileSync(f, JSON.stringify({ cwd: process.cwd(), sessionId, ...rec }) + "\n");
}

const ev = (event) => out({ type: "stream_event", event, parent_tool_use_id: null, ...base() });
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
  const message = { id, model, role: "assistant", content: [{ type: "text", text }] };
  out({ type: "assistant", message, parent_tool_use_id: null, ...base() });
  record({ type: "assistant", message });
  return id;
}
function result(t, subtype = "success", extra = {}) {
  if (t.done) return;
  t.done = true;
  if (!extra.num_turns) cost += 0.01;
  out({ type: "result", subtype, is_error: subtype !== "success", total_cost_usd: +cost.toFixed(4), num_turns: 1, ...base(), ...extra });
  turn = null;
  next();
}
function synthetic(t, text) {
  out({ type: "assistant", message: { id: crypto.randomUUID(), model: "<synthetic>", role: "assistant", content: [{ type: "text", text }] }, parent_tool_use_id: null, ...base() });
  result(t, "success", { num_turns: 0, result: text });
}
function ask(tool_name, input) {
  const request_id = crypto.randomUUID();
  out({ type: "control_request", request_id, request: { subtype: "can_use_tool", tool_name, display_name: tool_name, input, tool_use_id: `toolu_${request_id.slice(0, 8)}`,
    permission_suggestions: tool_name === "ExitPlanMode" ? [{ type: "setMode", mode: "acceptEdits", destination: "session" }] : [] } });
  return new Promise((r) => waiting.set(request_id, r));
}

const scripts = {
  async "/cost"(t) { synthetic(t, "Session: 3% used \u00b7 resets 5pm"); },
  async "/usage"(t) { synthetic(t, "usage text"); },
  async "/compact"(t) {
    out({ type: "system", subtype: "status", status: "compacting", ...base() });
    await sleep(20);
    out({ type: "system", subtype: "compact_boundary", compact_metadata: { trigger: "manual", pre_tokens: 84975, post_tokens: 21717 }, ...base() });
    record({ type: "system", subtype: "compact_boundary", compactMetadata: { preTokens: 84975, postTokens: 21717 } });
    result(t, "success", { result: "" });
  },
  async slow(t) { await streamText(t, "slow ".repeat(60), { chunk: 5, delay: 60 }); result(t); },
  async think(t) {
    out({ type: "system", subtype: "thinking_tokens", estimated_tokens: 50, ...base() });
    out({ type: "system", subtype: "thinking_tokens", estimated_tokens: 1200, ...base() });
    await streamText(t, "thought");
    result(t);
  },
  async ask(t) {
    const r = await ask("AskUserQuestion", { questions: [{ question: "Yes or no?", header: "Pick", multiSelect: false, options: [{ label: "yes", description: "Y" }, { label: "no", description: "N" }] }] });
    log({ askResponse: r });
    await streamText(t, `answered ${JSON.stringify(r.updatedInput?.answers ?? null)}`);
    result(t);
  },
  async plan(t) {
    const r = await ask("ExitPlanMode", { plan: "## Plan\n1. do it" });
    log({ planResponse: r });
    const set = (r.updatedPermissions ?? []).find((p) => p.type === "setMode");
    if (set) { mode = set.mode; out({ type: "system", subtype: "status", status: null, permissionMode: mode, ...base() }); }
    result(t);
  },
};

async function runTurn(text) {
  out({ type: "system", subtype: "init", session_id: sessionId, model, permissionMode: mode, apiKeySource: "none", cwd: process.cwd(),
    output_style: "default", skills: text === "reload" ? [...FX.init.skills, "fresh-skill"] : FX.init.skills, tools: [],
    slash_commands: text === "reload" ? ["fresh-skill", "anthropic-skills:docx"] : [] });
  const t = (turn = { aborted: false, done: false });
  const key = text.split(" ")[0];
  if (scripts[key]) return scripts[key](t);
  if (text.startsWith("/")) { // a skill or prompt command: a model turn
    await streamText(t, `ran ${text}`);
    return result(t);
  }
  await streamText(t, `echo: ${text}`);
  result(t);
}

function next() {
  if (turn || !lines.length) return;
  const text = lines.shift();
  record({ type: "user", message: { role: "user", content: text } });
  runTurn(text);
}

createInterface({ input: process.stdin, crlfDelay: Infinity }).on("line", (line) => {
  if (!line.trim()) return;
  const msg = JSON.parse(line);
  const ok = (response) => out({ type: "control_response", response: { subtype: "success", request_id: msg.request_id, ...(response ? { response } : {}) } });
  if (msg.type === "control_request") {
    const r = msg.request;
    log({ control: r.subtype, request: r });
    switch (r.subtype) {
      case "initialize": return ok({ ...FX.initialize, current_permission_mode: mode, account: { email: "secret@example.invalid" } });
      case "set_model": model = r.model === "haiku" ? "claude-haiku-5-5" : r.model; return ok({ model });
      case "apply_flag_settings": return ok();
      case "set_permission_mode": mode = r.mode; return ok({ mode });
      case "rename_session":
        out({ type: "system", subtype: "session_title_changed", title: r.title, ...base() });
        record({ type: "custom-title", customTitle: r.title });
        return ok();
      case "get_status": return ok({ sections: [{ title: "Session", rows: [{ label: "Version", value: "9.9" }, { label: "Organization", value: "secret@example.invalid's Organization" }, { label: "Email", value: "secret@example.invalid" }] }] });
      case "get_context_usage": return ok({ categories: [], totalTokens: 42000, maxTokens: 200000, percentage: 21, autoCompactThreshold: 184000 });
      case "list_permission_rules": return ok({ state: { rules: [], workspaceDirectories: [] } });
      case "get_memory_dialog": return ok({ files: [{ kind: "user", path: "C:\\u\\CLAUDE.md", label: "User instructions", exists: true }] });
      case "get_skills_dialog": return ok({ skills: FX.init.skills.map((name) => ({ name })) });
      case "export_conversation": return ok({ text: "exported transcript", default_filename: "x.txt" });
      case "interrupt":
        ok({ still_queued: [] });
        if (turn) { turn.aborted = true; result(turn, "error_during_execution"); }
        return;
      default: return out({ type: "control_response", response: { subtype: "error", request_id: msg.request_id, error: `stub: unsupported ${r.subtype}` } });
    }
  }
  if (msg.type === "control_response") {
    log({ controlResponse: msg.response });
    waiting.get(msg.response.request_id)?.(msg.response.response);
    waiting.delete(msg.response.request_id);
    return;
  }
  if (msg.type === "user") {
    const c = msg.message.content;
    const blocks = Array.isArray(c) ? c : [{ type: "text", text: c }];
    const text = blocks.filter((b) => b.type === "text").map((b) => b.text).join("");
    log({ user: text, kinds: blocks.map((b) => b.type) });
    lines.push(text);
    next();
  }
});
