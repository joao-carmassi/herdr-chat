// Pure tests for the mod's openui.js. Run: node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON openui.test.mjs
import assert from "node:assert/strict";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder
const MOD = "file:///" + ROOT + "/";
const { splitSegments, splitBlocks, codeTokens, parseSegment, fmtNumber, barPercents, linePoints, flatHeadings } = await import(MOD + "openui.js");
const { createParser } = await import(MOD + "openui-lang.js");
const { schema } = await import(MOD + "openui-schema.js");

let failed = 0;
function test(name, fn) {
  try { fn(); console.log(`PASS ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}: ${e.stack}`); }
}
const kinds = (segs) => segs.map((s) => s.kind + (s.closed ? "" : "!")).join(",");

export const GALLERY = `root = Stack([h, intro, badges, card, table, row2, line, Divider(), list])
h = Heading("Gallery")
intro = Text("Plain **bold**", "info")
badges = Row([Badge("ok", "good"), Badge("plain")])
card = Card("Build", [Row([Stat("Duration", "4m", "-8%")]), Progress("Coverage", 87), Code("sh", "npm test"), Button("Rerun", "Rerun the build")])
table = Table(["Model", "Speed"], [["Opus", 38], ["Haiku", 100]])
row2 = Row([BarChart(["Mon", "Tue"], [1200, 3400], "Requests")])
line = LineChart(["Jan", "Feb", "Mar"], [3, 7, 4], "Signups")
list = List(["a", "b"], true)`;

test("splitSegments md only", () => assert.equal(kinds(splitSegments("hello\n**x**")), "md"));
test("splitSegments md + ui + md", () => {
  const s = splitSegments("intro\n```openui-lang\nroot = Stack([])\n```\nouter");
  assert.equal(kinds(s), "md,ui,md");
  assert.equal(s[1].text, "root = Stack([])");
});
test("splitSegments two ui blocks", () => assert.equal(kinds(splitSegments("```openui-lang\na\n```\n\n```openui-lang\nb\n```")), "ui,ui"));
test("splitSegments openui alias", () => assert.equal(kinds(splitSegments("```openui\na\n```")), "ui"));
test("splitSegments js fence holding an openui-lang line stays md", () =>
  assert.equal(kinds(splitSegments("````js\n```openui-lang\nx\n```\n````\nafter")), "md"));
test("splitSegments ~~~ fences", () => {
  assert.equal(kinds(splitSegments("~~~openui-lang\na\n```\nb\n~~~")), "ui");
  assert.equal(splitSegments("~~~openui-lang\na\n```\nb\n~~~")[0].text, "a\n```\nb");
});
test("splitSegments unclosed ui block", () => assert.equal(kinds(splitSegments("hi\n```openui-lang\nroot = St")), "md,ui!"));
test("splitSegments CRLF", () => {
  const s = splitSegments("hi\r\n```openui-lang\r\nroot = Stack([])\r\n```\r\n");
  assert.equal(kinds(s), "md,ui");
  assert.equal(s[1].text, "root = Stack([])");
});

test("splitSegments: a fence line inside a multi-line string stays in the block", () => {
  const s = splitSegments('Hi\n```openui-lang\nroot = Stack([c])\nc = Code("md", "use\n```\nnpm i \\"x\\"\n```\n")\n```\nbye');
  assert.equal(kinds(s), "md,ui,md");
  assert.equal(s[2].text, "bye");
  assert.equal(parseSegment(new Map(), "k", s[1].text, true).meta.errors.length, 0);
});

test("widened schema keeps Stat numbers and chart slots", () => {
  const r = parseSegment(new Map(), "k", 'root = Stack([Stat("Users", 1200, 5), BarChart(["A","B","C"], [10, "20", 30])])', true);
  assert.deepEqual(r.meta.errors, []);
  assert.deepEqual(r.root.props.children[0].props, { label: "Users", value: 1200, delta: 5 });
  assert.deepEqual(r.root.props.children[1].props.values, [10, "20", 30]);
});

const find = (node, name, out = []) => {
  if (node && typeof node === "object") {
    if (node.typeName === name) out.push(node);
    for (const v of Object.values(node.props ?? {})) (Array.isArray(v) ? v : [v]).forEach((c) => find(c, name, out));
  }
  return out;
};

test("parseSegment gallery: no errors, positional args land on props", () => {
  const r = parseSegment(new Map(), "k", GALLERY, true);
  assert.deepEqual(r.meta.errors, []);
  const one = (n) => find(r.root, n)[0].props;
  assert.equal(one("Heading").text, "Gallery");
  assert.deepEqual(one("Text"), { text: "Plain **bold**", tone: "info" });
  assert.deepEqual(one("Badge"), { label: "ok", tone: "good" });
  assert.equal(one("Card").title, "Build");
  assert.deepEqual(one("Stat"), { label: "Duration", value: "4m", delta: "-8%" });
  assert.deepEqual(one("Progress"), { label: "Coverage", value: 87 });
  assert.deepEqual(one("Code"), { lang: "sh", text: "npm test" });
  assert.deepEqual(one("Button"), { label: "Rerun", prompt: "Rerun the build" });
  assert.deepEqual(one("Table"), { columns: ["Model", "Speed"], rows: [["Opus", 38], ["Haiku", 100]] });
  assert.deepEqual(one("BarChart"), { labels: ["Mon", "Tue"], values: [1200, 3400], title: "Requests" });
  assert.deepEqual(one("LineChart"), { labels: ["Jan", "Feb", "Mar"], values: [3, 7, 4], title: "Signups" });
  assert.deepEqual(one("List"), { items: ["a", "b"], ordered: true });
  assert.equal(find(r.root, "Divider").length, 1);
  assert.equal(find(r.root, "Row").length, 3);
  assert.equal(r.root.typeName, "Stack");
});

