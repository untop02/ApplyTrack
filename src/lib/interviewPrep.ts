import { safeHref, uid } from "@/lib/utils";
import type { Interview, InterviewMode, PrepItem } from "@/types";

/** A sensible starting checklist; every item can be ticked, removed or added to. */
export function defaultPrep(mode: InterviewMode): PrepItem[] {
  const labels = [
    "Research the company and team",
    "Re-read the job posting",
    "Prepare examples of your work (situation → action → result)",
    "Write down questions to ask them",
    mode === "video"
      ? "Test the meeting link, camera and microphone"
      : mode === "onsite"
        ? "Plan the route and arrive 10 minutes early"
        : "Find a quiet place and charge your phone",
  ];
  return labels.map((label) => ({ id: uid("prep"), label, done: false }));
}

export function prepProgress(interview: Pick<Interview, "prep">): { done: number; total: number } {
  const items = interview.prep ?? [];
  return { done: items.filter((p) => p.done).length, total: items.length };
}

/** A clickable meeting link when the location is a web address, else undefined. */
export function meetingLink(interview: Pick<Interview, "location">): string | undefined {
  const loc = interview.location?.trim();
  if (!loc || !/^(https?:\/\/|www\.)/i.test(loc)) return undefined;
  return safeHref(loc.startsWith("www.") ? `https://${loc}` : loc);
}

export const LOCATION_FIELD: Record<InterviewMode, { label: string; placeholder: string }> = {
  video: { label: "Meeting link", placeholder: "https://teams.microsoft.com/… or a Meet / Zoom link" },
  onsite: { label: "Address", placeholder: "e.g. Ratapihantie 6, Helsinki — 3rd floor reception" },
  phone: { label: "Phone details", placeholder: "e.g. They call +358 40 … or dial-in number" },
};
