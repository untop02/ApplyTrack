import { describe, expect, it } from "vitest";
import { normalizeUrl, safeHref } from "@/lib/utils";

describe("normalizeUrl", () => {
  it("adds https to bare addresses", () => {
    expect(normalizeUrl("www.firma.fi/jobs/1")).toBe("https://www.firma.fi/jobs/1");
    expect(normalizeUrl("  duunitori.fi  ")).toBe("https://duunitori.fi");
  });
  it("keeps http(s) URLs as they are", () => {
    expect(normalizeUrl("http://example.com/a?b=1")).toBe("http://example.com/a?b=1");
    expect(normalizeUrl("https://example.com")).toBe("https://example.com");
  });
  it("rejects unsafe schemes and non-addresses", () => {
    expect(normalizeUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeUrl("mailto:a@b.fi")).toBeNull();
    expect(normalizeUrl("not a url")).toBeNull();
    expect(normalizeUrl("")).toBeNull();
  });
});

describe("safeHref", () => {
  it("repairs stored links and drops unusable ones", () => {
    expect(safeHref("www.hsl.fi")).toBe("https://www.hsl.fi");
    expect(safeHref("javascript:void(0)")).toBeUndefined();
    expect(safeHref(undefined)).toBeUndefined();
  });
});
