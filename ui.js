// Render helpers: header, transcript items, composer, chip row and the connection banner.
// Look: the claude.ai dark theme (colors, serif replies, centered column); see palette(). Menus: menus.js.
import { div } from "gpui-kit";
import { v_flex, h_flex, Textarea, TextView } from "gpui-base";
import { home, settings, fonts, props } from "herdr";
import { renderText, md } from "./openui-ui.js";
import { noDrag, icon, plusMenu, modelMenu, modeMenu, slashPopup, currentModel, pill, EFFORT_LABEL, MODE_LABEL, M } from "./menus.js";
import { kTokens } from "./slash.js";

export const COL = 720; // reading column; + 2 x 24 padding = claude.ai's 768
const BUSY = new Set(["starting", "thinking", "working", "compacting"]);
const LINK_TEXT = {
  connecting: "Connecting to the sidecar…",
  starting: "Starting the sidecar…",
  disconnected: "Disconnected. Reconnecting…",
  failed: "Couldn't reach the sidecar.",
};
const STATUS_TEXT = {
  starting: "Starting…",
  thinking: "Thinking…",
  working: "Working…",
  compacting: "Compacting conversation…",
  blocked: "Waiting for your approval…",
};

// claude.ai dark tokens; they override the theme keys ui.js and openui-ui.js already use.
const CLAUDE = {
  surface: "#191919", background: "#141414", raised: "#1f1f1f", popover: "#303030", composer: "#303030", bubble: "#252525",
  hover: "#ffffff13", selected: "#ffffff26", border: "#ffffff1a", hairline: "#ffffff0a", ring: "#ffffff14",
  foreground: "#ffffffed", muted: "#ffffff91", dim: "#ffffff66",
  brand: "#c6613f", brand_hover: "#d97757", glyph: "#d97757", accent: "#d97757", info: "#6aabf1",
  solid: "#efefef", solid_foreground: "#191919",
  done: "#53c556", working: "#e49c06", blocked: "#f49090", danger_bg: "#dc3c3d1f", danger_line: "#dc3c3d55", idle: "#ffffff66",
};
let FONTS = null;
// Dark only: light theme is out of scope, so settings().dark is ignored.
export function palette(t) {
  if (!FONTS) {
    const has = new Set(fonts());
    const pick = (names) => names.find((n) => has.has(n)) ?? null;
    FONTS = { serif: pick(["Georgia", "Sitka Text", "Cambria"]), sans: pick(["Segoe UI"]) };
  }
  return { ...t, ...CLAUDE, ...FONTS };
}

const family = (el, f) => el.when(Boolean(f), (e) => e.font_family(f));
const mono = (el) => el.font_family(settings().font_family);

function button(t, id, label, onClick, { primary = false, active = false, disabled = false } = {}) {
  return noDrag(h_flex().id(id).h(32).px(14).flex_none().items_center().rounded(8).text_size(14)
    .when(disabled, (e) => e.opacity(0.5))
    .when(!disabled, (e) => e.cursor_pointer().on_click((_e, cx) => { onClick(cx); cx.notify(); }))
    .when(primary, (e) => e.bg(t.solid).text_color(t.solid_foreground).when(!disabled, (s) => s.hover((h) => h.opacity(0.9))))
    .when(!primary, (e) => e.border_1().border_color(t.border).bg(active ? t.selected : "#00000000")
      .text_color(active ? t.foreground : t.muted).when(!disabled, (s) => s.hover((h) => h.bg(t.hover).text_color(t.foreground))))
    .child(label));
}

function iconButton(t, id, name, onClick, { tip, size = 28, iconSize = 18, active = false, fg = null } = {}) {
  return noDrag(div().id(id).size(size).flex().flex_none().items_center().justify_center().rounded(8).cursor_pointer()
    .text_color(active ? t.foreground : fg ?? t.muted).when(active, (e) => e.bg(t.selected))
    .when(!active, (e) => e.hover((s) => s.bg(t.hover).text_color(t.foreground)))
    .when(Boolean(tip), (e) => e.tooltip(tip))
    .on_click((_e, cx) => { onClick(cx); cx.notify(); })
    .child(icon(name, iconSize)));
}

