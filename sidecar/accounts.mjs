// Claude account list and switch through cswap. Only number, alias, label, usage % and disabled
// leave this file: emails, organizations, plans and tokens stay here.
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";

// Default install location; override with HERDR_CHAT_CSWAP_BIN.
const CSWAP = path.join(os.homedir(), ".local", "bin", "cswap.exe");
let queue = Promise.resolve();

function cswapBin() {
  // shortcut: split on spaces, so paths with spaces are unsupported; add quoting if ever needed.
  return process.env.HERDR_CHAT_CSWAP_BIN ? process.env.HERDR_CHAT_CSWAP_BIN.split(" ") : [CSWAP];
}

// cswap must act on the default (personal) config, not whatever config this process inherited.
function cswapEnv() {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^CLAUDE_CONFIG_DIR$/i.test(k)) delete env[k];
  return env;
}

const redact = (s) => String(s ?? "").replace(/\S+@\S+/g, "<account>").trim().slice(0, 300);

// One cswap at a time: a list racing a switch could report the old account.
function run(args) {
  const [bin, ...pre] = cswapBin();
  const job = queue.then(() => new Promise((resolve, reject) => {
    execFile(bin, [...pre, ...args], { env: cswapEnv(), windowsHide: true, timeout: 20000, maxBuffer: 1 << 20 }, (err, stdout, stderr) => {
      if (err) reject(new Error(redact(stderr) || redact(err.message) || "cswap failed"));
      else resolve(stdout);
    });
  }));
  queue = job.catch(() => {});
  return job;
}

export function toPublic(json) {
  const list = (Array.isArray(json?.accounts) ? json.accounts : []).filter((a) => Number.isInteger(a?.number)).map((a) => {
    const alias = typeof a.alias === "string" && a.alias ? a.alias : null;
    const pct = (w) => (typeof w?.pct === "number" ? w.pct : null);
    return { number: a.number, alias, label: alias ?? `#${a.number}`, five: pct(a.usage?.fiveHour), seven: pct(a.usage?.sevenDay), disabled: Boolean(a.disabled) };
  });
  return { active: Number.isInteger(json?.activeAccountNumber) ? json.activeAccountNumber : null, list };
}

export async function listAccounts() {
  const out = await run(["list", "--json"]);
  try { return toPublic(JSON.parse(out)); } catch { throw new Error("cswap list gave unreadable output"); }
}

export async function switchAccount(number) {
  // A bare "cswap switch" rotates accounts, so only a known integer ever reaches the command line.
  if (!Number.isInteger(number)) throw new Error("unknown account");
  const { list } = await listAccounts();
  if (!list.some((a) => a.number === number)) throw new Error("unknown account");
  await run(["switch", String(number), "--json"]);
  return listAccounts();
}
