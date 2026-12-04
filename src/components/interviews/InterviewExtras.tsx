import { useState } from "react";
import { ChevronDown, ListChecks, MapPin, Phone, Video } from "lucide-react";
import { PrepChecklist } from "@/components/interviews/PrepChecklist";
import { meetingLink, prepProgress } from "@/lib/interviewPrep";
import { cn } from "@/lib/utils";
import type { Interview } from "@/types";

/**
 * Where the interview happens (a Join button for meeting links) and the
 * preparation checklist, which expands in place. Prep is only offered while
 * the interview is still ahead.
 */
export function InterviewExtras({ interview, upcoming }: { interview: Interview; upcoming: boolean }) {
  const [open, setOpen] = useState(false);
  const link = meetingLink(interview);
  const prep = prepProgress(interview);
  const showPrep = upcoming || prep.total > 0;
  if (!link && !interview.location && !showPrep) return null;

  return (
    <div className="mt-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {link && upcoming ? (
          <a
            href={link}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-cobalt-600 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-cobalt-700"
          >
            <Video className="size-3.5" />
            Join meeting
          </a>
        ) : link ? (
          <a href={link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs text-cobalt-600 hover:underline">
            <Video className="size-3" />
            Meeting link
          </a>
        ) : (
          interview.location && (
            <span className="inline-flex items-center gap-1 rounded-lg bg-gray-100 px-2 py-1 text-xs text-gray-600">
              {interview.mode === "phone" ? <Phone className="size-3" /> : <MapPin className="size-3" />}
              {interview.location}
            </span>
          )
        )}
        {showPrep && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition",
              prep.total > 0 && prep.done === prep.total
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50",
            )}
          >
            <ListChecks className="size-3.5" />
            {prep.total > 0 ? `Prep ${prep.done}/${prep.total}` : "Prepare"}
            <ChevronDown className={cn("size-3.5 transition-transform", open && "rotate-180")} />
          </button>
        )}
      </div>
      {open && (
        <div className="mt-3 rounded-xl border border-gray-100 bg-gray-50/50 p-2.5">
          <PrepChecklist interview={interview} />
        </div>
      )}
    </div>
  );
}
