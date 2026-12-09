// Draws assistant text: markdown, plus openui-lang blocks as native components (streaming).
import { div, svg, PathBuilder } from "gpui-kit";
import { v_flex, h_flex, TextView } from "gpui-base";
import { settings } from "herdr";
import { splitSegments, splitBlocks, codeTokens, parseSegment, fmtNumber, barPercents, linePoints, flatHeadings } from "./openui.js";

const MAX_NODES = 400; // shortcut: node cap 400, raise it if real blocks hit it.
const pulse = { from: 0.3, to: 1, period: 1200 };

// Small copies of ui.js helpers; importing them would make ui.js and this file import each other.
const mono = (el) => el.font_family(settings().font_family);
const noDrag = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());
// Fonts come in on t from ui.js palette(); a null family keeps the inherited one.
const family = (el, f) => el.when(Boolean(f), (e) => e.font_family(f));
// lang-core keeps `"a" + 5` as an AST node with no error; fold constant "+" so it still shows.
function fold(v) {
  if (typeof v === "string" || typeof v === "number") return v;
  if (v?.k === "Str" || v?.k === "Num") return v.v;
  if (v?.k === "BinOp" && v.op === "+") {
    const l = fold(v.left), r = fold(v.right);
    if (l != null && r != null) return l + r;
  }
  return null;
}
const str = (v) => { const f = fold(v); return f == null ? null : String(f); };
// A numeric string counts; anything else stays as null in its slot, so values keep lining up with their labels.
function num(x) {
  const n = typeof x === "string" && x.trim() ? Number(x) : x;
  return typeof n === "number" && isFinite(n) ? n : null;
}
const nums = (v) => (Array.isArray(v) ? v.map(num) : []);
const strs = (v) => (Array.isArray(v) ? v.map((x) => str(x) ?? "") : []);
const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0));