// A text button under the composer (claude.ai's "Project", model and permission chips).
function textChip(t, id, children, onClick, { active = false, rest = null, tip = null, color = null } = {}) {
  // claude.ai: chips are primary text at rest; only secondary facts (effort, context %) are muted.
  return noDrag(h_flex().id(id).h(28).px(10).gap(6).flex_none().items_center().rounded(8).cursor_pointer().text_size(14)
    .text_color(color ?? t.foreground)
    .when(active, (e) => e.bg(t.selected)).when(!active && Boolean(rest), (e) => e.bg(rest))
    .when(!active, (e) => e.hover((s) => s.bg(t.hover).text_color(color ?? t.foreground)))
    .when(Boolean(tip), (e) => e.tooltip(tip))
    .on_click((_e, cx) => { onClick(cx); cx.notify(); })
    .children(children));
}

export function shortCwd(cwd) {
  if (!cwd) return "";
  const h = home().replace(/\\/g, "/");
  let p = cwd.replace(/\\/g, "/");
  if (p.toLowerCase().startsWith(h.toLowerCase())) p = "~" + p.slice(h.length);
  const parts = p.split("/");
  return parts.length > 4 ? "…/" + parts.slice(-3).join("/") : p;
}

const pct = (w) => `${Math.round((w?.utilization ?? 0) * 100)}%`;
const tokensK = (n) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(n ?? "?"));

export function usageLine(view) {
  const conv = view.conv, q = conv?.quota, facts = [];
  if (q?.five_hour || q?.seven_day) facts.push(`5h ${pct(q.five_hour)} · 7d ${pct(q.seven_day)}`);
  if (conv?.cost != null) facts.push(`$${conv.cost.toFixed(2)}`);
  return facts.join(" · ");
}

export function statusOf(view) {
  if (view.link !== "connected") return { label: view.link === "failed" ? "offline" : view.link, color: view.theme.muted, busy: false };
  const s = view.conv?.status ?? "idle";
  const t = view.theme;
  return { label: s, color: s === "blocked" || s === "exited" ? t.blocked : BUSY.has(s) ? t.working : t.idle, busy: BUSY.has(s) };
}

export function header(view, t) {
  const accs = view.accounts;
  const active = accs?.list.find((a) => a.number === accs.active);
  const cwd = view.conv?.cwd ?? view.cwd;
  const tip = usageLine(view);
  const title = view.conv?.title;
  return h_flex().flex_none().h(48).px(12).gap(4).items_center()
    .child(iconButton(t, "new", "new-chat", (cx) => view.newConversation(cx), { tip: "New chat" }))
    .child(iconButton(t, "history", "clock", () => view.openRecents(), { tip: "Recents", active: view.recentsOpen }))
    .child(div().ml(4).min_w(0).max_w("50%").truncate().text_size(14).text_color(title ? t.foreground : t.muted)
      .tooltip(cwd ?? "").child(title || shortCwd(cwd)))
    .child(div().flex_1())
    .child(noDrag(h_flex().id("account").h(32).pl(4).pr(8).gap(8).flex_none().items_center().rounded(8).cursor_pointer()
      .when(view.accountsOpen, (e) => e.bg(t.selected)).when(!view.accountsOpen, (e) => e.hover((s) => s.bg(t.hover)))
      .when(Boolean(tip), (e) => e.tooltip(tip))
      .on_click((_e, cx) => { view.toggleAccounts(cx); cx.notify(); })
      .child(avatar(t, active ? active.number : ""))
      .child(div().max_w(160).truncate().text_size(14).text_color(t.muted).child(accs ? accountLabel(active) : "…"))
      .child(icon("chevron-down", 14).text_color(t.dim))))
    // In a tab (opened from the "+" menu) the tab's own x closes it; × is only for the overlay window.
    .when(Boolean(props()?.overlay), (e) => e.child(iconButton(t, "close", "x", () => view.closeWindow(), { tip: "Close" })));
}