test("parseSegment streaming in 7-char steps", () => {
  const cache = new Map();
  let sawPartial = false, last;
  for (let i = 7; i < GALLERY.length; i += 7) {
    last = parseSegment(cache, "k", GALLERY.slice(0, i), false);
    if (last.root?.partial) sawPartial = true;
  }
  const parser = cache.get("k").parser;
  const fin = parseSegment(cache, "k", GALLERY, true);
  assert.equal(cache.get("k").parser, parser, "same parser for prefix growth");
  assert.ok(sawPartial, "mid-stream roots are partial");
  assert.deepEqual(fin.root, createParser(schema, "Stack").parse(GALLERY).root);
});

test("parseSegment non-prefix update makes a new parser", () => {
  const cache = new Map();
  parseSegment(cache, "k", 'root = Stack([Text("a")])', false);
  const p1 = cache.get("k").parser;
  const r = parseSegment(cache, "k", 'root = Card("b", [])', true);
  assert.notEqual(cache.get("k").parser, p1);
  assert.equal(r.root.typeName, "Card");
});

test("parseSegment garbage never throws", () => {
  for (const g of ["hello (((", "root = ", "))) = ]]", "root = Stack([Foo(1)])", "\u0000\uffff"]) {
    const r = parseSegment(new Map(), "k", g, true);
    assert.ok(r.root === null || r.meta.errors.length, g);
  }
});

test("fmtNumber", () => {
  assert.equal(fmtNumber(1234567), "1.2M");
  assert.equal(fmtNumber(12345), "12.3k");
  assert.equal(fmtNumber(1234), "1,234");
  assert.equal(fmtNumber(-1234), "-1,234");
  assert.equal(fmtNumber(0.5), "0.5");
  assert.equal(fmtNumber(2.0), "2");
  assert.equal(fmtNumber(1.005), "1");
  assert.equal(fmtNumber(20000), "20k");
  assert.equal(fmtNumber(NaN), "NaN");
});
test("barPercents", () => {
  assert.deepEqual(barPercents([0, 5, 10, -3]), [0, 50, 100, 0]);
  assert.deepEqual(barPercents([0, NaN]), [0, 0]);
});
test("linePoints", () => {
  const pts = linePoints([3, 9, -2, 40]);
  for (const [x, y] of pts) assert.ok(x >= 2 && x <= 98 && y >= 6 && y <= 94);
  assert.equal(pts[3][1], 6);
  assert.equal(pts[2][1], 94);
  assert.deepEqual(linePoints([5, 5]).map((p) => p[1]), [50, 50]);
  const gap = linePoints([1, null, 3]);
  assert.deepEqual(gap.map((p) => p[0]), [2, 50, 98], "a gap keeps its x slot");
  assert.equal(gap[1][1], null);
  assert.deepEqual([gap[0][1], gap[2][1]], [94, 6]);
});

test("flatHeadings: headings become bold lines, fenced lines stay", () => {
  assert.equal(flatHeadings("# Title\ntext"), "\n**Title**\n\ntext");
  assert.equal(flatHeadings("## Sub ##"), "\n**Sub**\n");
  assert.equal(flatHeadings("```sh\n# keep\n```"), "```sh\n# keep\n```");
  assert.equal(flatHeadings("#tag\n#  "), "#tag\n#  ");
});

test("splitBlocks: md, GFM table, closed and open code fences", () => {
  const b = splitBlocks("Hi\n| A | B |\n|---|:-:|\n| 1 | a\\|b |\nafter\n```js\nconst a = 1;\n```\n```py\nx");
  assert.deepEqual(b.map((x) => x.kind), ["md", "table", "md", "code", "code"]);
  assert.deepEqual(b[1], { kind: "table", head: ["A", "B"], rows: [["1", "a|b"]] });
  assert.deepEqual(b[3], { kind: "code", lang: "js", text: "const a = 1;", closed: true });
  assert.equal(b[4].closed, false);
});
test("splitBlocks: a pipe line over a plain rule is not a table", () =>
  assert.deepEqual(splitBlocks("a | b\n---\nc").map((x) => x.kind), ["md"]));
test("codeTokens: keyword, string, function, number, comment", () => {
  assert.deepEqual(codeTokens('const x = f("a", 2); // c'),
    [["keyword", "const"], ["plain", " x = "], ["function", "f"], ["plain", "("], ["string", '"a"'], ["plain", ", "], ["number", "2"], ["plain", "); "], ["comment", "// c"]]);
  assert.deepEqual(codeTokens("color: #fff"), [["plain", "color: #fff"]]);
});

console.log(failed ? `${failed} FAILED` : "all passed");
process.exit(failed ? 1 : 0);