function toneColor(t, tone) {
  return { good: t.done, warn: t.working, bad: t.blocked, info: t.info ?? t.accent }[tone] ?? t.muted;
}
const tint = (t, c) => (/^#[0-9a-f]{6}$/i.test(c) ? c + "1f" : t.raised);
const skeleton = (t) => div().h(10).w("40%").rounded(4).bg(t.hover);
// A missing value is still streaming until the block is complete; after that it is an expression we can't show.
const hole = (ctx, what = "expression") => (ctx.complete ? chip(ctx.t, what) : skeleton(ctx.t));
// The parser drops a component (or array item) with these errors; list them so the gap is visible.
const DROPPED = new Set(["type-mismatch", "missing-required", "null-required"]);

// Plain CLI output (no markdown block syntax) keeps its single newlines as hard breaks.
export const md = (s) => (/^\s*([-*#>|]|\d+\.|```)/m.test(s) ? flatHeadings(s) : s.replace(/([^\n])\n(?!\n)/g, "$1  \n"));

export function renderText(view, item, t) {
  const convId = view.conv?.id;
  if (!view.oui || view.oui.conv !== convId) view.oui = { conv: convId, parsers: new Map(), paths: new Map() };
  const o = view.oui;
  if (o.parsers.size > 300 || o.paths.size > 300) { o.parsers.clear(); o.paths.clear(); }
  const segs = splitSegments(item.text);
  if (!segs.length) segs.push({ kind: "md", text: " " });
  // Fenced code and GFM tables leave the markdown so they can be drawn like claude.ai's.
  const parts = segs.flatMap((seg, i) => seg.kind === "md"
    ? splitBlocks(seg.text).map((b, j) => ({ ...b, key: `${item.id}-${i}-${j}` }))
    : [{ ...seg, key: `${item.id}-${i}`, i }]);
  if (!parts.length) parts.push({ kind: "md", text: " ", key: `${item.id}-0-0` });
  // claude.ai prose: 15/21, inset 4 left and 56 right.
  return family(v_flex().w_full().gap(8).pl(4).pr(56).text_size(15).line_height("21px").text_color(t.foreground), t.serif)
    .children(parts.map((p) => p.kind === "md" ? TextView.markdown(`md-${p.key}`, md(p.text)).raw_html(false).selectable(true)
      : p.kind === "code" ? codeBlock(view, p, t)
      : p.kind === "table" ? div().w_full().mt(14).child(table({ t }, { columns: p.head, rows: p.rows.map((r) => r.map(plain)) }))
      : renderBlock(view, p, `${item.id}#${p.i}`, p.closed || !item.live, t)));
}

// Cells skip TextView, so their inline markup is dropped rather than shown raw.
const plain = (s) => s.replace(/\*\*|__|`/g, "");
// claude.ai's syntax colors; "plain" is its base code color.
const SYNTAX = { keyword: "#cc7bf4", string: "#9be963", function: "#70b8ff", number: "#5eeded", comment: "#ffffff91", plain: "#eaecf0" };

// claude.ai's code block: radius 12, white 4% border, #1c1c1c, the language at the top left in sans
// 12/17, mono 14/22.75 with syntax colors, and a 28px copy button shown while the block is hovered.
// EditorState can't be made during render, so tokens are colored divs; long lines scroll sideways (claude.ai).
function codeBlock(view, p, t) {
  const id = `code-${p.key}`;
  const lines = p.text.split("\n"); // shortcut: 400 drawn lines, one div per token; raise it if long blocks need it.
  const copied = view.copied === id, hover = view.hoverCode === p.key;
  const copy = noDrag(div().id(`${id}-copy`).absolute().top(8).right(8).size(28).flex().items_center().justify_center().rounded(8)
    .cursor_pointer().text_color(t.muted).opacity(hover || copied ? 1 : 0).hover((s) => s.bg(t.hover).text_color(t.foreground))
    .tooltip(copied ? "Copied" : "Copy")
    .on_click((_e, cx) => {
      cx.write_to_clipboard(p.text);
      view.copied = id;
      cx.timer.after(2000, (cx) => { if (view.copied === id) { view.copied = null; cx.notify(); } });
      cx.notify();
    })
    .child(svg(`mods/herdr-chat/${copied ? "check" : "copy"}.svg`).size(18).flex_none()));
  return v_flex().id(id).w_full().mt(14).relative().rounded(12).border_1().border_color("#ffffff0a").bg("#1c1c1c")
    .on_hover((h, cx) => { if (h) view.hoverCode = p.key; else if (view.hoverCode === p.key) view.hoverCode = null; cx.notify(); })
    .child(family(div(), t.sans).px(14).pt(14).text_size(12).line_height("17px").text_color("#ffffff91").child(p.lang || " "))
    .child(mono(v_flex().id(`${id}-body`).w_full().overflow_x_scroll().p(14).text_size(14).line_height("22.75px")).children(lines.slice(0, 400).map((line) =>
      h_flex().flex_none().min_h(22.75).children(codeTokens(line).map(([kind, s]) => div().whitespace_nowrap().text_color(SYNTAX[kind]).child(s)))))
      .when(lines.length > 400, (el) => el.child(div().text_color(t.dim).child(`… ${lines.length - 400} more lines (Copy has them all)`))))
    .child(copy);
}

export function renderBlock(view, seg, key, complete, t) {
  const r = parseSegment(view.oui.parsers, key, seg.text, complete);
  const ctx = { view, t, key, count: 0, complete };
  const el = v_flex().w_full().gap(6);
  if (r.root) el.child(renderNode(ctx, r.root));
  if (ctx.count > MAX_NODES) el.child(div().text_size(12).text_color(t.dim).child("…"));
  // The parser drops unknown or ill-typed components; name them so the gap is visible.
  const errs = complete ? (r.meta?.errors ?? []) : [];
  const unknown = errs.filter((e) => e?.code === "unknown-component").map((e) => e.component);
  if (unknown.length) el.child(h_flex().gap(4).flex_wrap().children([...new Set(unknown)].map((n) => chip(t, n))));
  const bad = [...new Set(errs.filter((e) => DROPPED.has(e?.code)).map((e) => `${e.component}${e.path ?? ""}`))];
  if (bad.length) el.child(div().text_size(12).text_color(t.dim).child(`Could not show: ${bad.slice(0, 5).join(", ")}${bad.length > 5 ? "…" : ""}`));
  if (!complete) el.child(div().text_size(12).text_color(t.dim).loop("opacity", pulse).child("building…"));
  else if (!r.root) el.child(fallback(ctx, seg.text, "UI block could not be read"));
  // A finished answer whose block never closed (the model stopped mid-statement).
  else if (r.meta?.incomplete) el.child(div().text_size(12).text_color(t.dim).child("UI block was cut off"));
  return el;
}

const chip = (t, name) => div().px(8).py(2).rounded(6).flex_none().bg(t.hover).text_size(12).text_color(t.dim).child(`‹${name}›`);

const DRAW = { Stack: stack, Row: row, Card: card, Heading: heading, Text: text, Badge: badge, Stat: stat, Progress: progress,
  Table: table, List: list, BarChart: barChart, LineChart: lineChart, Code: code, Divider: divider, Button: button };

export function renderNode(ctx, node) {
  const { t } = ctx;
  if (++ctx.count > MAX_NODES) return div();
  if (node == null) return div();
  if (typeof node !== "object") return div().text_size(13).child(String(node));
  const draw = DRAW[node.typeName];
  if (!draw) return chip(t, node.typeName ?? "?");
  // Opacity multiplies down the tree, so only the outermost partial node fades.
  const fade = Boolean(node.partial) && !ctx.faded;
  if (fade) ctx.faded = true;
  try {
    const el = draw(ctx, node.props ?? {}, `oui-${ctx.key}-${node.componentId ?? ctx.count}`);
    return fade ? el.opacity(0.6) : el;
  } catch (e) {
    return fallback(ctx, `${node.typeName}(${Object.keys(node.props ?? {}).join(", ")})`, `render error: ${e}`);
  } finally {
    if (fade) ctx.faded = false;
  }
}

export function fallback(ctx, raw, why) {
  const { t } = ctx;
  const lines = String(raw).split("\n");
  const shown = lines.slice(0, 20).join("\n") + (lines.length > 20 ? `\n… ${lines.length - 20} more lines` : "");
  return v_flex().w_full().gap(4)
    .child(div().text_size(12).text_color(t.dim).child(why))
    .child(mono(div().w_full().px(12).py(10).rounded(8).bg(t.background).border_1().border_color(t.hairline ?? t.border)
      .text_size(12).line_height("18px").text_color(t.muted)).child(shown));
}

// The model writes Button prompts; a slash command there could run a plugin command whose
// allowed-tools skip the permission card, so only typed input may start with "/".
export const safePrompt = (text) => typeof text === "string" && Boolean(text.trim()) && !/^\s*\//.test(text);

export function sendPrompt(view, text) {
  if (!safePrompt(text) || !view.conv || view.conv.busy || view.link !== "connected") return;
  view.act({ t: "send", text });
  view.follow = view.stick = view.pinned = true;
}

const kids = (ctx, v) => (Array.isArray(v) ? v.map((n) => renderNode(ctx, n)) : []);

function stack(ctx, p) {
  return v_flex().w_full().gap(8).children(kids(ctx, p.children));
}

// Badges and buttons keep their own width; everything else shares the row.
const INLINE = new Set(["Badge", "Button"]);
function row(ctx, p) {
  const nodes = Array.isArray(p.children) ? p.children : [];
  return h_flex().w_full().flex_wrap().gap(8).items_start()
    .children(nodes.map((n) => INLINE.has(n?.typeName) ? renderNode(ctx, n) : div().flex_1().min_w(110).child(renderNode(ctx, n))));
}

function card(ctx, p) {
  const { t } = ctx;
  return family(v_flex().w_full().p(16).gap(12).rounded(12).border_1().border_color(t.border).bg(t.raised).line_height("21px"), t.sans)
    .child(str(p.title) == null ? hole(ctx) : div().text_size(15).font_semibold().text_color(t.foreground).child(str(p.title)))
    .children(kids(ctx, p.children));
}

function heading(ctx, p) {
  const s = str(p.text);
  return s == null ? hole(ctx) : family(div(), ctx.t.serif).text_size(18).line_height("24px").font_semibold().text_color(ctx.t.foreground).child(s);
}

function text(ctx, p, id) {
  const s = str(p.text);
  if (s == null) return hole(ctx);
  // TextView paints its own text color, so toned text is plain text in the tone color.
  if (p.tone) return family(div(), ctx.t.sans).w_full().text_size(14).line_height("21px").text_color(toneColor(ctx.t, p.tone)).child(s.replace(/\*\*|__|`/g, ""));
  return family(div(), ctx.t.sans).w_full().text_size(14).line_height("21px").child(TextView.markdown(id, s).raw_html(false).selectable(true));
}

function badge(ctx, p) {
  const { t } = ctx;
  const c = toneColor(t, p.tone);
  return h_flex().child(div().flex_none().px(8).py(2).rounded(6).text_size(12).font_medium().bg(tint(t, c)).text_color(c).child(str(p.label) ?? ""));
}

function stat(ctx, p) {
  const { t } = ctx;
  const d = str(p.delta);
  return v_flex().gap(2).min_w(0)
    .child(div().text_size(12).text_color(t.muted).truncate().child(str(p.label) ?? ""))
    .child(str(p.value) == null ? hole(ctx) : div().text_size(26).line_height("32px").font_semibold().text_color(t.foreground).truncate().child(str(p.value)))
    .when(Boolean(d), (el) => el.child(div().text_size(12)
      .text_color(d.startsWith("+") ? t.done : /^[-−]/.test(d) ? t.blocked : t.muted).child(d)));
}

function progress(ctx, p) {
  const { t } = ctx;
  const v = clamp(p.value);
  return v_flex().w_full().gap(4)
    .child(h_flex().text_size(13).gap(8)
      .child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(str(p.label) ?? ""))
      .child(div().flex_none().text_color(t.muted).child(`${fmtNumber(Math.round(v))}%`)))
    .child(div().w_full().h(6).rounded(3).bg(t.border).child(div().h_full().w(`${v}%`).rounded(3).bg(t.accent)));
}

function table(ctx, p) {
  const { t } = ctx;
  const cols = strs(p.columns);
  const rows = Array.isArray(p.rows) ? p.rows.filter(Array.isArray) : [];
  // Short rows are padded so every cell stays under its column header.
  const cells = (vals, n) => (n ? Array.from({ length: n }, (_, i) => vals[i] ?? "") : vals);
  const line = (vals) => vals.map((v) => div().flex_1().min_w(0).child(typeof v === "number" ? fmtNumber(v) : str(v) ?? ""));
  const n = cols.length;
  // claude.ai's table: no frame or column lines, a w600 header over a white 10% rule, a rule above each row, cells 7.5 0.
  const rule = "#ffffff1a";
  return v_flex().w_full().text_size(15).line_height("21px").text_color(t.foreground)
    .when(n > 0, (el) => el.child(h_flex().py(7.5).gap(16).border_b(1).border_color(rule).font_semibold().children(line(cols))))
    .children(rows.slice(0, 50).map((r, i) => h_flex().py(7.5).gap(16).when(i > 0 || !n, (e) => e.border_t(1).border_color(rule))
      .children(line(cells(r, n)))))
    .when(rows.length > 50, (el) => el.child(div().py(6).border_t(1).border_color(rule).text_size(12).text_color(t.dim)
      .child(`+${rows.length - 50} more rows`)));
}

function list(ctx, p) {
  const { t } = ctx;
  return v_flex().w_full().gap(4).text_size(14).line_height("21px").children(strs(p.items).map((s, i) =>
    h_flex().gap(6).items_start()
      .child(div().flex_none().text_color(t.dim).child(p.ordered ? `${i + 1}.` : "•"))
      .child(div().flex_1().min_w(0).text_color(t.foreground).child(s))));
}

const chartTitle = (t, s) => div().text_size(13).font_medium().text_color(t.muted).child(s);

function barChart(ctx, p) {
  const { t } = ctx;
  const values = nums(p.values).slice(0, 30);
  const labels = strs(p.labels);
  const pct = barPercents(values);
  return v_flex().w_full().gap(6)
    .when(Boolean(str(p.title)), (el) => el.child(chartTitle(t, str(p.title))))
    .when(!values.length, (el) => el.child(hole(ctx, "no data")))
    .children(values.map((v, i) => h_flex().w_full().gap(8).items_center()
      .child(div().w("28%").flex_none().truncate().text_size(12).text_color(t.muted).child(labels[i] ?? ""))
      .child(div().flex_1().h(16).when(v != null, (el) => el.child(div().h_full().w(`${pct[i]}%`).min_w(2).rounded(4).bg(t.accent))))
      .child(mono(div().w(56).flex_none().text_right().text_size(12).text_color(t.foreground)).child(v == null ? "–" : fmtNumber(v)))));
}

// Coordinates are percentages of the painted box, so one path fits any size and is made once.
function linePath(ctx, pts) {
  const paths = ctx.view.oui.paths;
  const k = `${ctx.key}:${pts.map((q) => q.join(" ")).join(",")}`;
  let p = paths.get(k);
  if (!p) {
    // The builder has no line join, so each segment is its own stroke (as agent-usage does).
    const b = PathBuilder.stroke(1.5);
    for (let i = 0; i < pts.length - 1; i++) b.move_to(`${pts[i][0]}%`, `${pts[i][1]}%`).line_to(`${pts[i + 1][0]}%`, `${pts[i + 1][1]}%`);
    paths.set(k, (p = b.build()));
  }
  return p;
}

function lineChart(ctx, p) {
  const { t } = ctx;
  const values = nums(p.values);
  const present = values.filter((v) => v != null);
  const labels = strs(p.labels);
  if (!present.length) return v_flex().w_full().gap(6).when(Boolean(str(p.title)), (el) => el.child(chartTitle(t, str(p.title)))).child(hole(ctx, "no data"));
  const pts = linePoints(values);
  const drawn = pts.filter((q) => q[1] != null);
  const hi = Math.max(...present), lo = Math.min(...present);
  const n = values.length;
  const marks = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : values.map((_v, i) => i);
  const plot = div().relative().flex_1().h(110).border_l(1).border_b(1).border_color(t.border)
    .when(drawn.length > 1, (el) => el.child(window.paint_path(linePath(ctx, drawn), t.accent).absolute().top(0).left(0).size_full()))
    .children(drawn.slice(0, 60).map(([x, y]) => div().absolute().left(`${x}%`).top(`${y}%`).size(6).ml(-3).mt(-3).rounded(3).bg(t.accent)));
  // Each label is centred under its own point; one near the right edge is right-aligned to stay inside.
  const mark = (i) => {
    const x = pts[i][0], el = div().absolute().top(0).w(60).truncate().child(labels[i] ?? "");
    return x > 90 ? el.right(0).text_right() : el.left(`${x}%`).ml(-30).text_center();
  };
  return v_flex().w_full().gap(6)
    .when(Boolean(str(p.title)), (el) => el.child(chartTitle(t, str(p.title))))
    .child(h_flex().w_full().gap(6)
      .child(mono(v_flex().w(40).flex_none().h(110).justify_between().text_size(10).text_color(t.dim))
        .child(div().text_right().child(fmtNumber(hi))).child(div().text_right().child(fmtNumber(lo))))
      .child(plot))
    .child(h_flex().w_full().child(div().w(46).flex_none())
      .child(div().relative().flex_1().h(14).text_size(10).text_color(t.dim).children(marks.map(mark))));
}

function code(ctx, p) {
  const { t } = ctx;
  const lines = (str(p.text) ?? "").split("\n");
  const shown = lines.slice(0, 40).join("\n") + (lines.length > 40 ? `\n… ${lines.length - 40} more lines` : "");
  return mono(div().w_full().px(12).py(10).rounded(8).bg(t.background).border_1().border_color(t.hairline ?? t.border)
    .text_size(13).line_height("19px").text_color(t.foreground)).child(shown);
}

function divider(ctx) {
  return div().w_full().h(1).bg(ctx.t.hairline ?? ctx.t.border);
}

function button(ctx, p, id) {
  const { t, view } = ctx;
  const label = str(p.label) ?? "", prompt = str(p.prompt);
  const ready = safePrompt(prompt) && Boolean(view.conv) && !view.conv.busy && view.link === "connected";
  // The tooltip shows what a click will send, so the click is an informed one.
  const tip = !prompt ? null : safePrompt(prompt) ? `Sends: ${prompt.slice(0, 300)}` : "A button can't run a slash command";
  return h_flex().child(noDrag(h_flex().id(id).h(32).px(14).flex_none().items_center().rounded(8).text_size(14)
    .border_1().border_color(t.border).text_color(ready ? t.foreground : t.dim)
    .when(Boolean(tip), (el) => el.tooltip(tip))
    .when(ready, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click((_e, cx) => { sendPrompt(view, prompt); cx.notify(); }))
    .child(label)));
}
