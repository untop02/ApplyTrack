import { readdirSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Guards the personal edition: the source tree must contain no demo-company
 * names, no synthetic-data generators and no placeholder persona. Test files
 * are excluded — they legitimately reference these tokens to prove absence.
 */
const FORBIDDEN = [
  "Alex Carter",
  "Alex",
  "createSeedData",
  "mulberry32",
  "Stripe",
  "Linear",
  "Notion",
  "Vercel",
  "Figma",
  "Airbnb",
  "Spotify",
  "Framer",
  "Raycast",
  "Dropbox",
  "GitLab",
  "Shopify",
  "Plaid",
  "Superhuman",
  "Atlassian",
  "Duolingo",
  "Cloudflare",
  "Datadog",
  "Retool",
  "Zapier",
  "Doist",
  "Wellfound",
];

const SRC_DIR = fileURLToPath(new URL("../", import.meta.url));

function collectFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      out.push(...collectFiles(full));
    } else if (!/\.(test|spec)\.(ts|tsx)$/.test(entry)) {
      out.push(full);
    }
  }
  return out;
}

describe("source purity", () => {
  it("contains no demo data generators or placeholder personas", () => {
    const offenders: string[] = [];
    for (const file of collectFiles(SRC_DIR)) {
      const content = readFileSync(file, "utf8");
      for (const token of FORBIDDEN) {
        if (content.includes(token)) offenders.push(`${file} → "${token}"`);
      }
    }
    expect(offenders).toEqual([]);
  });
});
