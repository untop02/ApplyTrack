import { describe, expect, it } from "vitest";
import type { Application, StoreData } from "@/types";
import { createInitialData } from "@/data/initial";
import {
  PRE_STATUS_FIX_BACKUP_KEY,
  isDisplayedAsTracked,
  migrateTrackedToAwaitingResponse,
  migrateWithBackup,
  needsStatusMigration,
} from "@/store/migrations";
import { STATE_META, currentState } from "@/lib/constants";

/** The three records the live database (25 applications) marks as Tracked. */
const TRACKED_IMPORTS = [
  {
    id: "app_mwyskp34ryssmo",
    company: "Wicflow Oy",
    position: "Founder's Associate (AI & Client Operations)",
    jobUrl: "https://www.academicwork.fi/avoimet-tyopaikat/j/founders-associate",
  },
  {
    id: "app_mwysk62vwmgrsy",
    company: "STRGY",
    position: "AI-Native Software Developer Trainee",
    jobUrl: "https://www.strgy.com/careers/ai-native-software-trainee/apply",
  },
  {
    id: "app_mwyrwyjpyqgab5",
    company: "Vuono Group",
    position: "Associate Software Engineer (entry-level)",
    jobUrl: undefined,
  },
];

let sequence = 0;

function makeImportedApp(partial: Partial<Application> = {}): Application {
  sequence += 1;
  const id = partial.id ?? `app_import${sequence}`;
  return {
    id,
    company: partial.company ?? "Imported Oy",
    position: partial.position ?? "Developer",
    currency: "EUR",
    status: "tracked",
    submissionConfirmed: false,
    submittedAt: null,
    stage: "awaiting_response",
    responseReceived: false,
    outcome: null,
    priority: "medium",
    jobUrl: partial.jobUrl,
    imported: {
      description: `Description of ${id}`,
      requirements: ["React", "TypeScript"],
      qualifications: ["B.Sc."],
      salary: "3800\u20134600 EUR/month",
      publishedAt: "2026-11-10",
      applicationDeadline: "2026-12-15",
    },
    notes: [{ id: `note_${id}`, body: "Imported note", createdAt: "2026-11-20T10:00:00.000Z" }],
    contacts: [],
    events: [{ id: `ev_${id}`, kind: "note", at: "2026-11-20T10:00:00.000Z", detail: "imported" }],
    createdAt: "2026-11-20T10:00:00.000Z",
    updatedAt: "2026-11-25T10:00:00.000Z",
    ...partial,
  };
}

/** Mirrors the live database: 17 seed applications + 8 imported, 3 tracked. */
function makeLiveLikeStore(): StoreData {
  const store = createInitialData();
  const extra = [
    ...TRACKED_IMPORTS.map((t) => makeImportedApp(t)),
    makeImportedApp({ id: "app_import_4", status: "submitted", submissionConfirmed: true }),
    makeImportedApp({ id: "app_import_5", status: "submitted", submissionConfirmed: true, stage: "screening" }),
    makeImportedApp({ id: "app_import_6", status: "submitted", submissionConfirmed: true, outcome: "rejected" }),
    makeImportedApp({ id: "app_import_7", status: "submitted", submissionConfirmed: true, stage: "interview" }),
    makeImportedApp({ id: "app_import_8", status: "submitted", submissionConfirmed: true, outcome: "offer" }),
  ];
  store.applications = [...extra, ...store.applications];
  return store;
}

function stubStorage(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  let failWrites = false;
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      if (failWrites) throw new Error("quota exceeded");
      map.set(k, v);
    },
    failWrites: () => {
      failWrites = true;
    },
    dump: () => Object.fromEntries(map.entries()),
  };
}

