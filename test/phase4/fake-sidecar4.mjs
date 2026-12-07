// node fake-sidecar4.mjs [stateFile] — speaks protocol v2 with canned data, for UI shots without claude.
// Writes ONLY its own state file (default: ./fake-state/sidecar.json); open the mod with props.stateFile pointing at it.
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL, fileURLToPath } from "node:url";
function __ROOT() { return fileURLToPath(new URL("../../", import.meta.url)).split(String.fromCharCode(92)).join("/").slice(0, -1); }
const ROOT = __ROOT(); // repo root = the mod folder

const here = path.dirname(fileURLToPath(import.meta.url));
const STATE = path.resolve(process.argv[2] ?? path.join(here, "fake-state", "sidecar.json"));
if (/AppData[\\/]Local[\\/]herdr-chat[\\/]sidecar\.json$/i.test(STATE)) throw new Error("refusing to overwrite the real sidecar state file");
const MOD = ROOT;
const { buildCatalog } = await import(pathToFileURL(`${MOD}/sidecar/commands.mjs`).href);
const fx = JSON.parse(fs.readFileSync(path.join(here, "fixtures", "initialize.json"), "utf8"));
const catalog = buildCatalog(fx.initialize, fx.init);
const models = fx.initialize.models.map((m) => ({ ...m, efforts: m.supportedEffortLevels ?? [] }));
const ascii = (o) => JSON.stringify(o).replace(/[\u007f-\uffff]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));

let n = 0;
const convs = new Map();
function makeConv(slot, cwd) {
  const id = `c${++n}`;
  const items = [
    { id: "u1", kind: "user", text: "Summarize the repo", attachments: [{ name: "diagram.png", kind: "image" }] },
    { id: "t1", kind: "text", text: "Here is a **short** summary.\n\n- one\n- two", live: false },
    { id: "x1", kind: "command", name: "cost", args: "", status: "done", output: "Total cost: $0.0123\nTotal duration (API): 4.2s\nUsage: 1,234 input, 56 output" },
    { id: "c1", kind: "compact", pre: 84975, post: 21717 },
    { id: "p1", kind: "permission", tool: "ExitPlanMode", status: "pending", plan: "## Plan\n1. Read the files\n2. Fix the bug\n3. Run the tests", canAlways: true },
  ];
  const conv = { id, slot, cwd, items, busy: false, status: "idle", model: "claude-opus-5-5", models, effort: "medium",
    permissionMode: "default", outputStyle: "default", outputStyles: fx.initialize.available_output_styles ?? ["default"],
    addDirs: [], context: { percentage: 42, totalTokens: 84000, maxTokens: 200000, autoCompactThreshold: 92 }, thinking: null,
    queued: 0, title: null, sessionId: "fake-session" };
  convs.set(id, conv);
  return conv;
}

