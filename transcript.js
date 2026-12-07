// Pure helpers for the sidecar protocol: no herdr imports, so Node tests can load this file.

// The mod runtime has no TextEncoder, so every line on the wire is ASCII: chars above 0x7e go as \uXXXX.
export function asciiJson(obj) {
  return JSON.stringify(obj).replace(/[\u007f-￿]/g, (c) => "\\u" + c.charCodeAt(0).toString(16).padStart(4, "0"));
}

// Appends ASCII bytes to state.buf and returns the complete lines; the partial tail stays in state.buf.
export function takeLines(state, bytes) {
  let s = state.buf ?? "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 8192));
  const lines = s.split("\n");
  state.buf = lines.pop();
  return lines.filter((l) => l.trim());
}

// Applies one sidecar message to view.conv / view.convs. Returns true when the transcript grew,
// so the view can keep itself scrolled to the end.
export function applyEvent(view, msg) {
  switch (msg.t) {
    case "welcome":
      view.convs = msg.convs;
      return false;
    case "snapshot":
      // The command list belongs to the slot: a fresh snapshot of the same slot keeps it.
      if (view.conv?.slot !== msg.conv.slot) view.commands = null;
      view.conv = msg.conv;
      view.error = null;
      return true;
    case "error":
      view.error = msg.message;
      return false;
    case "accounts":
      // Only the tagged reply to a switch ends one; a plain list refresh can arrive mid-switch.
      if (view.switching && msg.switched != null) {
        if (msg.active === msg.switched) view.accountsOpen = false;
        view.pendingSwitch = null;
        view.switching = false;
      }
      view.accounts = { active: msg.active, list: msg.list };
      return false;
  }
  const conv = view.conv;
  if (!conv || msg.conv !== conv.id) return false;
  // Client-scoped replies: stored for the view to draw.
  switch (msg.t) {
    case "commands":
      view.commands = msg.list;
      return false;
    case "sessions":
      view.sessions = msg.list;
      return false;
    case "files":
      view.files = { query: msg.query, items: msg.items };
      return false;
    case "attachment":
      view.attachments = [...(view.attachments ?? []), { path: msg.path, name: msg.name }].slice(0, 10);
      return false;
    case "export":
      view.exported = msg.text;
      return false;
  }
  if (msg.t === "meta") {
    Object.assign(conv, msg.patch);
    return false;
  }
  if (msg.t === "item") {
    view.error = null;
    const i = conv.items.findIndex((it) => it.id === msg.item.id);
    // A queued message taken back is patched "removed" once, then gone.
    if (msg.item.status === "removed") {
      if (i >= 0) conv.items.splice(i, 1);
      return false;
    }
    if (i < 0) conv.items.push(msg.item);
    else conv.items[i] = msg.item;
    return true;
  }
  if (msg.t === "delta") {
    const item = conv.items.find((it) => it.id === msg.id);
    if (!item) return false;
    item.text = (item.text ?? "") + msg.text;
    return true;
  }
  return false;
}