const avatar = (t, n) => div().size(24).flex().flex_none().items_center().justify_center().rounded_full().bg(t.selected)
  .text_size(12).font_semibold().text_color(t.foreground).child(String(n));

export function accountLabel(acc) {
  return acc ? acc.alias ?? `#${acc.number}` : "?";
}

const usage = (a) => [a.five != null && `5h ${Math.round(a.five)}%`, a.seven != null && `7d ${Math.round(a.seven)}%`].filter(Boolean).join(" · ");

// A floating card in our own tree rather than a Popover: no anchoring needed inside the overlay.
export function accountsPanel(view, t) {
  const accs = view.accounts;
  const panel = noDrag(v_flex().id("accounts").absolute().top(44).right(12).w(320).p(6).gap(2).rounded(12)
    .bg(t.popover).border_1().border_color(t.border).shadow_lg().text_size(14));
  const footer = v_flex().mt(4).pt(8).px(8).pb(2).gap(2).border_t(1).border_color(t.hairline).text_size(12).text_color(t.dim)
    .when(Boolean(usageLine(view)), (e) => e.child(div().child(usageLine(view))))
    .child(div().truncate().child(shortCwd(view.conv?.cwd ?? view.cwd)));
  if (!accs) return panel.child(div().px(8).py(6).text_color(t.dim).child("Loading accounts…")).child(footer);
  if (!accs.list.length) return panel.child(div().px(8).py(6).text_color(t.dim).child("cswap lists no accounts.")).child(footer);
  return panel.children(accs.list.map((a) => {
    const active = a.number === accs.active;
    const confirming = view.pendingSwitch === a.number;
    return v_flex().w_full().gap(6)
      .child(noDrag(h_flex().id(`acct-${a.number}`).w_full().h(36).px(8).gap(10).items_center().rounded(8)
        .when(!active && !view.switching, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => { view.pendingSwitch = a.number; cx.notify(); }))
        .child(avatar(t, a.number))
        .child(div().flex_1().min_w(0).truncate().text_color(active ? t.foreground : t.muted).child(a.label))
        .when(a.disabled, (el) => el.child(div().flex_none().text_size(12).text_color(t.dim).child("disabled")))
        .child(div().flex_none().text_size(12).text_color(t.dim).child(usage(a)))
        .when(active, (el) => el.child(icon("check", 16).text_color(t.foreground)))))
      .when(confirming && !active, (el) => el.child(v_flex().mx(4).mb(4).p(12).gap(8).rounded(10).border_1().border_color(t.border).bg(t.raised)
        .child(div().font_semibold().text_color(t.foreground).child(`Switch to ${a.label}?`))
        .child(div().text_size(13).text_color(t.muted)
          .child("This changes the account for every personal Claude session on this PC, including terminals. Running sessions continue on the new account."))
        .child(view.switching
          ? div().text_size(13).text_color(t.dim).child("Switching…")
          : h_flex().gap(8).justify_end()
            .child(button(t, `cancel-${a.number}`, "Cancel", () => { view.pendingSwitch = null; }))
            .child(button(t, `switch-${a.number}`, "Switch", () => view.switchAccount(a.number), { primary: true })))));
  })).child(footer);
}


export function banner(view, t) {
  const bad = view.link === "failed" || view.link === "disconnected";
  return h_flex().flex_none().w_full().justify_center().pb(4)
    .child(h_flex().h(32).px(12).gap(8).items_center().rounded(16).bg(t.popover).border_1().border_color(t.border)
      .text_size(13).text_color(view.link === "failed" ? t.blocked : t.muted)
      .child(LINK_TEXT[view.link] ?? view.link)
      .when(bad, (el) => el.child(noDrag(div().id("retry").h(24).px(10).flex().items_center().rounded(6).cursor_pointer()
        .text_color(t.foreground).hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { view.client.connect(cx); cx.notify(); })
        .child("Retry")))));
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export function emptyState(view, t) {
  return v_flex().flex_1().w_full().items_center().justify_center().px(24).pb(96)
    .child(h_flex().items_center().gap(12)
      .child(icon("spark", 32).text_color(t.glyph))
      .child(family(div(), t.serif).text_size(32).line_height("38px").text_color(t.foreground).child(greeting())))
    .child(div().h(24))
    .child(dock(view, t, 656));
}

