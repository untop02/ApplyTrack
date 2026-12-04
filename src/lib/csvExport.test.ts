import { describe, expect, it } from "vitest";
import { createInitialData } from "@/data/initial";
import { applicationsToCsv, csvField } from "@/lib/csvExport";

describe("csvField", () => {
  it("leaves plain values alone", () => {
    expect(csvField("Supercell")).toBe("Supercell");
    expect(csvField("Helsingin Satama, Helsinki")).toBe("Helsingin Satama, Helsinki");
  });

  it("quotes delimiters, quotes and line breaks", () => {
    expect(csvField("a;b")).toBe('"a;b"');
    expect(csvField('say "hi"')).toBe('"say ""hi"""');
    expect(csvField("line\nbreak")).toBe('"line\nbreak"');
  });

  it("neutralises formula injection", () => {
    expect(csvField("=HYPERLINK(1)")).toBe("'=HYPERLINK(1)");
    expect(csvField("@cmd")).toBe("'@cmd");
  });
});

describe("applicationsToCsv", () => {
  it("writes a header and one row per application", () => {
    const data = createInitialData();
    const app = data.applications[0]!;
    app.submittedAt = "2026-11-03T12:00:00.000Z";
    app.location = "Helsinki";
    app.workMode = "hybrid";
    const lines = applicationsToCsv([app, data.applications[1]!]).split("\r\n");
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(
      "Company;Position;Status;Submitted;Response received;Location;Work mode;Source;Salary;Job posting;Last updated;Apply by;CV version",
    );
    const cells = lines[1]!.split(";");
    expect(cells.slice(0, 7)).toEqual(["HSL", "Digital Growth Developer", "Awaiting response", "3.11.2026", "No", "Helsinki", "Hybrid"]);
  });

  it("includes the deadline of unsent applications and the CV version", () => {
    const app = {
      ...createInitialData().applications[0]!,
      status: "tracked" as const,
      deadline: "2026-12-15",
      documents: { resume: "CV B" },
    };
    const cells = applicationsToCsv([app]).split("\r\n")[1]!.split(";");
    expect(cells.slice(-2)).toEqual(["15.12.2026", "CV B"]);
  });

  it("falls back to the imported salary text", () => {
    const app = createInitialData().applications[0]!;
    app.imported = { salary: "3 500 €/kk" };
    expect(applicationsToCsv([app]).split("\r\n")[1]!.split(";")[8]).toBe("3 500 €/kk");
  });
});
