// claude.ai-style menus: the shared menu card and rows, the "+", model and permission-mode menus,
// the "/" and "@" popup, and the Recents picker. Measured tokens: phase4/claude-ai-menus.md section 2.
import { div, svg } from "gpui-kit";
import { v_flex, h_flex, Input } from "gpui-base";
import { ago } from "./slash.js";

export const M = {
  bg: "#303030", ring: "#ffffff0a", text: "#ffffffed", hover: "#ffffff26", sep: "#ffffff1a", muted: "#ffffff91",
  check: "#257DE0", blue: "#2476D6", pill: "#ffffff0d", warnBg: "#fbb31514", warn: "#e49c06",
};

// Window overlays drag on any press a control doesn't stop.
export const noDrag = (el) => el.on_mouse_down("left", (_e, cx) => cx.stop_propagation());
export const icon = (name, size) => svg(`mods/herdr-chat/${name}.svg`).size(size).flex_none();

export const EFFORT_LABEL = { low: "Low", medium: "Medium", high: "High", xhigh: "Extra", max: "Max" };
export const MODE_LABEL = {
  default: "Ask permissions", acceptEdits: "Accept edits", plan: "Plan mode", auto: "Auto", bypassPermissions: "Bypass permissions",
};
const MODE_DESC = {
  default: "Claude asks before editing files or running commands.",
  acceptEdits: "Claude edits files without asking, and asks before running commands.",
  plan: "Claude plans and asks before making changes.",
  auto: "Claude works on its own and pauses to ask if something looks unsafe.",
  bypassPermissions: "Claude never asks. Use only in a sandbox.",
};

export function pill(text, warn = false) {
  return h_flex().h(18).px(6).flex_none().items_center().rounded(9).text_size(14).font_medium()
    .bg(warn ? M.warnBg : M.pill).text_color(warn ? M.warn : M.muted).child(warn ? `⚠ ${text}` : text);
}

export const sep = () => div().h(1).mx(10).my(4).flex_none().bg(M.sep);
export const menuHeader = (text) => div().px(10).py(4).text_size(13).line_height("17px").text_color(M.muted).child(text);

// One row. Two-line when `desc` is set. `active` keeps it highlighted (its submenu is open).
export function menuRow(id, { iconName, label, desc, kbd, right, chevron, checked, active, disabled, onClick, onHover, child } = {}) {
  const two = Boolean(desc);
  const row = h_flex().id(id).relative().w_full().px(10).gap(8).rounded(8).text_size(14).line_height("20px")
    .when(two, (e) => e.pt(4).pb(5).items_start()).when(!two, (e) => e.h(28).items_center())
    .text_color(disabled ? M.muted : M.text)
    .when(Boolean(active), (e) => e.bg(M.hover))
    .when(!disabled && !active, (e) => e.cursor_pointer().hover((s) => s.bg(M.hover)))
    .when(Boolean(onHover), (e) => e.on_hover((h, cx) => { if (h) { onHover(cx); cx.notify(); } }))
    .when(!disabled && Boolean(onClick), (e) => e.on_click((_e, cx) => { cx.stop_propagation(); onClick(cx); cx.notify(); }))
    .when(Boolean(iconName), (e) => e.child(icon(iconName, 20).text_color(M.text)))
    .child(two
      ? v_flex().flex_1().min_w(0).child(div().truncate().child(label))
        .child(div().text_size(13).line_height("17px").text_color(M.muted).child(desc))
      : div().flex_1().min_w(0).truncate().child(label))
    .when(right != null, (e) => e.child(right))
    .when(Boolean(kbd), (e) => e.child(div().flex_none().text_size(13).text_color(M.muted).child(kbd)))
    .when(Boolean(checked), (e) => e.child(icon("check", 16).text_color(M.check)))
    .when(Boolean(chevron), (e) => e.child(icon("chevron-right", 16).text_color(M.muted)));
  return noDrag(child ? row.child(child) : row);
}

export function menuCard(id, w, rows) {
  return noDrag(v_flex().id(id).w(w).p(6).rounded(14).bg(M.bg).border_1().border_color(M.ring).shadow_lg()
    .text_color(M.text).children(rows));
}

