// End to end against the REAL claude (haiku, low effort, tiny prompts), fully isolated:
// own sidecar process, state dir phase4/e2e/state, cwd phase4/e2e/work, slot "e2e". Never the user's sidecar.json.
// Every tool permission is denied except the AskUserQuestion step. Run: node e2e-drive.mjs
import net from "node:net";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
function __ROOT() { return fileURLToPath(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const P4 = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SIDECAR = ROOT + "/sidecar/server.mjs";
const E2E = path.join(P4, "e2e");
const STATE_DIR = path.join(E2E, "state");
const WORK = path.join(E2E, "work");
const LOGF = path.join(P4, "e2e-drive.log");
const PROJECT = path.join(os.homedir(), ".claude", "projects", WORK.replace(/[^A-Za-z0-9]/g, "-"));
fs.rmSync(E2E, { recursive: true, force: true });
fs.mkdirSync(WORK, { recursive: true });
fs.writeFileSync(LOGF, "");
const log = (s) => { fs.appendFileSync(LOGF, s + "\n"); console.log(s); };

// Fixtures: hello.txt, a red 16x16 PNG, a one-page PDF with the word BANANA.
fs.writeFileSync(path.join(WORK, "hello.txt"), "PINEAPPLE\n");
function png(w, h, rgb) {
  const crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = crcT[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const row = Buffer.concat([Buffer.from([0]), Buffer.concat(Array(w).fill(Buffer.from(rgb)))]);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(Buffer.concat(Array(h).fill(row)))), chunk("IEND", Buffer.alloc(0))]);
}
fs.writeFileSync(path.join(WORK, "red.png"), png(16, 16, [255, 0, 0]));
function pdf(word) {
  const stream = `BT /F1 24 Tf 72 720 Td (${word}) Tj ET`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];
  let out = "%PDF-1.4\n";
  const offs = objs.map((o, i) => { const at = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return at; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  return out + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
}
fs.writeFileSync(path.join(WORK, "tiny.pdf"), pdf("BANANA"));

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms, what) {
  const end = Date.now() + ms;
  for (;;) { const v = fn(); if (v) return v; if (Date.now() > end) throw new Error(`timeout waiting for ${what}`); await sleep(20); }
}

const sidecar = spawn(process.execPath, [SIDECAR], { env: { ...process.env, HERDR_CHAT_STATE_DIR: STATE_DIR, HERDR_CHAT_IDLE_MS: "120000" }, stdio: ["ignore", "ignore", "pipe"] });
sidecar.stderr.on("data", (d) => fs.appendFileSync(LOGF, `[sidecar] ${d}`));
const state = await until(() => { try { return JSON.parse(fs.readFileSync(path.join(STATE_DIR, "sidecar.json"), "utf8")); } catch { return null; } }, 8000, "state");
const msgs = [];
let conv = null, allowAsk = false, nonAscii = 0;
const sock = net.connect(state.port, "127.0.0.1");
sock.on("error", () => {});
let buf = "";
const send = (o) => sock.write(JSON.stringify(o) + "\n");
sock.on("data", (d) => {
  for (const x of d) if (x >= 0x80) nonAscii++;
  buf += d.toString("latin1");
  let nl;
  while ((nl = buf.indexOf("\n")) !== -1) {
    const m = JSON.parse(buf.slice(0, nl));
    buf = buf.slice(nl + 1);
    msgs.push(m);
    if (m.t === "snapshot") conv = structuredClone(m.conv);
    else if (conv && m.conv === conv.id) {
      if (m.t === "meta") Object.assign(conv, m.patch);
      else if (m.t === "item") {
        const i = conv.items.findIndex((x) => x.id === m.item.id);
        if (m.item.status === "removed") { if (i !== -1) conv.items.splice(i, 1); } else if (i === -1) conv.items.push(m.item); else conv.items[i] = m.item;
        // Deny every tool, except the question step.
        if (m.item.kind === "permission" && m.item.status === "pending" && !(allowAsk && m.item.questions)) send({ t: "permission", conv: conv.id, id: m.item.id, decision: "deny" });
      } else if (m.t === "delta") { const it = conv.items.find((x) => x.id === m.id); if (it) it.text += m.text; }
    }
  }
});
const mark = () => msgs.length;
const waitFrom = (n, pred, ms, what) => until(() => msgs.slice(n).find(pred), ms, what);
const lastText = () => conv.items.filter((i) => i.kind === "text").at(-1)?.text ?? "";
async function turn(text, attachments) {
  const n = mark();
  send({ t: "send", conv: conv.id, text, ...(attachments ? { attachments } : {}) });
  await waitFrom(n, (m) => m.t === "meta" && m.patch.busy === true, 20000, "busy");
  await waitFrom(n, (m) => m.t === "meta" && m.patch.busy === false, 120000, `reply to ${text}`);
  return lastText();
}
async function command(name, args = "") {
  const n = mark();
  send({ t: "command", conv: conv.id, name, args });
  const m = await waitFrom(n, (m) => (m.t === "item" && m.item.kind === "command" && m.item.status !== "running") || (m.t === "error" && m.op === "command"), 120000, `/${name}`);
  return m.t === "error" ? { status: "error", output: m.message } : m.item;
}
const results = [];
async function step(name, fn) {
  try { const info = await fn(); results.push(true); log(`PASS ${name}${info ? " - " + info : ""}`); }
  catch (e) { results.push(false); log(`FAIL ${name}: ${e.message}`); }
}

