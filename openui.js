// Pure openui-lang helpers: no herdr or gpui imports, so Node tests can load this file.
import { createStreamingParser } from "./openui-lang.js";
import { schema } from "./openui-schema.js";

const OPEN = /^ {0,3}(`{3,}|~{3,})\s*(openui-lang|openui)\s*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})(.*)$/;

// Splits a message into markdown and openui-lang segments. Fences with another info string
// stay markdown, so an openui-lang line inside a ```js block is not a block.
export function splitSegments(text) {
  const segs = [];
  let md = [], ui = null, other = null; // other: the open non-ui fence
  const flushMd = () => { const s = md.join("\n"); if (s.trim()) segs.push({ kind: "md", text: s, closed: true }); md = []; };
  const closes = (line, f) => { const m = FENCE.exec(line); return m && m[1][0] === f[0] && m[1].length >= f.length && !m[2].trim(); };
  for (const line of String(text ?? "").split(/\r?\n/)) {
    if (ui) {
      // openui-lang strings may span lines, so a fence line inside one is string text.
      if (!ui.inStr && closes(line, ui.fence)) { segs.push({ kind: "ui", text: ui.lines.join("\n"), closed: true }); ui = null; }
      else { ui.lines.push(line); ui.inStr = scanString(line, ui.inStr); }
      continue;
    }
    if (other) {
      if (closes(line, other)) other = null;
      md.push(line);
      continue;
    }
    const open = OPEN.exec(line);
    if (open) { flushMd(); ui = { fence: open[1], lines: [] }; continue; }
    const f = FENCE.exec(line);
    if (f) other = f[1];
    md.push(line);
  }
  if (ui) segs.push({ kind: "ui", text: ui.lines.join("\n"), closed: false });
  else flushMd();
  return segs;
}

// TextView draws fenced code monochrome and tables as a full grid; claude.ai's differ, so a markdown
// segment is split again into md, code ({lang, text, closed}) and GFM table ({head, rows}) parts.
const TABLE_RULE = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;
const cellsOf = (line) => line.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
export function splitBlocks(text) {
  const out = [];
  const lines = String(text ?? "").split(/\r?\n/);
  let md = [];
  const flushMd = () => { const s = md.join("\n"); if (s.trim()) out.push({ kind: "md", text: s }); md = []; };
  for (let i = 0; i < lines.length; i++) {
    const f = FENCE.exec(lines[i]);
    if (f) {
      flushMd();
      const code = [];
      let closed = false;
      for (i++; i < lines.length; i++) {
        const c = FENCE.exec(lines[i]);
        if (c && c[1][0] === f[1][0] && c[1].length >= f[1].length && !c[2].trim()) { closed = true; break; }
        code.push(lines[i]);
      }
      out.push({ kind: "code", lang: f[2].trim().split(/\s+/)[0] ?? "", text: code.join("\n"), closed });
      continue;
    }
    if (lines[i].includes("|") && TABLE_RULE.test(lines[i + 1] ?? "") && lines[i + 1].includes("|")) {
      flushMd();
      const head = cellsOf(lines[i]), rows = [];
      for (i += 2; i < lines.length && lines[i].includes("|") && lines[i].trim(); i++) rows.push(cellsOf(lines[i]));
      i--;
      out.push({ kind: "table", head, rows });
      continue;
    }
    md.push(lines[i]);
  }
  flushMd();
  return out;
}

// One line of code as [kind, text] runs: keyword, string, function (a name before "("), number, comment, plain.
// shortcut: per line and language-blind (no multi-line strings or comments, no param/variable color); use a real highlighter if that shows.
const KEYWORDS = new Set(("const let var function return if else for while do switch case break continue new class extends import export from default "
  + "async await try catch finally throw typeof instanceof in of this null undefined true false def elif lambda pass None True False fn pub mut impl struct enum match use "
  + "self static void int string bool interface type public private protected package func go defer").split(" "));
const TOKEN = /(\/\/.*|#(?![{\w]).*|--\s.*)|("(?:\\.|[^"\\])*"?|'(?:\\.|[^'\\])*'?|`(?:\\.|[^`\\])*`?)|(\b\d[\d_]*(?:\.\d+)?(?:e[+-]?\d+)?\b|\b0x[\da-f]+\b)|([A-Za-z_$][\w$]*)/gi;
export function codeTokens(line) {
  const out = [];
  const push = (kind, s) => { if (!s) return; const last = out[out.length - 1]; if (last && last[0] === kind) last[1] += s; else out.push([kind, s]); };
  let at = 0;
  for (const m of line.matchAll(TOKEN)) {
    push("plain", line.slice(at, m.index));
    const [w, com, str, num, id] = m;
    const kind = com ? "comment" : str ? "string" : num ? "number"
      : KEYWORDS.has(id) ? "keyword" : /^\s*\(/.test(line.slice(m.index + w.length)) ? "function" : "plain";
    push(kind, w);
    at = m.index + w.length;
  }
  push("plain", line.slice(at));
  return out;
}

// Same quote rule as lang-core's scanCode: a backslash skips the next char, " toggles.
function scanString(line, inStr) {
  for (let i = 0; i < line.length; i++) {
    if (inStr && line[i] === "\\") i++;
    else if (line[i] === '"') inStr = !inStr;
  }
  return inStr;
}

// One streaming parser per item segment, fed only the new text while it grows.
export function parseSegment(cache, key, text, complete) {
  let c = cache.get(key);
  if (c && c.text === text && c.complete === complete) return c.result;
  if (!c || !text.startsWith(c.text)) {
    c = { parser: createStreamingParser(schema, "Stack"), text: "", result: null };
    cache.set(key, c);
  }
  try {
    c.result = c.parser.set(text, complete);
  } catch (e) {
    c.result = { root: null, meta: { errors: [String(e)] } };
  }
  c.text = text;
  c.complete = complete;
  return c.result;
}

const trim0 = (s) => s.replace(/\.?0+$/, "");
// The runtime has no Intl, so numbers are formatted by hand.
export function fmtNumber(n) {
  if (typeof n !== "number" || !isFinite(n)) return String(n);
  const a = Math.abs(n);
  if (a >= 1e6) return trim0((n / 1e6).toFixed(1)) + "M";
  if (a >= 1e4) return trim0((n / 1e3).toFixed(1)) + "k";
  if (Number.isInteger(n)) return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return trim0(n.toFixed(2));
}

// shortcut: no negative bars; add a zero axis if Claude sends negatives.
export function barPercents(values) {
  const v = values.map((x) => (typeof x === "number" && x > 0 ? x : 0));
  const most = Math.max(0, ...v);
  return v.map((x) => (most ? (x / most) * 100 : 0));
}

// Points in percent of the plot box: x 2..98, y 6..94 with higher values up. A non-number keeps
// its x slot (so labels stay aligned) with y null.
export function linePoints(values) {
  const ok = (x) => typeof x === "number" && isFinite(x);
  const v = values.filter(ok);
  const lo = Math.min(...v), hi = Math.max(...v);
  return values.map((x, i) => [
    values.length > 1 ? 2 + (i / (values.length - 1)) * 96 : 50,
    !ok(x) ? null : hi === lo ? 50 : 94 - ((x - lo) / (hi - lo)) * 88,
  ]);
}

// TextView can't style heading sizes (an H1 draws ~28px); claude.ai's are small, so an ATX
// heading becomes a bold line. Lines inside ``` / ~~~ fences stay as they are.
export function flatHeadings(text) {
  let fence = null;
  return String(text ?? "").split("\n").map((line) => {
    const f = FENCE.exec(line);
    if (fence) { if (f && f[1][0] === fence[0] && f[1].length >= fence.length && !f[2].trim()) fence = null; return line; }
    if (f) { fence = f[1]; return line; }
    const h = /^ {0,3}#{1,6}[ \t]+(.*?)(?:[ \t]+#+)?[ \t]*$/.exec(line);
    return h && h[1].trim() ? `\n**${h[1].trim()}**\n` : line;
  }).join("\n");
}