// A submenu hangs off its parent row, to the right (or left, for right-aligned menus). Our menus open
// upward from the composer near the window's foot, so it is bottom-aligned with the row and grows upward.
function submenu(id, w, rows, side = "right") {
  return noDrag(div().id(`${id}-wrap`).absolute().bottom(-6)
    .when(side === "right", (e) => e.left("100%").pl(10)).when(side === "left", (e) => e.right("100%").pr(10))
    .child(menuCard(id, w, rows)));
}

// Opens upward from its relative parent, 8 px clear of it.
export const above = (id, side, child) => noDrag(div().id(`${id}-above`).absolute().bottom("100%").pb(8)
  .when(side === "left", (e) => e.left(0)).when(side === "right", (e) => e.right(0)).child(child));

const parentRow = (view, id, key, opts, sub, side) => menuRow(id, {
  ...opts, chevron: true, active: view.sub === key,
  onHover: () => { view.sub = key; }, onClick: () => { view.sub = view.sub === key ? null : key; },
  child: view.sub === key ? sub() : null,
});
const leaf = (view, id, opts) => menuRow(id, { ...opts, onHover: () => { view.sub = null; } });

// "+": what claude.ai's does that Claude Code can do too.
export function plusMenu(view, t) {
  const conv = view.conv;
  const skills = (view.commands ?? []).filter((c) => c.kind === "skill" || c.kind === "plugin");
  const mcp = (view.commands ?? []).filter((c) => c.kind === "mcp");
  const styles = conv?.outputStyles?.length ? conv.outputStyles : ["default"];
  const cur = conv?.outputStyle ?? "default";
  const insert = (name) => () => view.insertCommand(name);
  return above("plus-menu", "left", menuCard("plus-menu", 305, [
    leaf(view, "attach", { iconName: "paperclip", label: "Add files or photos", kbd: "Ctrl+U", onClick: (cx) => view.attach(cx) }),
    leaf(view, "add-dir", { iconName: "folder-plus", label: "Add folder…", onClick: (cx) => view.addDir(cx) }),
    sep(),
    parentRow(view, "skills", "skills", { iconName: "book", label: "Skills" }, () => submenu("skills-menu", 240,
      skills.length
        ? [div().id("skills-list").max_h(320).overflow_y_scroll().children(skills.map((c) =>
          menuRow(`skill-${c.name}`, { iconName: "spark", label: c.name, onClick: insert(c.name) })))]
        : [menuHeader("No skills found")])),
    parentRow(view, "connectors", "connectors", { iconName: "plug", label: "Connectors" }, () => submenu("connectors-menu", 260, [
      menuRow("mcp-status", { iconName: "plug", label: "Show MCP servers", desc: "Status of every connected server", onClick: () => view.runSlash("mcp", "") }),
      ...(mcp.length ? [sep(), menuHeader("MCP prompts"),
        div().id("mcp-list").max_h(280).overflow_y_scroll().children(mcp.map((c) =>
          menuRow(`mcp-${c.name}`, { label: c.name.replace(/^mcp__/, ""), onClick: insert(c.name) })))] : []),
    ])),
    parentRow(view, "plus-mode", "mode", {
      iconName: "alert", label: "Permission mode",
      right: div().flex_none().text_color(M.muted).child(MODE_LABEL[view.conv?.permissionMode ?? "default"] ?? ""),
    }, () => submenu("plus-mode-menu", 288, modeRows(view, "plus-mode-"))),
    parentRow(view, "output-style", "output-style", { iconName: "palette", label: "Output style" }, () => submenu("output-style-menu", 220,
      styles.map((s) => menuRow(`style-${s}`, { label: s === "default" ? "Default" : s, checked: s === cur,
        onClick: () => { view.act({ t: "output-style", style: s }); view.closeMenus(); } })))),
    sep(),
    leaf(view, "resume", { iconName: "clock", label: "Resume conversation…", onClick: () => view.openRecents() }),
  ]));
}

// The models the CLI offers: the main ones in the menu, `overflow` ones under "More models".
export function modelsOf(conv) {
  const all = (conv?.models ?? []).filter((m) => m && m.value);
  return { main: all.filter((m) => !m.overflow && m.value !== "default"), more: all.filter((m) => m.overflow) };
}

export function currentModel(conv) {
  const m = conv?.model;
  if (!m) return null;
  const all = (conv?.models ?? []).filter((x) => x.value !== "default");
  return all.find((x) => x.value === m) ?? all.find((x) => x.resolvedModel === m) ?? all.find((x) => m.includes(x.value)) ?? null;
}

