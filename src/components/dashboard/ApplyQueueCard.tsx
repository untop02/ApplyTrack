import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { CalendarClock, ChevronRight, ClipboardList, Send } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { useToast } from "@/components/ui/Toast";
import { DEADLINE_BADGE, applyQueue } from "@/lib/deadlines";
import { cn, fmtDate } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

/** Applications saved but not sent yet, most urgent deadline first. */
export function ApplyQueueCard({ limit = 5 }: { limit?: number }) {
  const { data, recordSubmission, updateApplication } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queue = useMemo(() => applyQueue(data.applications), [data.applications]);

  if (queue.length === 0) return null;

  const markSent = (id: string) => {
    const before = data.applications.find((a) => a.id === id);
    if (!before) return;
    recordSubmission(id, format(new Date(), "yyyy-MM-dd"));
    toast({
      title: "Marked as sent today",
      description: `${before.company} — ${before.position}`,
      action: { label: "Undo", onClick: () => updateApplication(id, before) },
    });
  };

  const shown = queue.slice(0, limit);
  return (
    <Card>
      <CardHeader
        title="Ready to apply"
        description={`${queue.length} saved ${queue.length === 1 ? "posting" : "postings"} not sent yet — closest deadline first`}
        action={
          <button
            onClick={() => navigate("/applications?stage=not_submitted")}
            className="inline-flex items-center gap-1 text-[13px] font-medium text-cobalt-600 transition hover:text-cobalt-700"
          >
            All <ChevronRight className="size-3.5" />
          </button>
        }
      />
      <CardContent className="pt-3">
        <ul className="divide-y divide-gray-100">
          {shown.map(({ app, deadline }) => (
            <li key={app.id} className="flex items-center gap-3 py-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-gray-100 text-gray-500">
                {deadline ? <CalendarClock className="size-4" /> : <ClipboardList className="size-4" />}
              </span>
              <button onClick={() => navigate(`/applications/${app.id}`)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-[13px] font-medium text-gray-800 hover:text-cobalt-700">
                  {app.company} <span className="font-normal text-gray-400">— {app.position}</span>
                </span>
                <span className="block text-xs text-gray-400">
                  {deadline ? `Apply by ${fmtDate(deadline.date)}` : "No deadline"}
                  {app.priority === "high" && " · High priority"}
                </span>
              </button>
              {deadline && (
                <span className={cn("hidden shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold sm:inline", DEADLINE_BADGE[deadline.tone])}>
                  {deadline.label}
                </span>
              )}
              <Button size="sm" variant="secondary" onClick={() => markSent(app.id)} aria-label={`Mark ${app.company} as sent today`}>
                <Send className="size-3.5" />
                Sent
              </Button>
            </li>
          ))}
        </ul>
        {queue.length > limit && (
          <p className="mt-2 text-xs text-gray-400">+{queue.length - limit} more not sent yet</p>
        )}
      </CardContent>
    </Card>
  );
}
