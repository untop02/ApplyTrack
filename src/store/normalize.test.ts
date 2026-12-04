import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { normalizeStore } from "@/store/normalize";
import {
  PRE_IMPORT_BACKUP_KEY,
  deletePreImportBackup,
  getPreImportBackup,
  parseWorkspace,
  writePreImportBackup,
  type StorageLike,
} from "@/store/storage";
import type { StoreData } from "@/types";

function stubStorage(): StorageLike & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe("normalizeStore", () => {
  it("leaves a well-formed workspace unchanged", () => {
    const data = createInitialData();
    const { data: out, dropped } = normalizeStore(JSON.parse(JSON.stringify(data)) as StoreData);
    expect(out).toEqual(data);
    expect(dropped).toBe(0);
  });

  it("fills missing fields on partial records without losing present ones", () => {
    const raw = {
      version: 2,
      profile: { name: "Unto" },
      applications: [{ id: "a1", company: "Acme", customField: 42, imported: { salary: "4000 €/kk" } }],
      interviews: [{ id: "i1", applicationId: "a1" }],
      followUps: [{ id: "f1", applicationId: "a1", dueAt: "2026-12-01T00:00:00.000Z" }],
    } as unknown as StoreData;
    const { data } = normalizeStore(raw, new Date("2026-12-04T12:00:00.000Z"));
    const app = data.applications[0]!;
    expect(app.company).toBe("Acme");
    expect(app.position).toBe("Unknown position");
    expect(app.notes).toEqual([]);
    expect(app.contacts).toEqual([]);
    expect(app.events).toEqual([]);
    expect(app.stage).toBe("awaiting_response");
    expect(app.outcome).toBeNull();
    expect(app.imported?.salary).toBe("4000 €/kk");
    expect((app as unknown as { customField: number }).customField).toBe(42);
    expect(data.interviews[0]!.interviewers).toEqual([]);
    expect(data.interviews[0]!.outcome).toBe("pending");
    expect(data.followUps[0]!.done).toBe(false);
    expect(data.settings).toEqual({ reduceMotion: "system", defaultView: "table" });
    expect(data.profile.currency).toBe("EUR");
  });

  it("drops entries that cannot be identified and counts them", () => {
    const raw = {
      version: 2,
      profile: {},
      applications: [null, "x", { company: "No id" }, { id: "a1", company: "Ok", position: "Dev" }],
      interviews: [{}],
      followUps: [],
    } as unknown as StoreData;
    const { data, dropped } = normalizeStore(raw);
    expect(data.applications.map((a) => a.id)).toEqual(["a1"]);
    expect(dropped).toBe(4);
  });
});

describe("parseWorkspace", () => {
  it("rejects invalid JSON and non-workspace files with a reason", () => {
    expect(parseWorkspace("{nope")).toEqual({ ok: false, error: "The file is not valid JSON." });
    const notOurs = parseWorkspace(JSON.stringify({ company: "Acme" }));
    expect(notOurs.ok).toBe(false);
  });

  it("accepts an export", () => {
    const result = parseWorkspace(JSON.stringify(createInitialData()));
    expect(result.ok && result.data.applications).toHaveLength(17);
  });
});

describe("pre-import backup", () => {
  it("writes, reads back and deletes the backup", () => {
    const storage = stubStorage();
    const data = createInitialData();
    expect(writePreImportBackup(storage, data)).toBe(true);
    const backup = getPreImportBackup(storage);
    expect(backup?.data.applications).toHaveLength(17);
    expect(typeof backup?.savedAt).toBe("string");
    deletePreImportBackup(storage);
    expect(getPreImportBackup(storage)).toBeNull();
  });

  it("reports failure when storage is full", () => {
    const storage = stubStorage();
    storage.setItem = () => {
      throw new Error("QuotaExceededError");
    };
    expect(writePreImportBackup(storage, createInitialData())).toBe(false);
  });

  it("ignores a malformed backup", () => {
    const storage = stubStorage();
    storage.setItem(PRE_IMPORT_BACKUP_KEY, "{broken");
    expect(getPreImportBackup(storage)).toBeNull();
  });
});

describe("optional application fields", () => {
  it("keeps well-formed deadlines and documents and drops malformed ones", async () => {
    const { normalizeStore } = await import("@/store/normalize");
    const { createInitialData } = await import("@/data/initial");
    const data = createInitialData();
    const [a, b, c] = data.applications;
    Object.assign(a!, { deadline: "2026-12-20", documents: { resume: "CV A", coverLetter: "Hello" } });
    Object.assign(b!, { deadline: null, documents: { resume: 42 } });
    Object.assign(c!, { deadline: 20261220, documents: "letter" });
    const out = normalizeStore(data).data.applications;
    expect(out[0]).toMatchObject({ deadline: "2026-12-20", documents: { resume: "CV A", coverLetter: "Hello" } });
    expect(out[1]!.deadline).toBeNull();
    expect(out[1]!.documents).toBeUndefined();
    expect(out[2]!.deadline).toBeUndefined();
    expect(out[2]!.documents).toBeUndefined();
  });
});

