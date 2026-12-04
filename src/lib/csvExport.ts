import { STATE_META, WORK_MODE_LABEL, currentState } from "@/lib/constants";
import { fmtDate, formatSalary } from "@/lib/utils";
import { deadlineOf } from "@/lib/deadlines";
import type { Application } from "@/types";

/**
 * Spreadsheet export of applications — e.g. for a job-search report.
 *
 * Semicolon-separated with a UTF-8 byte-order mark: that is what Excel in
 * the Finnish locale (comma as decimal separator) opens directly into
 * columns with ä/ö intact, and Google Sheets / Numbers detect it too.
 */

export const CSV_DELIMITER = ";";

const COLUMNS: Array<{ header: string; value: (a: Application) => string }> = [
  { header: "Company", value: (a) => a.company },
  { header: "Position", value: (a) => a.position },
  { header: "Status", value: (a) => STATE_META[currentState(a)].label },
  { header: "Submitted", value: (a) => (a.submittedAt ? fmtDate(a.submittedAt) : "") },
  { header: "Response received", value: (a) => (a.status === "submitted" ? (a.responseReceived ? "Yes" : "No") : "") },
  { header: "Location", value: (a) => a.location ?? "" },
  { header: "Work mode", value: (a) => (a.workMode ? WORK_MODE_LABEL[a.workMode] : "") },
  { header: "Source", value: (a) => a.source ?? "" },
  { header: "Salary", value: (a) => formatSalary(a.salaryMin, a.salaryMax, a.currency) ?? a.imported?.salary ?? "" },
  { header: "Job posting", value: (a) => a.jobUrl ?? "" },
  { header: "Last updated", value: (a) => fmtDate(a.updatedAt) },
  { header: "Apply by", value: (a) => (deadlineOf(a) ? fmtDate(deadlineOf(a)!) : "") },
  { header: "CV version", value: (a) => a.documents?.resume ?? "" },
];

/** Quotes a field when it contains the delimiter, quotes or line breaks. */
export function csvField(value: string): string {
  // Neutralise spreadsheet formula injection from free-text fields.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /["\n\r;]/.test(safe) || safe !== safe.trim() ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function applicationsToCsv(apps: Application[]): string {
  const rows = [COLUMNS.map((c) => c.header), ...apps.map((a) => COLUMNS.map((c) => c.value(a)))];
  return rows.map((r) => r.map(csvField).join(CSV_DELIMITER)).join("\r\n");
}

/** Triggers a browser download of the CSV (BOM-prefixed for Excel). */
export function downloadApplicationsCsv(apps: Application[], filename: string) {
  const blob = new Blob(["﻿", applicationsToCsv(apps)], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
