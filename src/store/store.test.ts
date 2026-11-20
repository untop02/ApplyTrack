import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import {
  CORRUPT_BACKUP_KEY,
  LEGACY_BACKUP_KEY,
  LEGACY_KEY,
  STORAGE_KEY,
  deleteLegacyBackup,
  getLegacyBackup,
  loadStore,
  type StorageLike,
} from "@/store/storage";

function stubStorage(initial: Record<string, string> = {}): StorageLike {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe("loadStore migration", () => {
  it("returns fresh real data when storage is empty", () => {
    const storage = stubStorage();
    const data = loadStore(storage);
    expect(data.applications).toHaveLength(17);
    expect(data.profile.name).toBe("Unto Pulkkinen");
    expect(getLegacyBackup(storage)).toBeNull();
  });

  it("backs up legacy v1 data and replaces it with the real dataset", () => {
    const legacy = JSON.stringify({
      version: 1,
      profile: { name: "Alex Carter", email: "alex@example.com", role: "Designer", currency: "USD" },
      applications: [{ id: "old_1" }],
      interviews: [],
      followUps: [],
    });
    const storage = stubStorage({ [LEGACY_KEY]: legacy });
    const data = loadStore(storage);

    expect(data.applications).toHaveLength(17);
    expect(data.profile.name).toBe("Unto Pulkkinen");
    expect(storage.getItem(LEGACY_KEY)).toBeNull();
    expect(storage.getItem(LEGACY_BACKUP_KEY)).toBe(legacy);
    expect(getLegacyBackup(storage)).toBe(legacy);

    deleteLegacyBackup(storage);
    expect(getLegacyBackup(storage)).toBeNull();
  });

  it("backs up corrupt v2 payloads instead of crashing", () => {
    const storage = stubStorage({ [STORAGE_KEY]: "{not json" });
    const data = loadStore(storage);
    expect(data.applications).toHaveLength(17);
    expect(storage.getItem(CORRUPT_BACKUP_KEY)).toBe("{not json");
  });

  it("preserves valid v2 data untouched", () => {
    const saved = createInitialData();
    saved.profile.name = "Custom Name";
    const storage = stubStorage({ [STORAGE_KEY]: JSON.stringify(saved) });
    const data = loadStore(storage);
    expect(data.profile.name).toBe("Custom Name");
    expect(data.applications).toHaveLength(17);
    expect(getLegacyBackup(storage)).toBeNull();
  });
});
