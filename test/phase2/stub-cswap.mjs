// Fake cswap for tests: "list --json" and "switch <n> --json" with state in stub-cswap-state.json.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const STATE = path.join(dir, "stub-cswap-state.json");
const LOG = path.join(dir, "stub-cswap-log.jsonl");
const argv = process.argv.slice(2);
const state = fs.existsSync(STATE) ? JSON.parse(fs.readFileSync(STATE, "utf8")) : { active: 1 };
const save = () => fs.writeFileSync(STATE, JSON.stringify(state));
const hasClaudeConfigDir = Object.keys(process.env).some((k) => /^CLAUDE_CONFIG_DIR$/i.test(k));
fs.appendFileSync(LOG, JSON.stringify({ argv, hasClaudeConfigDir, t: Date.now() }) + "\n");

if (state.failNext) {
  state.failNext = false;
  save();
  process.stderr.write("token refresh failed for a2@example.invalid\n");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const account = (n) => ({
  number: n, email: `a${n}@example.invalid`, organizationName: `Org ${n} of a${n}@example.invalid`, organizationUuid: `uuid-${n}`,
  isOrganization: n === 3, active: n === state.active, usageStatus: "ok",
  usage: { fiveHour: { pct: n * 5, resetsAt: "2026-12-06T10:00:00Z" }, sevenDay: { pct: n * 11, resetsAt: "2026-12-10T00:00:00Z" } },
  ...(n === 3 ? { alias: "qf" } : {}), ...(n === 2 ? { disabled: true } : {}),
  loginExpiresAt: "2027-01-01T00:00:00Z", plan: "max", usageFetchedAt: "2026-12-06T09:00:00Z", usageAgeSeconds: 30,
});

if (argv[0] === "list" && argv[1] === "--json") {
  console.log(JSON.stringify({ schemaVersion: 1, activeAccountNumber: state.active, accounts: [1, 2, 3].map(account) }));
} else if (argv[0] === "switch" && argv[2] === "--json") {
  const n = Number(argv[1]);
  if (![1, 2, 3].includes(n)) {
    process.stderr.write(`no such account a${argv[1]}@example.invalid\n`);
    process.exit(1);
  }
  await sleep(state.slowSwitchMs ?? 0);
  state.active = n;
  save();
  console.log(JSON.stringify({ ok: true, email: `a${n}@example.invalid` }));
} else {
  process.stderr.write(`stub-cswap: unsupported ${argv.join(" ")}\n`);
  process.exit(2);
}
// Marks the end, so the test can see whether two calls overlapped.
fs.appendFileSync(LOG, JSON.stringify({ end: argv[0], t: Date.now() }) + "\n");
