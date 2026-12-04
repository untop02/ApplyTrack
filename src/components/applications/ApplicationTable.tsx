import { useMemo } from "react";
import { useSessionState } from "@/hooks/useHooks";
import { useNavigate } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowUpDown, ChevronDown, ChevronUp } from "lucide-react";
import { Avatar } from "@/components/ui/Avatar";
import { AppStateBadge, Badge } from "@/components/ui/Badge";
import { AppActionMenu } from "@/components/applications/AppActionMenu";
import { STATE_META, currentState } from "@/lib/constants";
import { awaitingResponseSummary, RESPONSE_HEALTH } from "@/lib/responseTracking";
import { DEADLINE_BADGE, deadlineInfo } from "@/lib/deadlines";
import { cn, daysFromNow, fmtDate, formatSalary, relativeDays } from "@/lib/utils";
import type { Application } from "@/types";

type SortKey = "company" | "position" | "status" | "salary" | "submittedAt" | "nextFollowUp";

const COLUMNS: Array<{ key: SortKey | null; label: string; className?: string; align?: "right" }> = [
  { key: "company", label: "Company", className: "w-[21%] min-w-44" },
  { key: "position", label: "Position", className: "w-[22%] min-w-44" },
  { key: "status", label: "Status", className: "w-[13%]" },
  { key: "submittedAt", label: "Submitted", className: "w-[11%]" },
  { key: null, label: "Waiting", className: "w-[11%]" },
  { key: "salary", label: "Salary", className: "w-[11%]", align: "right" },
  { key: "nextFollowUp", label: "Follow-up", className: "w-[11%]" },
  { key: null, label: "", className: "w-12" },
];

const SORT_KEYS: SortKey[] = ["company", "position", "status", "salary", "submittedAt", "nextFollowUp"];
const isSort = (v: unknown): v is { key: SortKey; dir: "asc" | "desc" } =>
  typeof v === "object" &&
  v !== null &&
  SORT_KEYS.includes((v as { key: SortKey }).key) &&
  ((v as { dir: string }).dir === "asc" || (v as { dir: string }).dir === "desc");

