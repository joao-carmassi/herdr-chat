// Run: node attach.test.mjs
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath as __f } from "node:url";
function __ROOT() { return __f(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder
const S = "file:///" + ROOT + "/sidecar/";
const { buildContent, pasteImage, cleanPastes, listFiles, rankFiles } = await import(S + "attach.mjs");

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "hc-attach-"));
const f = (name, bytes) => { const p = path.join(dir, name); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, bytes); return p; };
let n = 0;
const t = async (name, fn) => { await fn(); n++; console.log("PASS", name); };

await t("png -> image block, text last", () => {
  const p = f("red.png", Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  const { content, meta } = buildContent("Color?", [{ path: p }]);
  assert.deepEqual(content[0], { type: "text", text: "[Attached: red.png]" });
  assert.equal(content[1].type, "image");
  assert.equal(content[1].source.media_type, "image/png");
  assert.equal(content[1].source.data, Buffer.from([0x89, 0x50, 0x4e, 0x47]).toString("base64"));
  assert.deepEqual(content.at(-1), { type: "text", text: "Color?" });
  assert.deepEqual(meta, [{ name: "red.png", kind: "image", path: p }]);
});
await t("jpg mime, pdf -> document block", () => {
  assert.equal(buildContent("", [{ path: f("a.JPG", "x") }]).content[1].source.media_type, "image/jpeg");
  const { content, meta } = buildContent("Sum?", [{ path: f("tiny.pdf", "%PDF-1.4") }]);
  assert.deepEqual(content.slice(0, 2).map((b) => b.type), ["text", "document"]);
  assert.deepEqual(content[1], { type: "document", source: { type: "base64", media_type: "application/pdf", data: Buffer.from("%PDF-1.4").toString("base64") } });
  assert.equal(meta[0].kind, "pdf");
});
await t("txt -> @path before the text; spaced path -> @\"path\"", () => {
  const p = f("hello.txt", "PINEAPPLE");
  const { content, meta } = buildContent("What word?", [{ path: p }]);
  assert.deepEqual(content, [{ type: "text", text: `@${p}\n\nWhat word?` }]);
  assert.equal(meta[0].kind, "file");
  const q = f("with space/notes.md", "x");
  assert.equal(buildContent("", [{ path: q }]).content[0].text, `@"${q}"`);
});
await t("errors: oversize, missing, directory, relative", () => {
  const big = f("big.png", Buffer.alloc(3.75 * 1024 * 1024 + 1));
  assert.throws(() => buildContent("x", [{ path: big }]), /big.png is over 3.75 MB/);
  assert.throws(() => buildContent("x", [{ path: path.join(dir, "nope.png") }]), /nope.png does not exist/);
  assert.throws(() => buildContent("x", [{ path: dir }]), /is not a file/);
  assert.throws(() => buildContent("x", [{ path: "rel.txt" }]), /absolute/);
  assert.deepEqual(buildContent("", []).content, []);
});
await t("pasteImage with HERDR_CHAT_PASTE_CMD stub: success and no image", async () => {
  const stub = f("paste-stub.mjs", `import fs from "node:fs"; if (process.env.STUB_EMPTY) process.exit(2); fs.writeFileSync(process.argv.at(-1), "png");`);
  process.env.HERDR_CHAT_PASTE_CMD = `node ${stub.split(path.sep).join("/")}`;
  const out = path.join(dir, "p1.png");
  assert.equal(await pasteImage(out), true);
  assert.equal(fs.readFileSync(out, "utf8"), "png");
  process.env.STUB_EMPTY = "1";
  assert.equal(await pasteImage(path.join(dir, "p2.png")), false);
  delete process.env.STUB_EMPTY;
  delete process.env.HERDR_CHAT_PASTE_CMD;
});
await t("cleanPastes deletes only old files", () => {
  const pd = path.join(dir, "pastes");
  const old = f("pastes/old.png", "x"), fresh = f("pastes/new.png", "x");
  const t8 = (Date.now() - 8 * 24 * 3600 * 1000) / 1000;
  fs.utimesSync(old, t8, t8);
  cleanPastes(pd);
  assert.ok(!fs.existsSync(old) && fs.existsSync(fresh));
});
await t("listFiles walk (not a repo) skips node_modules; rankFiles", async () => {
  const w = path.join(dir, "walk");
  for (const p of ["src/main.js", "src/menus.js", "README.md", "node_modules/x/index.js", ".git/HEAD", "docs/main-notes.md"]) f(path.join("walk", p), "x");
  const files = await listFiles(w);
  assert.deepEqual(files.slice().sort(), ["README.md", "docs/main-notes.md", "src/main.js", "src/menus.js"]);
  const r = rankFiles(files, "main");
  assert.deepEqual(r.slice(0, 2), ["src/main.js", "docs/main-notes.md"]);
  assert.equal(rankFiles(files, "src/m").length, 2);
  assert.equal(rankFiles(files, "zzz").length, 0);
  assert.equal(rankFiles(files, "").length, 4);
});

fs.rmSync(dir, { recursive: true, force: true });
console.log(`attach tests passed (${n})`);
