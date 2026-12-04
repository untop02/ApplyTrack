/**
 * Single-key shortcuts, as in many web apps. They never fire while typing
 * in a field, with a modifier held, or while a dialog is open.
 */

export const GO_TO: Record<string, { to: string; label: string }> = {
  d: { to: "/", label: "Dashboard" },
  a: { to: "/applications", label: "Applications" },
  i: { to: "/interviews", label: "Interviews" },
  f: { to: "/follow-ups", label: "Follow-ups" },
  y: { to: "/analytics", label: "Analytics" },
  r: { to: "/report", label: "Job-search report" },
  s: { to: "/settings", label: "Settings" },
};

export const SHORTCUTS: Array<{ keys: string[]; label: string }> = [
  { keys: ["⌘", "K"], label: "Command palette" },
  { keys: ["/"], label: "Search" },
  { keys: ["N"], label: "New application" },
  ...Object.entries(GO_TO).map(([key, { label }]) => ({ keys: ["G", key.toUpperCase()], label: `Go to ${label}` })),
  { keys: ["?"], label: "Show keyboard shortcuts" },
];

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === "TEXTAREA" || tag === "SELECT") return true;
  if (tag === "INPUT") {
    const type = (target as HTMLInputElement).type;
    return !["checkbox", "radio", "button", "submit", "reset", "range", "color", "file"].includes(type);
  }
  return false;
}

export type ShortcutAction =
  | { kind: "palette" }
  | { kind: "new" }
  | { kind: "help" }
  | { kind: "goto"; to: string }
  | { kind: "pending-g" }
  | null;

/** Pure key → action mapping; `pendingG` is true right after "g" was pressed. */
export function resolveShortcut(
  e: Pick<KeyboardEvent, "key" | "metaKey" | "ctrlKey" | "altKey">,
  pendingG: boolean,
): ShortcutAction {
  if (e.metaKey || e.ctrlKey || e.altKey) return null;
  const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (pendingG) {
    const target = GO_TO[key];
    return target ? { kind: "goto", to: target.to } : null;
  }
  if (key === "/") return { kind: "palette" };
  if (key === "n") return { kind: "new" };
  if (key === "?") return { kind: "help" };
  if (key === "g") return { kind: "pending-g" };
  return null;
}