// Everything at the foot of the window: error, confirm, queue, composer, chips.
export function dock(view, t, width = COL) {
  return v_flex().w_full().max_w(width).gap(8)
    .when(Boolean(view.error), (el) => el.child(errorLine(view, t)))
    .when(Boolean(view.confirm), (el) => el.child(confirmCard(view, t)))
    .child(queueStrip(view, t))
    .child(inputBar(view, t))
    .child(chipRow(view, t).mt(4)); // 12 px under the composer, as on claude.ai
}

// Queued messages and slash commands are drawn in the queue strip until they are sent.
const isQueued = (i) => i.queued && (i.kind === "user" || i.kind === "command");
export const visibleItems = (conv) => (conv?.items ?? []).filter((i) => !isQueued(i));

export function transcriptItem(view, item, t) {
  switch (item.kind) {
    case "user":
      return v_flex().w_full().items_end().pl(80).pt(12).gap(6)
        .when(Boolean(item.attachments?.length), (el) => el.child(h_flex().flex_wrap().justify_end().gap(6)
          .children(item.attachments.map((a) => h_flex().h(28).px(8).gap(6).items_center().rounded(8).bg(t.bubble)
            .text_size(13).text_color(t.muted).child(icon(a.kind === "image" ? "image" : "file", 14))
            .child(div().max_w(160).truncate().child(a.name))))))
        .when(Boolean(item.text), (el) => el.child(div().min_w(0).max_w("85%").px(16).py(10).rounded(16).bg(t.bubble)
          .text_size(15).line_height("22px").text_color(t.foreground).child(item.text)));
    case "text": return textItem(view, item, t);
    case "tool":
      return toolLine(view, item, t);
    case "command":
      return commandItem(view, item, t);
    case "permission":
      return permissionCard(view, item, t);
    case "compact":
      return h_flex().w_full().gap(8).items_center().py(8).text_size(12).text_color(t.dim)
        .child(div().flex_1().h(1).bg(t.border))
        .child(`context compacted · ${tokensK(item.pre)} → ${tokensK(item.post)} tokens`)
        .child(div().flex_1().h(1).bg(t.border));
    case "notice":
      return div().w_full().text_size(13).text_color(item.level === "error" ? t.blocked : t.dim).child(item.text);
  }
  return div();
}

// Assistant text: markdown plus openui-lang UI blocks.
export function textItem(view, item, t) {
  return renderText(view, item, t);
}

export function toolLine(view, item, t) {
  const open = view.openTools.has(item.id);
  const lines = (item.output ?? "").split("\n");
  const shown = lines.slice(0, 20).join("\n") + (lines.length > 20 ? `\n… ${lines.length - 20} more lines` : "");
  const status = item.status === "running" ? icon("loader", 14).text_color(t.dim).spin(900)
    : item.status === "error" ? icon("alert", 14).text_color(t.blocked) : icon("terminal", 14).text_color(t.dim);
  return v_flex().w_full().gap(4)
    .child(noDrag(h_flex().id(`tool-${item.id}`).w_full().h(28).px(8).gap(8).items_center().rounded(8).text_size(14)
      .text_color(t.muted).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground))
      .on_click((_e, cx) => { open ? view.openTools.delete(item.id) : view.openTools.add(item.id); cx.notify(); })
      .child(status)
      .child(div().flex_none().child(item.name))
      .child(mono(div().flex_1().min_w(0).truncate().text_size(12).text_color(t.dim)).child(item.summary ?? ""))
      .child(icon(open ? "chevron-down" : "chevron-right", 14).text_color(t.dim))))
    .when(open && Boolean(item.output), (el) => el.child(
      mono(div().ml(30).px(12).py(10).rounded(8).bg(t.background).border_1().border_color(t.hairline)
        .text_size(12).line_height("18px").text_color(t.muted)).child(shown)));
}

