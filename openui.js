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