const effortsOf = (m) => m?.efforts ?? m?.supportedEffortLevels ?? ["low", "medium", "high", "xhigh", "max"];

export function modelMenu(view, t) {
  const conv = view.conv;
  const { main, more } = modelsOf(conv);
  const cur = currentModel(conv);
  const pick = (value) => () => { view.act({ t: "model", model: value }); view.closeMenus(); };
  // Main rows close an open submenu on hover; rows inside "More models" must not.
  const modelRow = (m, main) => menuRow(`model-${m.value}`, {
    label: m.displayName ?? m.value, desc: main ? m.description : null, checked: cur?.value === m.value,
    onHover: main ? () => { view.sub = null; } : null, onClick: pick(m.value),
  });
  // Before the CLI has listed its models: the three aliases, as before.
  const rows = main.length ? main.map((m) => modelRow(m, true))
    : [["opus", "Opus", "Most capable"], ["sonnet", "Sonnet", "Balanced"], ["haiku", "Haiku", "Fastest"]]
      .map(([value, displayName, description]) => modelRow({ value, displayName, description }, true));
  const levels = effortsOf(cur);
  const effort = conv?.effort ?? null;
  const effortSub = () => submenu("effort-menu", 320, [
    menuHeader("More effort means more complete answers, but takes longer and uses your limits faster."),
    ...levels.map((l) => menuRow(`effort-${l}`, {
      label: EFFORT_LABEL[l] ?? l, checked: effort === l,
      right: l === "medium" ? pill("Recommended") : l === "max" ? pill("4× or more usage", true) : null,
      onClick: () => { view.act({ t: "effort", level: l }); view.closeMenus(); },
    })),
  ], "left");
  return above("model-menu", "right", menuCard("model-menu", 362, [
    ...rows,
    sep(),
    parentRow(view, "effort", "effort", {
      label: "Effort", right: div().flex_none().text_color(M.muted).child(EFFORT_LABEL[effort] ?? "Default"),
    }, effortSub, "left"),
    ...(more.length ? [sep(), parentRow(view, "more-models", "more", { label: "More models" },
      () => submenu("more-menu", 240, more.map((m) => modelRow(m, false)), "left"), "left")] : []),
  ]));
}

// Also the "+" menu's "Permission mode" submenu (its ids get another prefix, so they stay unique).
const modeRows = (view, prefix) => Object.keys(MODE_LABEL).map((m) => menuRow(`${prefix}${m}`, {
  label: MODE_LABEL[m], desc: MODE_DESC[m], checked: (view.conv?.permissionMode ?? "default") === m,
  right: m === "bypassPermissions" ? pill("Unsafe", true) : null,
  onClick: () => { view.act({ t: "mode", mode: m }); view.closeMenus(); },
}));

export function modeMenu(view, t) {
  return above("mode-menu", "right", menuCard("mode-menu", 288, [menuHeader("Permission mode"), ...modeRows(view, "mode-")]));
}

export const POPUP_ROWS = 13; // 384 px of 28 px rows