// A slash command typed in the composer, with its output under it (markdown; long output folds at 20 lines).
export function commandItem(view, item, t) {
  const out = item.output ?? "";
  const lines = out.split("\n");
  const long = lines.length > 20;
  const open = view.openTools.has(item.id);
  const text = long && !open ? lines.slice(0, 20).join("\n") : out;
  const err = item.status === "error";
  return v_flex().w_full().gap(6)
    .child(noDrag(h_flex().id(`command-${item.id}`).w_full().h(28).px(8).gap(8).items_center().rounded(8).text_size(13)
      .text_color(t.muted)
      .child(item.status === "running" ? icon("loader", 14).text_color(t.dim).spin(900)
        : err ? icon("alert", 14).text_color(t.blocked) : icon("terminal", 14).text_color(t.dim))
      .child(mono(div().flex_1().min_w(0).truncate()).child(`/${item.name}${item.args ? " " + item.args : ""}`))))
    .when(Boolean(out.trim()), (el) => el.child(family(v_flex().id(`command-out-${item.id}`).w_full().px(12).py(10).gap(6).rounded(10)
      .bg(t.raised).text_size(13).line_height("19px").text_color(err ? t.blocked : t.foreground), t.sans)
      .child(err ? div().child(text) : TextView.markdown(`cmd-${item.id}`, md(text)).raw_html(false).selectable(true))
      .when(long, (e) => e.child(noDrag(div().id(`command-more-${item.id}`).text_size(12).text_color(t.muted).cursor_pointer()
        .hover((s) => s.text_color(t.foreground))
        .on_click((_e, cx) => { open ? view.openTools.delete(item.id) : view.openTools.add(item.id); cx.notify(); })
        .child(open ? "Show less" : `Show ${lines.length - 20} more lines`))))));
}

export function permissionCard(view, item, t) {
  const pending = item.status === "pending";
  const decide = (decision, answers) => view.act({ t: "permission", id: item.id, decision, ...(answers ? { answers } : {}) });
  if (!pending) {
    return h_flex().w_full().h(28).px(8).gap(8).items_center().text_size(13).text_color(t.dim)
      .child(icon(item.status === "allowed" ? "check" : "x", 14))
      .child(div().flex_none().child(`${item.tool} ${item.status}`))
      .child(mono(div().flex_1().min_w(0).truncate().text_size(12)).child(item.summary ?? ""));
  }
  const card = v_flex().w_full().p(14).gap(10).rounded(12).border_1().border_color(t.border).bg(t.raised);
  const title = (text) => h_flex().gap(8).items_center()
    .child(icon("alert", 16).text_color(t.working))
    .child(div().text_size(14).font_semibold().text_color(t.foreground).child(text));
  if (item.plan != null || item.tool === "ExitPlanMode") {
    return card.child(title("Ready to code? Here is Claude's plan:"))
      .child(family(div().id(`plan-${item.id}`).max_h(420).overflow_y_scroll().px(12).py(10).rounded(8).bg(t.background)
        .border_1().border_color(t.hairline).text_size(14).line_height("21px").text_color(t.foreground), t.sans)
        .child(TextView.markdown(`plan-md-${item.id}`, md(item.plan ?? "")).raw_html(false).selectable(true)))
      .child(h_flex().gap(8).justify_end()
        .child(button(t, `keep-planning-${item.id}`, "Keep planning", () => decide("deny")))
        .when(Boolean(item.canAlways), (row) => row.child(button(t, `approve-edits-${item.id}`, "Approve and accept edits", () => decide("always"))))
        .child(button(t, `approve-${item.id}`, "Approve", () => decide("allow"), { primary: true })));
  }
  if (item.questions?.length) return questionCard(view, item, t, card, title, decide);
  return card.child(title(`Allow Claude to use ${item.tool}?`))
    .when(Boolean(item.summary), (el) => el.child(
      mono(div().px(12).py(10).rounded(8).bg(t.background).border_1().border_color(t.hairline).text_size(13).text_color(t.foreground)).child(item.summary)))
    .when(Boolean(item.reason), (el) => el.child(div().text_size(13).text_color(t.muted).child(item.reason)))
    .child(h_flex().gap(8).justify_end()
      .child(button(t, `deny-${item.id}`, "Deny", () => decide("deny")))
      .when(Boolean(item.canAlways), (row) => row.child(button(t, `always-${item.id}`, "Allow for session", () => decide("always"))))
      .child(button(t, `allow-${item.id}`, "Allow", () => decide("allow"), { primary: true })));
}

