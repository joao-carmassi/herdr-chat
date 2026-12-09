// Attachments (message content blocks), clipboard image paste and the @file index.
// Tested by phase4/test/attach.test.mjs.
import fs from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { rank } from "./commands.mjs";

const IMAGE = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp" };
const IMAGE_MAX = 3.75 * 1024 * 1024; // base64 <= 5 MB, the API limit
const PDF_MAX = 10 * 1024 * 1024;
const MB = (n) => `${+(n / 1024 / 1024).toFixed(2)} MB`;

// -> {content: blocks[], meta: [{name, kind, path}]}; throws Error with a user-facing message.
// Each image/PDF block follows an "[Attached: name]" line so the model can call it by its name.
export function buildContent(text, attachments = []) {
  const blocks = [], meta = [], refs = [];
  for (const a of attachments) {
    const p = a?.path;
    if (typeof p !== "string" || !path.isAbsolute(p)) throw new Error("attachment path must be absolute");
    const name = path.basename(p);
    let st;
    try { st = fs.statSync(p); } catch { throw new Error(`${name} does not exist`); }
    if (!st.isFile()) throw new Error(`${name} is not a file`);
    const ext = path.extname(p).toLowerCase();
    if (IMAGE[ext]) {
      if (st.size > IMAGE_MAX) throw new Error(`${name} is over ${MB(IMAGE_MAX)}`);
      blocks.push({ type: "text", text: `[Attached: ${name}]` });
      blocks.push({ type: "image", source: { type: "base64", media_type: IMAGE[ext], data: fs.readFileSync(p).toString("base64") } });
      meta.push({ name, kind: "image", path: p });
    } else if (ext === ".pdf") {
      if (st.size > PDF_MAX) throw new Error(`${name} is over ${MB(PDF_MAX)}`);
      blocks.push({ type: "text", text: `[Attached: ${name}]` });
      blocks.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: fs.readFileSync(p).toString("base64") } });
      meta.push({ name, kind: "pdf", path: p });
    } else {
      // The CLI reads @path itself; @"..." keeps a path with spaces whole (verified live, phase4/probe-audit).
      refs.push(/\s/.test(p) ? `@"${p}"` : `@${p}`);
      meta.push({ name, kind: "file", path: p });
    }
  }
  const body = [refs.join("\n"), text ?? ""].filter(Boolean).join("\n\n");
  if (body) blocks.push({ type: "text", text: body });
  return { content: blocks, meta };
}

// Saves the clipboard image as a PNG at `out`. Resolves true, or false when there is no image.
export function pasteImage(out) {
  let bin, args;
  if (process.env.HERDR_CHAT_PASTE_CMD) {
    // shortcut: split on spaces like HERDR_CHAT_CLAUDE_BIN; the output path is appended as the last argument.
    [bin, ...args] = process.env.HERDR_CHAT_PASTE_CMD.split(" ");
    args.push(out);
  } else {
    const q = out.replace(/'/g, "''");
    bin = "powershell";
    args = ["-NoProfile", "-STA", "-Command",
      `Add-Type -AssemblyName System.Windows.Forms; Add-Type -AssemblyName System.Drawing; $i = [System.Windows.Forms.Clipboard]::GetImage(); if ($null -eq $i) { exit 2 }; $i.Save('${q}', [System.Drawing.Imaging.ImageFormat]::Png)`];
  }
  return new Promise((resolve) => {
    execFile(bin, args, { windowsHide: true, timeout: 15000 }, (err) => resolve(!err && fs.existsSync(out)));
  });
}

export function cleanPastes(dir, maxAgeMs = 7 * 24 * 3600 * 1000) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return; }
  for (const n of names) {
    const f = path.join(dir, n);
    try { if (Date.now() - fs.statSync(f).mtimeMs > maxAgeMs) fs.unlinkSync(f); } catch {}
  }
}

const SKIP = new Set([".git", "node_modules", "dist", "build", ".venv"]);

function walk(root, maxDepth = 6, maxEntries = 20000) {
  const out = [];
  const go = (dir, rel, depth) => {
    if (depth > maxDepth || out.length >= maxEntries) return;
    let ents = [];
    try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) {
      if (out.length >= maxEntries) return;
      if (SKIP.has(e.name)) continue;
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) go(path.join(dir, e.name), r, depth + 1);
      else if (e.isFile()) out.push(r);
    }
  };
  go(root, "", 1);
  return out;
}

function gitFiles(cwd) {
  return new Promise((resolve) => {
    execFile("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd, windowsHide: true, timeout: 5000, maxBuffer: 64 << 20 },
      (err, stdout) => resolve(err ? null : stdout.split("\n").map((l) => l.trim()).filter(Boolean)));
  });
}

// Relative paths with "/" separators.
export async function listFiles(cwd) {
  return (await gitFiles(cwd)) ?? walk(cwd);
}

// Rank by the file name first, then by the whole path.
export function rankFiles(files, query, limit = 30) {
  const q = String(query ?? "");
  const base = (f) => f.slice(f.lastIndexOf("/") + 1);
  const byName = rank(files, q, base, limit);
  if (byName.length >= limit) return byName;
  const seen = new Set(byName);
  return byName.concat(rank(files.filter((f) => !seen.has(f)), q, (f) => f, limit - byName.length));
}
