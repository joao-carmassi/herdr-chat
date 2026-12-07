// Finds, starts and talks to the sidecar over NDJSON on 127.0.0.1.
import { hc, home, appHome, readTextFile, props } from "herdr";
import net from "net";
import { asciiJson, takeLines } from "./transcript.js";

// A `stateFile` prop points a test copy at its own sidecar; that copy never starts one itself.
const STATE_FILE = () => props()?.stateFile ?? `${home()}/AppData/Local/herdr-chat/sidecar.json`;
const RETRY_MS = 300;
const MAX_TRIES = 20;
const HELLO_MS = 3000;

// onStatus gets "connecting" | "starting" | "connected" | "disconnected" | "failed".
export class SidecarClient {
  constructor(onMessage, onStatus) {
    this.onMessage = onMessage;
    this.onStatus = onStatus;
    this.sock = null;
    this.gen = 0;
    this.started = false;
  }

  // Starts over: a bumped generation makes any older loop or timer stop at its next step.
  connect(cx) {
    const gen = ++this.gen;
    this.close();
    this.tries = 0;
    this.started = false;
    this.onStatus("connecting");
    this.attempt(cx, gen);
  }

  send(obj) {
    if (!this.sock) return false;
    this.sock.write(asciiJson(obj) + "\n").catch(() => {});
    return true;
  }

  close() {
    if (this.sock) this.sock.close();
    this.sock = null;
  }

  attempt(cx, gen) {
    cx.spawn(async (cx) => {
      const state = await this.readStateFile();
      const sock = state && (await this.open(state.port, state.token));
      if (gen !== this.gen) return sock?.close();
      if (sock) {
        this.sock = sock;
        const welcomed = await this.readLoop(sock, cx, gen);
        if (gen !== this.gen) return;
        this.sock = null;
        if (welcomed) {
          // A dropped sidecar is either back in a second or needs starting again.
          this.onStatus("disconnected", cx);
          this.tries = 0;
          this.started = false;
          cx.timer.after(1000, (cx) => gen === this.gen && this.attempt(cx, gen));
          return;
        }
      }
      if (!this.started && !props()?.stateFile) {
        this.started = true;
        this.onStatus("starting", cx);
        await this.startSidecar();
        if (gen !== this.gen) return;
      }
      if (++this.tries > MAX_TRIES) return this.onStatus("failed", cx);
      cx.timer.after(RETRY_MS, (cx) => gen === this.gen && this.attempt(cx, gen));
    });
  }

  async readStateFile() {
    try {
      const s = JSON.parse((await readTextFile(STATE_FILE())) ?? "null");
      return s && Number.isInteger(s.port) && typeof s.token === "string" ? s : null;
    } catch {
      return null;
    }
  }

  // The unique terminal name doubles as a single-instance lock: a second start just fails.
  async startSidecar() {
    try {
      await hc(["run", "--bg", "--no-parent", "--rm", "--name", "herdr-chat",
        "--cwd", `${appHome()}/mods/herdr-chat/sidecar`, "--", "node", "server.mjs"]);
    } catch {}
  }

  async open(port, token) {
    try {
      const sock = await net.connect("127.0.0.1", port);
      await sock.write(asciiJson({ t: "hello", v: 2, token }) + "\n");
      return sock;
    } catch {
      return null;
    }
  }

  // Resolves when the socket ends; true if the sidecar said welcome first.
  async readLoop(sock, cx, gen) {
    const state = { buf: "" };
    let welcomed = false;
    // A stale state file can point at a port some other process now holds; don't wait on it forever.
    // close() doesn't wake a pending read, so race the read instead.
    const deadline = new Promise((resolve) => cx.timer.after(HELLO_MS, () => resolve("timeout")));
    try {
      for (;;) {
        const bytes = await (welcomed ? sock.read() : Promise.race([sock.read(), deadline]));
        if (bytes === null || bytes === "timeout" || gen !== this.gen) break;
        for (const line of takeLines(state, bytes)) {
          let msg;
          try { msg = JSON.parse(line); } catch { continue; }
          if (msg.t === "welcome" && !welcomed) {
            welcomed = true;
            this.onStatus("connected", cx);
          }
          this.onMessage(msg, cx);
        }
        cx.notify();
      }
    } catch {}
    sock.close();
    return welcomed;
  }
}