const server = net.createServer((sock) => {
  let buf = "", sub = null;
  const send = (o) => sock.write(ascii(o) + "\n");
  const snap = (c) => send({ t: "snapshot", conv: c });
  const item = (c, it) => { const i = c.items.findIndex((x) => x.id === it.id); i < 0 ? c.items.push(it) : (c.items[i] = it); send({ t: "item", conv: c.id, item: it }); };
  const meta = (c, patch) => { Object.assign(c, patch); send({ t: "meta", conv: c.id, patch }); };
  sock.on("data", (d) => {
    buf += d.toString("latin1");
    const lines = buf.split("\n"); buf = lines.pop();
    for (const line of lines.filter(Boolean)) {
      const m = JSON.parse(line);
      const c = convs.get(m.conv) ?? sub;
      console.log("<", line.slice(0, 200));
      if (m.t === "hello") { if (m.token !== token) return sock.end(); send({ t: "welcome", v: 2, convs: [...convs.values()].map((x) => ({ id: x.id, slot: x.slot, cwd: x.cwd, busy: x.busy, title: x.title })) }); }
      else if (m.t === "open") { sub = [...convs.values()].find((x) => x.slot === m.slot) ?? makeConv(m.slot, m.cwd); snap(sub); send({ t: "commands", conv: sub.id, list: catalog }); }
      else if (m.t === "accounts") send({ t: "accounts", active: 1, list: [{ number: 1, label: "#1 fake" }] });
      else if (m.t === "new") { c.items = []; c.title = null; if (m.cwd) c.cwd = m.cwd; snap(c); }
      else if (m.t === "command") {
        const id = `x${++n}`;
        item(c, { id, kind: "command", name: m.name, args: m.args, status: "done", output: `Fake output of **/${m.name}**${m.args ? ` with \`${m.args}\`` : ""}.` });
      } else if (m.t === "send") {
        const id = `u${++n}`;
        if (c.busy) { item(c, { id, kind: "user", text: m.text, queued: true }); meta(c, { queued: c.items.filter((i) => i.queued).length }); continue; }
        item(c, { id, kind: "user", text: m.text, attachments: (m.attachments ?? []).map((a) => ({ name: path.basename(a.path), kind: /\.(png|jpe?g|gif|webp)$/i.test(a.path) ? "image" : "file" })) });
        meta(c, { busy: true, status: "thinking", thinking: 1200 });
        // "hold" keeps the turn running so the queue strip and stop button can be shot.
        if (!/hold/.test(m.text)) setTimeout(() => { item(c, { id: `t${++n}`, kind: "text", text: `Echo: ${m.text}`, live: false }); meta(c, { busy: false, status: "idle", thinking: null }); }, 400);
      } else if (m.t === "interrupt") meta(c, { busy: false, status: "idle", thinking: null });
      else if (m.t === "unqueue") { item(c, { id: m.id, kind: "user", status: "removed" }); c.items = c.items.filter((i) => i.id !== m.id); }
      else if (m.t === "model") meta(c, { model: m.model });
      else if (m.t === "effort") meta(c, { effort: m.level });
      else if (m.t === "mode") meta(c, { permissionMode: m.mode });
      else if (m.t === "output-style") meta(c, { outputStyle: m.style });
      else if (m.t === "permission") { const p = c.items.find((i) => i.id === m.id); if (p) item(c, { ...p, status: m.decision === "deny" ? "denied" : "allowed" }); }
      else if (m.t === "sessions") send({ t: "sessions", conv: c.id, list: [
        { sessionId: "aaaaaaaa-1", title: "Fix the login bug", cwd: c.cwd, updatedAt: Date.now() - 2 * 3600e3, live: false },
        { sessionId: "bbbbbbbb-2", title: "Phase 4 spec review", cwd: c.cwd, updatedAt: Date.now() - 26 * 3600e3, live: true }] });
      else if (m.t === "files") send({ t: "files", conv: c.id, query: m.query, items: ["src/", "src/main.js", "src/ui.js", "README.md"].filter((p) => p.includes(m.query)).map((p) => ({ path: p })) });
      else if (m.t === "paste-image") send({ t: "error", op: "paste-image", message: "The clipboard holds no image" });
      else if (m.t === "resume") { c.items = [{ id: "r1", kind: "user", text: "(resumed history)" }]; snap(c); }
      else send({ t: "error", message: `unknown message ${m.t}` });
    }
  });
  sock.on("error", () => {});
});
const token = Math.random().toString(36).slice(2);
server.listen(0, "127.0.0.1", () => {
  fs.mkdirSync(path.dirname(STATE), { recursive: true });
  fs.writeFileSync(STATE, JSON.stringify({ port: server.address().port, token, pid: process.pid }));
  console.log(`fake sidecar on ${server.address().port}, state ${STATE}`);
});
const bye = () => { try { fs.unlinkSync(STATE); } catch {} process.exit(0); };
process.on("SIGINT", bye); process.on("SIGTERM", bye);