send({ t: "hello", v: 2, token: state.token });
await until(() => msgs.find((m) => m.t === "welcome"), 5000, "welcome");
send({ t: "open", slot: "e2e", cwd: WORK });
await until(() => conv, 5000, "snapshot");

await step("1 commands list (warm spawn, free)", async () => {
  const c = await until(() => msgs.find((m) => m.t === "commands"), 30000, "commands");
  assert.ok(c.list.length >= 100);
  assert.ok(conv.models.length && conv.outputStyles.length);
  return `${c.list.length} commands, ${conv.models.length} models, styles ${conv.outputStyles.join("/")}, mode ${conv.permissionMode}`;
});
await step("2 free commands", async () => {
  const out = [];
  for (const [n, a] of [["model", "haiku"], ["effort", "low"], ["help", ""], ["cost", ""], ["context", ""], ["status", ""]]) {
    const r = await command(n, a);
    assert.equal(r.status, "done", `/${n}: ${r.output}`);
    if (n === "status") assert.ok(!r.output.includes("@"), "no email in /status");
    out.push(`/${n}: ${r.output.split("\n")[0].slice(0, 60)}`);
  }
  for (const mode of ["plan", "auto", "default"]) {
    const n = mark();
    send({ t: "mode", conv: conv.id, mode });
    await waitFrom(n, (m) => (m.t === "meta" && m.patch.permissionMode === mode) || m.t === "error", 15000, `mode ${mode}`).then((m) => assert.notEqual(m.t, "error", `${mode}: ${m.message}`));
  }
  for (const style of ["Concise", "default"]) {
    const n = mark();
    send({ t: "output-style", conv: conv.id, style });
    const m = await waitFrom(n, (m) => (m.t === "meta" && m.patch.outputStyle === style) || m.t === "error", 15000, `style ${style}`);
    assert.notEqual(m.t, "error", `${style}: ${m.message}`);
  }
  return out.join(" | ") + " | modes plan/auto/default ok, styles ok";
});
await step("3 Reply with OK", async () => { const t = await turn("Reply with exactly: OK"); assert.match(t, /OK/); return `"${t}", model ${conv.model}, cost ${conv.cost}`; });
await step("4a red.png", async () => { const t = await turn("What color is this image? One word.", [{ path: path.join(WORK, "red.png") }]); assert.match(t, /red/i); return t; });
await step("4b tiny.pdf document block", async () => { const t = await turn("What single word is in this PDF? One word.", [{ path: path.join(WORK, "tiny.pdf") }]); assert.match(t, /banana/i); return t; });
await step("4c hello.txt via @path", async () => { const t = await turn("What word is in this file? One word.", [{ path: path.join(WORK, "hello.txt") }]); assert.match(t, /pineapple/i); return t; });
await step("5 /rename + sessions", async () => {
  const r = await command("rename", "e2e-phase4");
  assert.equal(r.status, "done", r.output);
  assert.equal(conv.title, "e2e-phase4");
  const n = mark();
  send({ t: "sessions", conv: conv.id });
  const s = await waitFrom(n, (m) => m.t === "sessions", 10000, "sessions");
  const me = s.list.find((x) => x.sessionId === conv.sessionId);
  assert.equal(me?.title, "e2e-phase4");
  return `${s.list.length} session(s), live=${me.live}`;
});
await step("6 /compact", async () => {
  const r = await command("compact");
  assert.equal(r.status, "done", r.output);
  assert.ok(conv.items.some((i) => i.kind === "compact"));
  return r.output;
});
await step("7 queue: second message sent after the first result", async () => {
  const n = mark();
  send({ t: "send", conv: conv.id, text: "Count from 1 to 30, one number per line." });
  await waitFrom(n, (m) => m.t === "meta" && m.patch.busy === true, 20000, "busy");
  send({ t: "send", conv: conv.id, text: "Reply with exactly: DONE" });
  await waitFrom(n, (m) => m.t === "meta" && m.patch.queued === 1, 5000, "queued");
  await until(() => /DONE/.test(lastText()) && !conv.busy, 120000, "DONE");
  return `queued then sent; last "${lastText()}"`;
});
await step("7b interrupt keeps the queue", async () => {
  const n = mark();
  send({ t: "send", conv: conv.id, text: "Count from 1 to 200, one number per line." });
  await waitFrom(n, (m) => m.t === "delta", 60000, "streaming");
  send({ t: "send", conv: conv.id, text: "Reply with exactly: AFTER" });
  await waitFrom(n, (m) => m.t === "meta" && m.patch.queued === 1, 5000, "queued");
  send({ t: "interrupt", conv: conv.id });
  await waitFrom(n, (m) => m.t === "item" && m.item.text === "Interrupted", 30000, "interrupted");
  await until(() => /AFTER/.test(lastText()) && !conv.busy, 120000, "AFTER");
  return "interrupted, queued message then answered";
});
await step("8 AskUserQuestion", async () => {
  allowAsk = true;
  const n = mark();
  send({ t: "send", conv: conv.id, text: "Use the AskUserQuestion tool to ask me one yes/no question with options yes and no. Then reply with my answer only." });
  const p = await waitFrom(n, (m) => m.t === "item" && m.item.kind === "permission" && m.item.questions && m.item.status === "pending", 120000, "question");
  const q = p.item.questions[0];
  send({ t: "permission", conv: conv.id, id: p.item.id, decision: "allow", answers: { [q.question]: q.options[0]?.label ?? "yes" } });
  await waitFrom(n, (m) => m.t === "meta" && m.patch.busy === false, 120000, "turn end");
  allowAsk = false;
  return `asked "${q.question}", answered "${q.options[0]?.label}", reply "${lastText().slice(0, 60)}"`;
});
await step("9 /clear then resume the old session", async () => {
  const old = conv.sessionId;
  let n = mark();
  send({ t: "command", conv: conv.id, name: "clear", args: "" });
  await waitFrom(n, (m) => m.t === "snapshot", 10000, "clear snapshot");
  assert.equal(conv.sessionId, null);
  n = mark();
  send({ t: "resume", conv: conv.id, sessionId: old });
  await waitFrom(n, (m) => m.t === "snapshot" || m.t === "error", 10000, "resume");
  assert.equal(conv.sessionId, old);
  const hist = conv.items.length;
  assert.ok(hist > 3, "history rebuilt");
  const t = await turn("What word was in the text file earlier? One word.");
  assert.match(t, /pineapple/i);
  return `${hist} items rebuilt, answer "${t}"`;
});

log(`ASCII-only wire: ${nonAscii === 0}; total cost (cumulative of last process) ${conv.cost}`);
sock.end();
sidecar.kill();
await sleep(1500);
// Cleanup: the isolated transcripts and state.
fs.rmSync(PROJECT, { recursive: true, force: true });
fs.rmSync(STATE_DIR, { recursive: true, force: true });
const failed = results.filter((r) => !r).length;
log(`${results.length - failed}/${results.length} passed; removed ${PROJECT}`);
process.exit(failed ? 1 : 0);