export function ApplicationTable({
  apps,
  onEdit,
  onDelete,
  onRecordDate,
  selected,
  onSelectedChange,
}: {
  apps: Application[];
  onEdit: (app: Application) => void;
  onDelete: (app: Application) => void;
  onRecordDate: (app: Application) => void;
  /** Ids of rows ticked for bulk actions. */
  selected: Set<string>;
  onSelectedChange: (next: Set<string>) => void;
}) {
  const navigate = useNavigate();
  const [sort, setSort] = useSessionState<{ key: SortKey; dir: "asc" | "desc" }>(
    "applytrack.applications.sort",
    { key: "company", dir: "asc" },
    isSort,
  );

  const sorted = useMemo(() => {
    const val = (a: Application): string | number => {
      switch (sort.key) {
        case "company":
          return a.company.toLowerCase();
        case "position":
          return a.position.toLowerCase();
        case "status":
          return STATE_META[currentState(a)].order;
        case "salary":
          return a.salaryMax ?? a.salaryMin ?? -1;
        case "submittedAt":
          return a.submittedAt ?? "9999";
        case "nextFollowUp":
          return a.nextFollowUp ?? "9999";
      }
    };
    return apps.slice().sort((a, b) => {
      const va = val(a);
      const vb = val(b);
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb));
      return sort.dir === "asc" ? cmp : -cmp;
    });
  }, [apps, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "company" || key === "position" ? "asc" : "desc" }));

  return (
    <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-surface shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left">
          <thead>
            <tr className="border-b border-gray-200/80 bg-gray-50/60">
              <th scope="col" className="w-10 py-3 pl-5 pr-0">
                <Checkbox
                  label="Select all listed applications"
                  checked={apps.length > 0 && apps.every((a) => selected.has(a.id))}
                  indeterminate={apps.some((a) => selected.has(a.id)) && !apps.every((a) => selected.has(a.id))}
                  onChange={(checked) => onSelectedChange(checked ? new Set(apps.map((a) => a.id)) : new Set())}
                />
              </th>
              {COLUMNS.map((col, i) => (
                <th key={i} scope="col" className={cn("px-4 py-3 last:pr-5", col.className)}>
                  {col.key ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key!)}
                      className={cn(
                        "group inline-flex items-center gap-1.5 text-[11.5px] font-semibold uppercase tracking-wider transition-colors",
                        sort.key === col.key ? "text-gray-800" : "text-gray-400 hover:text-gray-600",
                        col.align === "right" && "w-full justify-end",
                      )}
                    >
                      {col.label}
                      {sort.key === col.key ? (
                        sort.dir === "asc" ? (
                          <ChevronUp className="size-3" />
                        ) : (
                          <ChevronDown className="size-3" />
                        )
                      ) : (
                        <ArrowUpDown className="size-3 opacity-0 transition-opacity group-hover:opacity-100" />
                      )}
                    </button>
                  ) : col.label ? (
                    <span className="text-[11.5px] font-semibold uppercase tracking-wider text-gray-400">{col.label}</span>
                  ) : (
                    <span className="sr-only">Actions</span>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {sorted.map((app) => {
              const salary = formatSalary(app.salaryMin, app.salaryMax, app.currency);
              const followUpDays = app.nextFollowUp ? daysFromNow(app.nextFollowUp) : null;
              return (
                <tr
                  key={app.id}
                  onClick={() => navigate(`/applications/${app.id}`)}
                  className={cn(
                    "group cursor-pointer border-b border-gray-100 transition-colors last:border-0",
                    selected.has(app.id) ? "bg-cobalt-50/50 hover:bg-cobalt-50/80" : "hover:bg-gray-50/80",
                  )}
                >
                  <td className="py-3.5 pl-5 pr-0" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      label={`Select ${app.company} — ${app.position}`}
                      checked={selected.has(app.id)}
                      onChange={(checked) => {
                        const next = new Set(selected);
                        if (checked) next.add(app.id);
                        else next.delete(app.id);
                        onSelectedChange(next);
                      }}
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Avatar name={app.company} size="md" />
                      <div className="min-w-0">
                        <p className="truncate text-[13.5px] font-semibold text-gray-900">{app.company}</p>
                        {app.location && <p className="truncate text-xs text-gray-400">{app.location}</p>}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="truncate text-[13.5px] font-medium text-gray-700">{app.position}</p>
                    {app.source && <p className="truncate text-xs text-gray-400">via {app.source}</p>}
                  </td>
                  <td className="px-4 py-3.5">
                    <motion.span
                      key={currentState(app)}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.2 }}
                    >
                      <AppStateBadge app={app} />
                    </motion.span>
                  </td>
                  <td className="px-4 py-3.5 text-[13px] text-gray-600">
                    {app.submittedAt ? (
                      fmtDate(app.submittedAt)
                    ) : app.status !== "submitted" ? (
                      <span className="text-xs text-gray-400">Not sent</span>
                    ) : (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRecordDate(app);
                        }}
                        className="rounded-md px-1.5 py-0.5 text-xs font-medium text-amber-600 transition-colors hover:bg-amber-50"
                      >
                        Add date
                      </button>
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    <WaitingCell app={app} />
                  </td>
                  <td className="px-4 py-3.5 text-right text-[13px] font-medium tabular-nums text-gray-700">
                    {salary ?? "—"}
                  </td>
                  <td className="px-4 py-3.5">
                    {followUpDays === null ? (
                      <span className="text-[13px] text-gray-300">—</span>
                    ) : (
                      <span
                        className={cn(
                          "inline-flex items-center rounded-md px-1.5 py-0.5 text-xs font-medium",
                          followUpDays < 0
                            ? "bg-red-50 text-red-600"
                            : followUpDays === 0
                              ? "bg-amber-50 text-amber-700"
                              : "bg-gray-100 text-gray-600",
                        )}
                      >
                        {relativeDays(app.nextFollowUp!)}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 pr-5" onClick={(e) => e.stopPropagation()}>
                    <AppActionMenu app={app} onEdit={onEdit} onDelete={onDelete} onRecordDate={onRecordDate} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Waiting time and health recommendation for applications awaiting a response. */
function WaitingCell({ app }: { app: Application }) {
  const summary = awaitingResponseSummary(app);
  if (!summary.awaiting) {
    const deadline = deadlineInfo(app);
    if (deadline) {
      return (
        <Badge className={cn(DEADLINE_BADGE[deadline.tone], "whitespace-nowrap px-1.5 py-0 text-[11px]")} title={`Apply by ${fmtDate(deadline.date)}`}>
          {deadline.label}
        </Badge>
      );
    }
    return <span className="text-[13px] text-gray-300">—</span>;
  }
  if (summary.days === null) {
    return (
      <span className="text-[13px] text-gray-300" title="Waiting time unknown — record the submission date">
        —
      </span>
    );
  }
  const meta = summary.health ? RESPONSE_HEALTH[summary.health] : null;
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <span
        title={meta ? `${summary.label} · ${meta.description}` : (summary.label ?? undefined)}
        className="text-[13px] font-medium tabular-nums text-gray-700"
      >
        {summary.days}d
      </span>
      {meta && (
        <Badge className={cn(meta.badge, "px-1.5 py-0 text-[11px]")}>{meta.short}</Badge>
      )}
    </span>
  );
}

function Checkbox({
  checked,
  indeterminate = false,
  onChange,
  label,
}: {
  checked: boolean;
  indeterminate?: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <input
      type="checkbox"
      aria-label={label}
      checked={checked}
      ref={(el) => {
        if (el) el.indeterminate = indeterminate;
      }}
      onChange={(e) => onChange(e.target.checked)}
      className="size-4 cursor-pointer rounded border-gray-300 accent-cobalt-600"
    />
  );
}
