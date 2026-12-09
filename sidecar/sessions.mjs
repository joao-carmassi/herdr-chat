// Recents: scan the CLI's transcripts (~/.claude/projects/<slug>/<sessionId>.jsonl) and rebuild items from one.
// Tested by phase4/test/sessions.test.mjs.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { toolSummary, resultText } from "./summarize.mjs";

const TAIL = 256 * 1024;
const HEAD = 64 * 1024;

export const claudeHome = () => process.env.HERDR_CHAT_CLAUDE_HOME ?? path.join(os.homedir(), ".claude");
export const projectDir = (cwd) => path.join(claudeHome(), "projects", String(cwd).replace(/[^A-Za-z0-9]/g, "-"));

function readSlice(file, start, len) {
  const fd = fs.openSync(file, "r");
  try {
    const buf = Buffer.alloc(len);
    const n = fs.readSync(fd, buf, 0, len, start);
    return buf.subarray(0, n).toString("utf8");
  } finally { fs.closeSync(fd); }
}

const parse = (l) => { try { return JSON.parse(l); } catch { return null; } };

// Plain user text of a transcript record, or null for meta, synthetic, tool results and wrappers.
function userText(rec) {
  if (rec?.type !== "user" || rec.isMeta || rec.isSynthetic || rec.isCompactSummary) return null;
  const c = rec.message?.content;
  const t = typeof c === "string" ? c : Array.isArray(c) ? c.filter((b) => b.type === "text").map((b) => b.text).join("\n") : "";
  return t && !t.startsWith("<") ? t : null;
}

const oneLine = (s, n = 120) => {
  const t = String(s).replace(/\s+/g, " ").trim();
  return t.length > n ? t.slice(0, n - 1) + "…" : t;
};