// The "/" and "@" popup above the composer, with the highlighted command's description beside it.
export function slashPopup(view, t) {
  const p = view.popup;
  const mention = p.kind === "mention";
  const shown = p.items.slice(p.top, p.top + POPUP_ROWS);
  const sel = p.items[p.index];
  const rows = shown.length ? shown.map((e, k) => {
    const i = p.top + k, on = i === p.index;
    const dir = mention ? e.path.replace(/[^/]*\/?$/, "") : "";
    const base = mention ? e.path.slice(dir.length) || e.path : null;
    return noDrag(h_flex().id(`pop-${i}`).h(28).w_full().px(10).gap(8).items_center().rounded(8).cursor_pointer()
      .text_size(14).text_color(on ? "#ffffff" : M.text).when(on, (s) => s.bg(M.blue))
      .on_hover((h, cx) => { if (h && view.popup === p && p.index !== i) { p.index = i; cx.notify(); } })
      .on_click((_e, cx) => { p.index = i; view.acceptPopup(cx); cx.notify(); })
      .child(icon(mention ? (e.path.endsWith("/") ? "folder" : "file") : e.kind === "skill" || e.kind === "plugin" ? "spark" : e.kind === "mcp" ? "plug" : "terminal", 16))
      .child(mention
        ? h_flex().flex_1().min_w(0).gap(6).child(div().flex_none().max_w("60%").truncate().child(base))
          .child(div().flex_1().min_w(0).truncate().text_size(13).text_color(on ? "#ffffffb3" : M.muted).child(dir))
        // claude.ai rows show only the name; the argument hint is in the side tooltip.
        : div().flex_1().min_w(0).truncate().child(`/${e.name}`)));
  }) : [menuHeader(mention ? "No files match" : "No commands match")];
  const card = noDrag(v_flex().id("slash-popup").w(mention ? 360 : 240).p(6).rounded(14).bg(M.bg).border_1().border_color(M.ring).shadow_lg()
    .on_scroll_wheel((e, cx) => {
      const dy = e.delta?.y ?? e.delta?.pixels?.y ?? 0;
      const top = Math.max(0, Math.min(p.items.length - POPUP_ROWS, p.top + (dy < 0 ? 1 : dy > 0 ? -1 : 0)));
      if (top !== p.top) { p.top = top; cx.notify(); }
    })
    .children(rows));
  // A fixed-width row holds the tooltip so it sizes to its text (an absolute box alone shrinks to one word).
  const desc = !mention && (sel?.desc || sel?.hint) ? div().absolute().left(248).top(6 + (p.index - p.top) * 28).w(320).flex()
    .child(noDrag(div().id("slash-desc").max_w(320).px(8).py(3).rounded(6).bg(M.bg).border_1().border_color(M.ring).shadow_md()
      .text_size(13).line_height("18px").text_color(M.text).child(sel.hint ? `/${sel.name} ${sel.hint}${sel.desc ? ` — ${sel.desc}` : ""}` : sel.desc))) : null;
  return noDrag(div().id("slash-above").absolute().bottom("100%").left(0).pb(8).child(div().relative().child(card)
    .when(Boolean(desc), (e) => e.child(desc))));
}

// Recents: a floating card like the accounts panel.
export function recentsPanel(view, t, shortCwd) {
  const q = view.recentsSearch.value().trim().toLowerCase();
  const list = view.sessions;
  const rows = list ? (q ? list.filter((s) => `${s.title ?? ""} ${s.cwd ?? ""}`.toLowerCase().includes(q)) : list) : null;
  const toggle = (id, label, on, all) => noDrag(div().id(id).h(24).px(8).flex().items_center().rounded(6).text_size(13).cursor_pointer()
    .bg(on ? M.hover : "#00000000").text_color(on ? M.text : M.muted).hover((s) => s.text_color(M.text))
    .on_click((_e, cx) => { if (!on) { view.recentsAll = all; view.loadSessions(); } cx.notify(); })
    .child(label));
  return noDrag(v_flex().id("recents").absolute().top(44).left(12).w(420).max_h(480).p(6).gap(4).rounded(14)
    .bg(M.bg).border_1().border_color(M.ring).shadow_lg().text_size(14).text_color(M.text)
    .child(h_flex().h(32).px(8).gap(8).items_center().rounded(8).bg("#ffffff0d")
      .child(icon("search", 14).text_color(M.muted))
      .child(div().flex_1().min_w(0).child(Input.new(view.recentsSearch).w_full().text_size(14).text_color(M.text))))
    .child(h_flex().px(4).py(2).gap(4)
      .child(toggle("recents-here", "This folder", !view.recentsAll, false))
      .child(toggle("recents-all", "All projects", view.recentsAll, true)))
    .child(sep())
    .child(!rows ? menuHeader("Loading…") : !rows.length ? menuHeader(q ? "No chats match" : "No earlier chats here")
      : v_flex().id("recents-list").flex_1().min_h(0).overflow_y_scroll().children(rows.map((s) =>
        menuRow(`session-${String(s.sessionId).slice(0, 8)}`, {
          label: s.title || "Untitled", desc: [s.updatedAt ? ago(typeof s.updatedAt === "number" ? s.updatedAt : Date.parse(s.updatedAt)) : null, shortCwd(s.cwd)].filter(Boolean).join(" · "),
          right: s.live ? div().size(8).mt(6).flex_none().rounded_full().bg("#53c556").tooltip("Open in another window") : null,
          onClick: () => view.resume(s),
        })))));
}

