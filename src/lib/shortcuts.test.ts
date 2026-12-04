import { describe, expect, it } from "vitest";
import { resolveShortcut } from "@/lib/shortcuts";

const key = (k: string, mods: Partial<{ metaKey: boolean; ctrlKey: boolean; altKey: boolean }> = {}) => ({
  key: k,
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  ...mods,
});

describe("resolveShortcut", () => {
  it("maps single keys", () => {
    expect(resolveShortcut(key("/"), false)).toEqual({ kind: "palette" });
    expect(resolveShortcut(key("n"), false)).toEqual({ kind: "new" });
    expect(resolveShortcut(key("N"), false)).toEqual({ kind: "new" });
    expect(resolveShortcut(key("?"), false)).toEqual({ kind: "help" });
  });
  it("supports g-prefixed navigation", () => {
    expect(resolveShortcut(key("g"), false)).toEqual({ kind: "pending-g" });
    expect(resolveShortcut(key("f"), true)).toEqual({ kind: "goto", to: "/follow-ups" });
    expect(resolveShortcut(key("x"), true)).toBeNull();
  });
  it("ignores modified keys so browser shortcuts keep working", () => {
    expect(resolveShortcut(key("n", { metaKey: true }), false)).toBeNull();
    expect(resolveShortcut(key("n", { ctrlKey: true }), false)).toBeNull();
  });
});
