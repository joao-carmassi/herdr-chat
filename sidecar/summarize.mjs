// Pure helpers that turn CLI payloads into short item text.

const cap = (s, n) => (s.length > n ? s.slice(0, n - 1) + "\u2026" : s);

export function toolSummary(name, input = {}) {
  let s;
  if (name === "Bash" && typeof input.command === "string") s = input.command;
  else if (typeof input.file_path === "string") s = input.file_path;
  else s = JSON.stringify(input);
  return cap(s, 300);
}

export function resultText(content) {
  const s = typeof content === "string"
    ? content
    : (content ?? []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  return s.slice(0, 2000);
}

// { five_hour: {utilization, resetsAt}, seven_day: {...} }; keys follow the CLI's window names.
export function quotaFrom(info) {
  const pick = (w) => ({ utilization: w.utilization, resetsAt: w.resetsAt });
  if (info.unifiedWindows) {
    const q = {};
    for (const [k, w] of Object.entries(info.unifiedWindows)) q[k] = pick(w);
    return q;
  }
  return info.rateLimitType ? { [info.rateLimitType]: pick(info) } : null;
}

export function stripAnsi(s) {
  return s.replace(/\x1b\[[0-9;?]*[ -\/]*[@-~]/g, "");
}
