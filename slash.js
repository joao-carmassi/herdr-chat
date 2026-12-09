// Pure composer helpers: slash parsing, fuzzy ranking, @mentions. No herdr imports, so Node tests load it.

// "/name args" at the very start of the composer; null for "/ x", "a /b" and "//x". The name keeps its case
// (MCP prompts like mcp__SignalRGB__x); resolve() matches it case-insensitively.
export function parseSlash(text) {
  const m = /^\/([a-z0-9][a-z0-9_:.\-]*)(?:\s+([\s\S]*))?$/i.exec(String(text ?? "").replace(/\s+$/, ""));
  return m ? { name: m[1], args: (m[2] ?? "").trim() } : null;
}

// The query of the "/" popup: open while the composer is "/" plus a name with no space yet.
export function slashQuery(text) {
  const m = /^\/([^\s/]*)$/.exec(String(text ?? ""));
  return m ? m[1].toLowerCase() : null;
}

// Lower is better: exact 0, prefix 1, word start 2, substring 3, subsequence 4; null = no match.
export function score(name, q) {
  name = String(name ?? "").toLowerCase();
  if (!q) return 1;
  if (name === q) return 0;
  if (name.startsWith(q)) return 1;
  const at = name.indexOf(q);
  if (at > 0 && /[\s\-_:./]/.test(name[at - 1])) return 2;
  if (at > 0) return 3;
  let i = 0;
  for (const c of name) if (c === q[i]) i++;
  return i === q.length ? 4 : null;
}

// Ranks entries by their best name (or alias, or path) match; ties keep the given order, as on claude.ai.
export function rank(items, query, keys = (e) => [e.name, ...(e.aliases ?? [])]) {
  const q = String(query ?? "").toLowerCase();
  const out = [];
  items.forEach((e, i) => {
    const s = keys(e).map((k) => score(k, q)).filter((x) => x != null);
    if (s.length) out.push({ e, s: Math.min(...s), i });
  });
  return out.sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.e);
}

// The catalog entry for a typed name or one of its aliases, case-insensitive.
export function resolve(name, list) {
  const n = String(name ?? "").toLowerCase(), eq = (s) => String(s).toLowerCase() === n;
  return (list ?? []).find((e) => eq(e.name)) ?? (list ?? []).find((e) => (e.aliases ?? []).some(eq)) ?? null;
}

// The "@token" the cursor is in: it starts the text or follows whitespace, so "a@b" is not one.
export function mentionAt(text, cursor) {
  text = String(text ?? "");
  const end = Math.min(cursor ?? text.length, text.length);
  let start = end;
  while (start > 0 && !/\s/.test(text[start - 1])) start--;
  if (text[start] !== "@") return null;
  return { start, end, query: text.slice(start + 1, end) };
}

// Shift+Tab cycles these, like the CLI; bypass is only picked from the menu.
const CYCLE = ["default", "acceptEdits", "plan", "auto"];
export const nextMode = (mode) => CYCLE[(CYCLE.indexOf(mode) + 1) % CYCLE.length];

// "2h ago" for the Recents picker.
export function ago(ms, now = Date.now()) {
  if (!Number.isFinite(ms)) return "";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

// "42.1k" style token counts.
export const kTokens = (n) => (n == null ? "?" : n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(n));

// The words Claude Code colors in its prompt (its ee() matcher): whole words, any case, not in a
// "/command" line, not part of a path, flag or URL ("/ultracode", "ultracode-x", "ultracode.md").
// ultrareview is left out: the CLI never colors it.
// shortcut: the CLI also skips words inside quotes, brackets and <tags>; add that if it misleads.
export function keywordSpans(text) {
  if (!/ultra/i.test(text ?? "") || text.startsWith("/")) return [];
  const out = [];
  for (const m of text.matchAll(/\b(ultracode|ultrathink|ultraplan)\b/gi)) {
    const start = m.index, end = start + m[0].length;
    if (/[\/\\-]/.test(text[start - 1] ?? "") || /[\/\\\-?]/.test(text[end] ?? "") || /^\.[a-z0-9]/i.test(text.slice(end, end + 2))) continue;
    out.push({ start, end, word: m[0].toLowerCase() });
  }
  return out;
}