// AskUserQuestion: radio or checkbox rows per question; Submit sends {question: "label, label"}.
function questionCard(view, item, t, card, title, decide) {
  if (!view.answers.has(item.id)) view.answers.set(item.id, item.questions.map(() => new Set()));
  const picked = view.answers.get(item.id);
  const done = item.questions.every((_q, i) => picked[i].size > 0);
  const answers = () => Object.fromEntries(item.questions.map((q, i) => [q.question, [...picked[i]].join(", ")]));
  return card.child(title("Claude has a question"))
    .children(item.questions.map((q, i) => v_flex().gap(4)
      .child(h_flex().gap(8).items_center()
        .when(Boolean(q.header), (e) => e.child(pill(q.header)))
        .child(div().flex_1().min_w(0).text_size(14).text_color(t.foreground).child(q.question)))
      .children((q.options ?? []).map((o, j) => {
        const on = picked[i].has(o.label);
        return noDrag(h_flex().id(`q-${item.id}-${i}-${j}`).w_full().px(10).py(6).gap(10).items_start().rounded(8).cursor_pointer()
          .when(on, (e) => e.bg(t.selected)).when(!on, (e) => e.hover((s) => s.bg(t.hover)))
          .on_click((_e, cx) => {
            if (q.multiSelect) on ? picked[i].delete(o.label) : picked[i].add(o.label);
            else { picked[i].clear(); picked[i].add(o.label); }
            cx.notify();
          })
          .child(div().size(16).mt(2).flex_none().border_1().border_color(on ? M.check : t.muted).bg(on ? M.check : "#00000000")
            .when(!q.multiSelect, (e) => e.rounded_full()).when(Boolean(q.multiSelect), (e) => e.rounded(4)))
          .child(v_flex().flex_1().min_w(0)
            .child(div().text_size(14).text_color(t.foreground).child(o.label))
            .when(Boolean(o.description), (e) => e.child(div().text_size(13).text_color(t.muted).child(o.description)))));
      }))))
    .child(h_flex().gap(8).justify_end()
      .child(button(t, `deny-${item.id}`, "Skip", () => decide("deny")))
      .child(button(t, `submit-${item.id}`, "Submit", () => decide("allow", answers()), { primary: true, disabled: !done })));
}

// Below the last item: the streaming indicator, or a still spark that marks the end of a reply.
export function statusRow(view, t) {
  const st = statusOf(view);
  const s = view.conv?.status;
  const last = visibleItems(view.conv).at(-1);
  if (view.link === "connected" && (view.conv?.busy || st.busy || s === "blocked")) {
    const thinking = view.conv?.thinking;
    return h_flex().h(32).gap(10).items_center()
      .child(icon("spark", 20).text_color(t.glyph).spin(2400))
      .child(div().text_size(14).text_color(t.muted).loop("opacity", { from: 0.45, to: 1, period: 1400 })
        .child(thinking ? `Thinking… · ${kTokens(thinking)} tokens` : STATUS_TEXT[s] ?? "Working…"));
  }
  if (s === "exited") return div().text_size(13).text_color(t.dim).child("Session ended. Send a message to restart.");
  if (last?.kind === "text") return h_flex().h(32).items_center().child(icon("spark", 20).text_color(t.glyph));
  return div();
}

