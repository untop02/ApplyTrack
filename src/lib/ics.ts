import { INTERVIEW_MODES } from "@/lib/constants";
import { meetingLink } from "@/lib/interviewPrep";
import type { Application, Interview } from "@/types";

/**
 * iCalendar (RFC 5545) export for interviews, so they can be added to
 * Google Calendar, Outlook or Apple Calendar with one click. Times are
 * written in UTC, which every calendar converts to local time.
 */

/** 20261204T093000Z */
export function icsDate(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Escapes TEXT values (backslash, semicolon, comma, newlines). */
export function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds content lines longer than 75 octets, as the spec requires. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const len = new TextEncoder().encode(ch).length;
    if (size + len > (parts.length === 0 ? 75 : 74)) {
      parts.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += len;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

export function interviewToIcs(interview: Interview, app: Application | undefined, now = new Date()): string {
  const end = new Date(new Date(interview.at).getTime() + interview.durationMin * 60_000).toISOString();
  const mode = INTERVIEW_MODES.find((m) => m.value === interview.mode)?.label ?? interview.mode;
  const title = app ? `${interview.stage} — ${app.company}` : interview.stage;
  const description = [
    app ? `${app.company} — ${app.position}` : null,
    `Format: ${mode}`,
    meetingLink(interview) ? `Join: ${meetingLink(interview)}` : null,
    interview.interviewers.length ? `Interviewers: ${interview.interviewers.join(", ")}` : null,
    interview.notes ? `\n${interview.notes}` : null,
  ]
    .filter(Boolean)
    .join("\n");

  // The interview's own location (link, address) wins over the employer's city.
  const location = interview.location?.trim() || (interview.mode === "onsite" ? app?.location : undefined);

  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ApplyTrack//Interviews//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${interview.id}@applytrack.local`,
    `DTSTAMP:${icsDate(now.toISOString())}`,
    `DTSTART:${icsDate(interview.at)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${icsText(title)}`,
    `DESCRIPTION:${icsText(description)}`,
    ...(location ? [`LOCATION:${icsText(location)}`] : []),
    ...(meetingLink(interview) ? [`URL:${meetingLink(interview)}`] : []),
    // A reminder one hour before.
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(title)}`,
    "TRIGGER:-PT1H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(fold).join("\r\n") + "\r\n";
}

export function downloadInterviewIcs(interview: Interview, app: Application | undefined) {
  const blob = new Blob([interviewToIcs(interview, app)], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  const slug = (app?.company ?? "interview").toLowerCase().replace(/[^a-z0-9äöå]+/gi, "-").replace(/^-|-$/g, "");
  a.download = `interview-${slug}-${interview.at.slice(0, 10)}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