describe("migrateTrackedToAwaitingResponse", () => {
  it("migrates exactly the three Tracked applications", () => {
    const store = makeLiveLikeStore();
    const migrated = migrateTrackedToAwaitingResponse(store);

    expect(migrated.applications).toHaveLength(25);
    for (const tracked of TRACKED_IMPORTS) {
      const app = migrated.applications.find((a) => a.id === tracked.id)!;
      expect(app.status).toBe("submitted");
      expect(app.submissionConfirmed).toBe(true);
      expect(app.stage).toBe("awaiting_response");
      expect(app.outcome).toBeNull();
      expect(STATE_META[currentState(app)].label).toBe("Awaiting response");
      expect(isDisplayedAsTracked(app)).toBe(false);
    }
    expect(migrated.applications.filter((a) => a.status === "tracked")).toHaveLength(0);
  });

  it("keeps all 25 application ids unchanged and never adds or removes records", () => {
    const store = makeLiveLikeStore();
    const migrated = migrateTrackedToAwaitingResponse(store);

    expect(migrated.applications).toHaveLength(store.applications.length);
    expect(migrated.applications.map((a) => a.id)).toEqual(store.applications.map((a) => a.id));
  });

  it("preserves imported details, urls and metadata", () => {
    const store = makeLiveLikeStore();
    const migrated = migrateTrackedToAwaitingResponse(store);

    for (const tracked of TRACKED_IMPORTS) {
      const before = store.applications.find((a) => a.id === tracked.id)!;
      const after = migrated.applications.find((a) => a.id === tracked.id)!;
      expect(after.imported).toEqual(before.imported);
      expect(after.imported?.description).toContain(tracked.id);
      expect(after.imported?.requirements).toEqual(["React", "TypeScript"]);
      expect(after.jobUrl).toBe(tracked.jobUrl);
      expect(after.company).toBe(tracked.company);
      expect(after.position).toBe(tracked.position);
      expect(after.createdAt).toBe(before.createdAt);
      expect(after.priority).toBe(before.priority);
    }
  });

  it("preserves notes, contacts and event history", () => {
    const store = makeLiveLikeStore();
    const migrated = migrateTrackedToAwaitingResponse(store);

    for (const tracked of TRACKED_IMPORTS) {
      const before = store.applications.find((a) => a.id === tracked.id)!;
      const after = migrated.applications.find((a) => a.id === tracked.id)!;
      expect(after.notes).toEqual(before.notes);
      expect(after.contacts).toEqual(before.contacts);
      expect(after.events).toEqual(before.events);
    }
  });

  it("leaves applications with other statuses untouched", () => {
    const store = makeLiveLikeStore();
    const migrated = migrateTrackedToAwaitingResponse(store);

    for (const id of ["app_import_4", "app_import_5", "app_import_6", "app_import_7", "app_import_8"]) {
      expect(migrated.applications.find((a) => a.id === id)).toEqual(
        store.applications.find((a) => a.id === id),
      );
    }
    // The 17 seed applications are already correct and must be untouched.
    for (const seedApp of createInitialData().applications) {
      expect(migrated.applications.find((a) => a.id === seedApp.id)).toEqual(seedApp);
    }
  });

  it("is idempotent \u2014 a second run changes nothing", () => {
    const store = makeLiveLikeStore();
    const once = migrateTrackedToAwaitingResponse(store);
    const twice = migrateTrackedToAwaitingResponse(once);

    expect(twice).toBe(once);
    expect(needsStatusMigration(twice)).toBe(false);
  });

  it("returns the input untouched when there is nothing to migrate", () => {
    const store = createInitialData();
    expect(migrateTrackedToAwaitingResponse(store)).toBe(store);
  });
});

describe("migrateWithBackup", () => {
  it("writes a complete, verified backup before changing anything", () => {
    const store = makeLiveLikeStore();
    const storage = stubStorage();

    const migrated = migrateWithBackup(storage, store);

    const backup = storage.dump()[PRE_STATUS_FIX_BACKUP_KEY];
    expect(backup).toBeDefined();
    const parsed = JSON.parse(backup!) as StoreData;
    expect(parsed.applications).toHaveLength(25);
    expect(parsed.applications.filter((a) => a.status === "tracked")).toHaveLength(3);
    // The backup is the untouched pre-migration payload.
    expect(parsed).toEqual(store);
    // The live data was migrated.
    expect(migrated.applications.filter((a) => a.status === "tracked")).toHaveLength(0);
  });

  it("does not overwrite the first backup on repeated runs", () => {
    const store = makeLiveLikeStore();
    const storage = stubStorage();

    const first = migrateWithBackup(storage, store);
    const firstBackup = storage.dump()[PRE_STATUS_FIX_BACKUP_KEY];
    // Simulate new tracked records appearing after the first migration.
    const withNewTracked = {
      ...first,
      applications: [makeImportedApp({ id: "app_late" }), ...first.applications],
    };
    migrateWithBackup(storage, withNewTracked);

    expect(storage.dump()[PRE_STATUS_FIX_BACKUP_KEY]).toBe(firstBackup);
  });

  it("aborts the migration when the backup cannot be written", () => {
    const store = makeLiveLikeStore();
    const storage = stubStorage();
    storage.failWrites();

    const result = migrateWithBackup(storage, store);

    // Fail-safe: without a secured backup the live data is untouched.
    expect(result).toBe(store);
    expect(result.applications.filter((a) => a.status === "tracked")).toHaveLength(3);
  });

  it("writes nothing at all when there is nothing to migrate", () => {
    const storage = stubStorage();
    migrateWithBackup(storage, createInitialData());
    expect(Object.keys(storage.dump())).toHaveLength(0);
  });
});