// The sidecar's answer to a rejected action; the next snapshot or item clears it.
export function errorLine(view, t) {
  return h_flex().w_full().max_w(COL).px(12).py(8).gap(8).items_center().rounded(10).bg(t.danger_bg)
    .border_1().border_color(t.danger_line).text_size(13).text_color(t.blocked)
    .child(icon("alert", 16))
    .child(div().flex_1().min_w(0).child(view.error))
    .child(noDrag(div().id("error-x").size(20).flex().flex_none().items_center().justify_center().rounded(6).cursor_pointer()
      .hover((s) => s.bg(t.hover)).on_click((_e, cx) => { view.error = null; cx.notify(); }).child(icon("x", 14))));
}

// "Start a new chat?" and friends: view.confirm = {text, ok, run}.
function confirmCard(view, t) {
  const c = view.confirm;
  return h_flex().w_full().px(12).py(8).gap(8).items_center().rounded(10).bg(t.raised).border_1().border_color(t.border)
    .text_size(13).text_color(t.foreground)
    .child(div().flex_1().min_w(0).child(c.text))
    .child(button(t, "confirm-cancel", "Cancel", () => { view.confirm = null; }))
    .child(button(t, "confirm-ok", c.ok, (cx) => { view.confirm = null; c.run(cx); }, { primary: true }));
}

// claude.ai's queue: messages typed while Claude works, sent one by one when each turn ends.
function queueStrip(view, t) {
  const queued = (view.conv?.items ?? []).filter(isQueued);
  if (!queued.length) return div();
  return v_flex().id("queue").w_full().px(10).py(6).gap(2).rounded(12).bg(t.raised).border_1().border_color(t.hairline)
    .child(div().px(2).text_size(13).text_color(t.muted).child(queued.length === 1 ? "1 message queued" : `${queued.length} messages queued`))
    .children(queued.map((q) => h_flex().h(28).gap(6).items_center()
      .child(div().flex_1().min_w(0).truncate().text_size(14).text_color(t.foreground)
        .child(q.kind === "command" ? `/${q.name}${q.args ? " " + q.args : ""}` : q.text || (q.attachments ?? []).map((a) => a.name).join(", ")))
      .child(noDrag(div().id(`send-now-${q.id}`).h(24).px(8).flex().flex_none().items_center().rounded(6).cursor_pointer()
        .text_size(13).text_color(t.muted).hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => { view.act({ t: "send-now", id: q.id }); cx.notify(); }).child("Send now")))
      .child(iconButton(t, `unqueue-${q.id}`, "x", () => view.act({ t: "unqueue", id: q.id }), { size: 24, iconSize: 14, tip: "Remove from queue" }))));
}

const IMAGE = /\.(png|jpe?g|gif|webp)$/i;

function attachmentChips(view, t) {
  return h_flex().w_full().px(2).gap(6).flex_wrap().children(view.attachments.map((a, n) =>
    h_flex().id(`chip-${n}`).h(32).pl(8).pr(4).gap(6).items_center().rounded(8).bg("#ffffff0d").border_1().border_color(t.ring)
      .text_size(13).text_color(t.foreground).tooltip(a.path)
      .child(icon(IMAGE.test(a.name) ? "image" : "file", 14).text_color(t.muted))
      .child(div().max_w(160).truncate().child(a.name))
      .child(iconButton(t, `chip-x-${n}`, "x", () => view.attachments.splice(n, 1), { size: 22, iconSize: 12, tip: `Remove ${a.name}` }))));
}