export function liveSessionIds() {
  const ids = new Set();
  const dir = path.join(claudeHome(), "sessions");
  let names = [];
  try { names = fs.readdirSync(dir).filter((f) => f.endsWith(".json")); } catch { return ids; }
  for (const f of names) {
    try { const s = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")); if (s.sessionId) ids.add(s.sessionId); } catch {}
  }
  return ids;
}

export function sessionInfo(file, live = new Set()) {
  const st = fs.statSync(file);
  const tail = readSlice(file, Math.max(0, st.size - TAIL), Math.min(st.size, TAIL));
  let customTitle = null, aiTitle = null, lastPrompt = null;
  for (const l of tail.split("\n")) {
    // String test first: most lines are large and irrelevant.
    if (!l.includes('"custom-title"') && !l.includes('"ai-title"') && !l.includes('"last-prompt"')) continue;
    const r = parse(l);
    if (r?.type === "custom-title" && r.customTitle) customTitle = r.customTitle;
    else if (r?.type === "ai-title" && r.aiTitle) aiTitle = r.aiTitle;
    else if (r?.type === "last-prompt" && r.lastPrompt) lastPrompt = r.lastPrompt;
  }
  let cwd = null, first = null;
  for (const l of readSlice(file, 0, Math.min(st.size, HEAD)).split("\n")) {
    if (cwd && first) break;
    const r = parse(l);
    if (!r) continue;
    if (!cwd && typeof r.cwd === "string") cwd = r.cwd;
    if (!first) first = userText(r);
  }
  const title = customTitle ?? aiTitle ?? lastPrompt ?? first;
  const sessionId = path.basename(file, ".jsonl");
  return { sessionId, title: title ? oneLine(title) : null, cwd, updatedAt: st.mtimeMs, live: live.has(sessionId) };
}

function jsonlFiles(dirs) {
  const out = [];
  for (const d of dirs) {
    let names = [];
    try { names = fs.readdirSync(d); } catch { continue; }
    for (const n of names) {
      if (!n.endsWith(".jsonl")) continue;
      const file = path.join(d, n);
      try { out.push({ file, mtime: fs.statSync(file).mtimeMs }); } catch {}
    }
  }
  return out.sort((a, b) => b.mtime - a.mtime);
}

function allProjectDirs() {
  const root = path.join(claudeHome(), "projects");
  try { return fs.readdirSync(root).map((n) => path.join(root, n)); } catch { return []; }
}

// Newest first. Sessions with no title and no prompt (nothing was ever said) are skipped.
export function listSessions(dirOrDirs, limit = 50) {
  const live = liveSessionIds();
  const out = [];
  for (const { file } of jsonlFiles([].concat(dirOrDirs))) {
    if (out.length >= limit) break;
    try { const s = sessionInfo(file, live); if (s.title) out.push(s); } catch {}
  }
  return out;
}

// Sync and slow (~0.9 s for 50 here): cached so toggling the Recents panel does not stall every stream again.
// shortcut: the first call still blocks the event loop; move to fs.promises if that shows.
let allCache = null;
export function listAllSessions(limit = 50) {
  if (allCache?.limit === limit && Date.now() - allCache.at < 15000) return allCache.list;
  const list = listSessions(allProjectDirs(), limit);
  allCache = { limit, at: Date.now(), list };
  return list;
}

// Full id or a prefix (>= 4 chars); this cwd's project first, then every project. Newest match wins.
export function findSession(id, cwd) {
  if (typeof id !== "string" || !/^[0-9a-zA-Z-]{4,64}$/.test(id)) return null;
  for (const dirs of [[projectDir(cwd)], allProjectDirs()]) {
    const hit = jsonlFiles(dirs).find((f) => path.basename(f.file, ".jsonl").startsWith(id));
    if (hit) return { file: hit.file, sessionId: path.basename(hit.file, ".jsonl") };
  }
  return null;
}

const tag = (s, name) => s.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1];
const ATTACHED = /^\[Attached: (.+)\]$/;
const FILE_REFS = /^(?:@(?:"[^"\n]+"|\S+)\n)*@(?:"[^"\n]+"|\S+)(?:\n\n|$)/;

// Transcript records -> view items (the same kinds the live stream makes). Keeps the last `max`.
export function loadItems(file, max = 300) {
  const items = [];
  const byId = new Map();
  const counts = new Map(); // API message id -> text blocks seen (one record per block)
  let seq = 0, lastCommand = null, at = NaN;
  // `at`: the record's time, for the time under a message (live items get theirs in conversation.mjs).
  const add = (it) => { if (Number.isFinite(at)) it.at = at; items.push(it); byId.set(it.id, it); return it; };
  for (const l of fs.readFileSync(file, "utf8").split("\n")) {
    const r = l && parse(l);
    if (!r) continue;
    at = Date.parse(r.timestamp);
    if (r.type === "system" && r.subtype === "compact_boundary") {
      const m = r.compactMetadata ?? r.compact_metadata ?? {};
      add({ id: `hk${++seq}`, kind: "compact", pre: m.preTokens ?? m.pre_tokens, post: m.postTokens ?? m.post_tokens });
    } else if (r.type === "user" && !r.isMeta && !r.isSynthetic && !r.isCompactSummary) {
      const c = r.message?.content;
      if (typeof c === "string" || (Array.isArray(c) && c.some((b) => b.type === "text" || b.type === "image"))) {
        // attach.mjs's "[Attached: name]" lines name the image/PDF blocks; they are not part of the text.
        const labels = Array.isArray(c) ? c.filter((b) => b.type === "text" && ATTACHED.test(b.text)).map((b) => b.text.match(ATTACHED)[1]) : [];
        const text = typeof c === "string" ? c : c.filter((b) => b.type === "text" && !ATTACHED.test(b.text)).map((b) => b.text).join("\n");
        const name = tag(text, "command-name");
        const stdout = tag(text, "local-command-stdout");
        if (name) {
          lastCommand = add({ id: `hx${++seq}`, kind: "command", name: name.replace(/^\//, ""), args: (tag(text, "command-args") ?? "").trim(), status: "done", output: "" });
        } else if (stdout !== undefined) {
          if (lastCommand) lastCommand.output += stdout.trim();
        } else if (/^\[Request interrupted by user[^\]]*\]$/.test(text.trim())) {
          add({ id: `hn${++seq}`, kind: "notice", text: "Interrupted", level: "info" }); // as the live view shows it
        } else if (!text.startsWith("<") || Array.isArray(c)) {
          // attach.mjs puts other files first as "@path" lines (one paragraph): they are file chips, not text.
          const refs = text.match(FILE_REFS);
          const it = { id: `hu${++seq}`, kind: "user", text: refs ? text.slice(refs[0].length).replace(/^\n+/, "") : text };
          const imgs = Array.isArray(c) ? c.filter((b) => b.type === "image" || b.type === "document") : [];
          const atts = imgs.map((b, i) => ({ name: labels[i] ?? `${b.type}-${i + 1}`, kind: b.type === "image" ? "image" : "pdf" }));
          if (refs) for (const l of refs[0].trim().split("\n")) {
            const p = l.slice(1).replace(/^"(.*)"$/, "$1");
            atts.push({ name: path.basename(p), kind: "file", path: p });
          }
          if (atts.length) it.attachments = atts;
          add(it);
        }
      }
      if (Array.isArray(c)) {
        for (const b of c) {
          const t = b.type === "tool_result" && byId.get(b.tool_use_id);
          if (t) Object.assign(t, { status: b.is_error ? "error" : "ok", output: resultText(b.content) });
        }
      }
    } else if (r.type === "assistant") {
      const m = r.message ?? {};
      for (const b of m.content ?? []) {
        if (b.type === "text" && b.text) {
          if (m.model === "<synthetic>" && lastCommand) lastCommand.output += b.text;
          else {
            const mid = m.id ?? `h${++seq}`;
            const n = counts.get(mid) ?? 0;
            counts.set(mid, n + 1);
            add({ id: `${mid}:t${n}`, kind: "text", text: b.text, live: false });
          }
        } else if (b.type === "tool_use") {
          add({ id: b.id, kind: "tool", name: b.name, summary: toolSummary(b.name, b.input), status: "ok", output: "" });
        }
      }
    }
  }
  return items.slice(-max);
}