export function inputBar(view, t) {
  const conv = view.conv;
  const busy = Boolean(conv?.busy);
  const ready = view.link === "connected" && Boolean(conv);
  const hasText = Boolean(view.input.value().trim()) || view.attachments.length > 0;
  const stop = busy && !hasText;
  const lit = ready && (stop || hasText);
  return v_flex().id("composer").relative().w_full().p(8).gap(6).rounded(14)
    .bg(t.composer).border_1().border_color(t.ring).shadow_md()
    .on_key_down((e, cx) => view.onKey(e, cx))
    .on_drop((e, cx) => { view.addAttachments(e.paths); cx.notify(); })
    .when(view.attachments.length > 0, (el) => el.child(attachmentChips(view, t)))
    .child(noDrag(div().id("input").w_full().px(6).pt(4).min_h(48).cursor_text()
      .child(family(Textarea.new(view.input), t.sans).w_full().text_size(15).line_height("21px").text_color(t.foreground))))
    .child(h_flex().w_full().h(28).items_center().gap(4)
      .child(iconButton(t, "plus", "plus", () => view.toggleMenu("plus"), { tip: "Add files, connectors and more", active: view.menu === "plus", fg: t.foreground, iconSize: 20 }))
      .child(div().flex_1())
      // Idle: no fill, only the dim arrow (claude.ai); lit: the brand square.
      .child(noDrag(div().id("send").size(28).flex().flex_none().items_center().justify_center().rounded(8)
        .when(lit, (e) => e.bg(t.brand).cursor_pointer().hover((s) => s.bg(t.brand_hover)))
        .tooltip(stop ? "Stop (Esc)" : busy ? "Queue message" : "Send message")
        .on_click((_e, cx) => { stop ? view.act({ t: "interrupt" }) : view.sendInput(cx); cx.notify(); })
        .child(stop ? div().size(10).rounded(2).bg("#ffffff")
          : icon("arrow-up", 16).text_color(lit ? "#ffffff" : t.dim)))))
    .when(Boolean(view.popup), (el) => el.child(slashPopup(view, t)))
    .when(view.menu === "plus", (el) => el.child(plusMenu(view, t)));
}

// Under the composer: working folder on the left; context, model + effort and permission mode on the right.
export function chipRow(view, t) {
  const conv = view.conv;
  const cur = currentModel(conv);
  const name = cur?.displayName ?? (conv?.model ? ["opus", "sonnet", "haiku", "fable"].find((k) => conv.model.includes(k)) : null);
  const label = name ? name[0].toUpperCase() + name.slice(1) : "Model";
  const mode = conv?.permissionMode ?? "default";
  const ctx = conv?.context;
  return h_flex().relative().w_full().h(28).gap(2).items_center()
    .child(textChip(t, "cwd", [icon("folder", 14), div().max_w(220).truncate().child(shortCwd(conv?.cwd ?? view.cwd)), icon("chevron-down", 14)],
      (cx) => view.pickCwd(cx), { tip: `${conv?.cwd ?? view.cwd ?? ""}\nClick to start a chat in another folder` }))
    .child(div().flex_1())
    .when(ctx?.percentage != null, (el) => el.child(textChip(t, "context",
      [contextDot(t, ctx.percentage), div().text_size(13).child(`${Math.round(ctx.percentage)}%`)],
      () => view.runSlash("context", ""),
      { color: t.muted, tip: `${Math.round(ctx.percentage)}% of context used${ctx.autoCompactThreshold ? ` · auto-compact at ${Math.round(ctx.autoCompactThreshold > 1 ? ctx.autoCompactThreshold : ctx.autoCompactThreshold * 100)}%` : ""}` })))
    .child(textChip(t, "model", [div().text_color(t.foreground).child(label),
      ...(conv?.effort ? [div().text_color(t.muted).child(EFFORT_LABEL[conv.effort] ?? conv.effort)] : []), icon("chevron-down", 14)],
    () => view.toggleMenu("models"), { active: view.menu === "models" }))
    .child(textChip(t, "mode", [div().child(MODE_LABEL[mode] ?? mode), icon("chevron-down", 14)],
      () => view.toggleMenu("mode"), { active: view.menu === "mode", rest: "#ffffff13", color: mode === "bypassPermissions" ? M.warn : null,
        tip: "Permission mode (Shift+Tab)" }))
    .when(view.menu === "models", (el) => el.child(modelMenu(view, t)))
    .when(view.menu === "mode", (el) => el.child(modeMenu(view, t)));
}

// A small fill bar for the context meter (a ring needs a canvas path; a bar reads the same).
const contextDot = (t, p) => div().w(14).h(6).rounded(3).bg(t.hover).overflow_hidden()
  .child(div().h_full().w(Math.max(1, Math.min(14, Math.round((p / 100) * 14)))).bg(p >= 80 ? t.working : t.muted));
