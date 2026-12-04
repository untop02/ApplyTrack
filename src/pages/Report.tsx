import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { addMonths, addWeeks, format, getISOWeek, isValid, parseISO, startOfMonth } from "date-fns";
import { fi } from "date-fns/locale";
import { ChevronLeft, ChevronRight, ClipboardCopy, FileDown, FileText, Info, Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useToast } from "@/components/ui/Toast";
import { usePageTitle } from "@/hooks/useHooks";
import { downloadApplicationsCsv } from "@/lib/csvExport";
import { jobSearchReport, monthRange, reportText, weekRange } from "@/lib/report";
import { fmtDate } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

type Mode = "month" | "week";

/** Reads ?month=YYYY-MM or ?week=YYYY-MM-DD; falls back to the current period. */
function periodFromParams(params: URLSearchParams, now = new Date()): { mode: Mode; anchor: Date } {
  const week = params.get("week");
  if (week) {
    const d = parseISO(week);
    if (isValid(d)) return { mode: "week", anchor: d };
  }
  const month = params.get("month");
  if (month) {
    const d = parseISO(`${month}-01`);
    if (isValid(d)) return { mode: "month", anchor: d };
  }
  return { mode: params.get("mode") === "week" ? "week" : "month", anchor: now };
}

/**
 * Every application sent in a month or week — the list an employment office
 * (or anyone you report your job search to) asks for. Copy it as text,
 * export it as a spreadsheet or print it.
 */
export default function Report() {
  usePageTitle("Job-search report");
  const { data } = useStore();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const { mode, anchor } = periodFromParams(params);

  const range = mode === "month" ? monthRange(anchor) : weekRange(anchor);
  const report = useMemo(() => jobSearchReport(data.applications, range.from, range.to), [data.applications, range.from, range.to]);
  const title =
    mode === "month"
      ? format(anchor, "LLLL yyyy", { locale: fi })
      : `Week ${getISOWeek(parseISO(range.from))} · ${fmtDate(range.from)}–${fmtDate(range.to)}`;

  const go = (nextMode: Mode, nextAnchor: Date) => {
    setParams(
      nextMode === "month" ? { month: format(startOfMonth(nextAnchor), "yyyy-MM") } : { week: weekRange(nextAnchor).from },
      { replace: true },
    );
  };
  const step = (dir: 1 | -1) => go(mode, mode === "month" ? addMonths(anchor, dir) : addWeeks(anchor, dir));

  const copy = async () => {
    const text = reportText(report, data.profile.name);
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: "Report copied", description: `${report.rows.length} applications as plain text` });
    } catch {
      toast({ title: "Couldn't copy", description: "Your browser blocked clipboard access.", variant: "error" });
    }
  };
  const exportCsv = () => {
    // Same order as the report: oldest submission first.
    const byId = new Map(data.applications.map((a) => [a.id, a]));
    const apps = report.rows.flatMap((r) => byId.get(r.id) ?? []);
    downloadApplicationsCsv(apps, `applytrack-report-${range.from}_${range.to}.csv`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Job-search report</h1>
          <p className="mt-1 text-[13px] text-gray-500 print:hidden">
            Every application you sent in a period — copy, export or print it for your job-search reporting
          </p>
          <p className="mt-1 hidden text-[13px] text-gray-600 print:block">{data.profile.name}</p>
        </div>
        <div className="print:hidden">
          <SegmentedControl
            layoutId="report-mode"
            value={mode}
            onChange={(v) => {
              // Stay on today's week/month when it lies inside the period being viewed.
              const today = format(new Date(), "yyyy-MM-dd");
              go(v as Mode, today >= range.from && today <= range.to ? new Date() : anchor);
            }}
            options={[
              { value: "month", label: "Month" },
              { value: "week", label: "Week" },
            ]}
          />
        </div>
      </div>

      <Card className="print:border-0 print:shadow-none">
        <div className="flex flex-col gap-3 border-b border-gray-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => step(-1)}
              aria-label={`Previous ${mode}`}
              className="grid size-8 place-items-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 print:hidden"
            >
              <ChevronLeft className="size-4" />
            </button>
            <div className="min-w-[180px] text-center sm:text-left">
              <p className="text-[15px] font-semibold capitalize tracking-tight text-gray-900">{title}</p>
              <p className="text-xs text-gray-500">
                {report.rows.length} {report.rows.length === 1 ? "application" : "applications"} sent
              </p>
            </div>
            <button
              onClick={() => step(1)}
              aria-label={`Next ${mode}`}
              className="grid size-8 place-items-center rounded-lg text-gray-500 transition hover:bg-gray-100 hover:text-gray-800 print:hidden"
            >
              <ChevronRight className="size-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="secondary" size="sm" onClick={copy} disabled={report.rows.length === 0}>
              <ClipboardCopy className="size-3.5" />
              Copy text
            </Button>
            <Button variant="secondary" size="sm" onClick={exportCsv} disabled={report.rows.length === 0}>
              <FileDown className="size-3.5" />
              CSV
            </Button>
            <Button variant="secondary" size="sm" onClick={() => window.print()} disabled={report.rows.length === 0}>
              <Printer className="size-3.5" />
              Print
            </Button>
          </div>
        </div>

        {report.rows.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="Nothing sent in this period"
            description="Applications appear here by the submission date you recorded. Try another period, or add missing dates."
          />
        ) : (
          <>
          {/* Phones: one card per application. */}
          <ol className="divide-y divide-gray-100 sm:hidden print:hidden">
            {report.rows.map((r, i) => (
              <li key={r.id}>
                <button onClick={() => navigate(`/applications/${r.id}`)} className="flex w-full gap-3 px-5 py-3 text-left">
                  <span className="w-5 shrink-0 pt-0.5 text-xs tabular-nums text-gray-400">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-medium text-gray-900">{r.company}</span>
                    <span className="block text-xs text-gray-600">{r.position}</span>
                    <span className="mt-0.5 block text-xs text-gray-400">
                      {fmtDate(r.date)} · {[r.location, r.source, r.state].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="hidden overflow-x-auto sm:block print:block">
            <table className="w-full min-w-[640px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-gray-100 text-[11.5px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="w-10 px-5 py-2.5 font-semibold">#</th>
                  <th className="px-3 py-2.5 font-semibold">Sent</th>
                  <th className="px-3 py-2.5 font-semibold">Employer</th>
                  <th className="px-3 py-2.5 font-semibold">Position</th>
                  <th className="px-3 py-2.5 font-semibold">Location</th>
                  <th className="px-3 py-2.5 font-semibold">Found via</th>
                  <th className="px-3 py-2.5 pr-5 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {report.rows.map((r, i) => (
                  <tr
                    key={r.id}
                    onClick={() => navigate(`/applications/${r.id}`)}
                    className="cursor-pointer transition-colors hover:bg-gray-50/70 print:break-inside-avoid"
                  >
                    <td className="px-5 py-3 tabular-nums text-gray-400">{i + 1}</td>
                    <td className="whitespace-nowrap px-3 py-3 tabular-nums text-gray-700">{fmtDate(r.date)}</td>
                    <td className="px-3 py-3 font-medium text-gray-900">{r.company}</td>
                    <td className="px-3 py-3 text-gray-700">
                      {r.position}
                      {r.jobUrl && <span className="mt-0.5 hidden break-all text-[11px] text-gray-500 print:block">{r.jobUrl}</span>}
                    </td>
                    <td className="px-3 py-3 text-gray-500">{r.location ?? "—"}</td>
                    <td className="px-3 py-3 text-gray-500">{r.source ?? "—"}</td>
                    <td className="px-3 py-3 pr-5 text-gray-500">{r.state}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </Card>

      {report.undated > 0 && (
        <Card className="flex items-start gap-3 border-amber-200/80 bg-amber-50/60 p-4 print:hidden">
          <Info className="mt-0.5 size-4.5 shrink-0 text-amber-600" />
          <div className="flex-1">
            <p className="text-[13.5px] font-semibold text-amber-800">
              {report.undated} sent {report.undated === 1 ? "application has" : "applications have"} no submission date
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-amber-700/90">
              They can't be placed in any period until you record when you sent them.
            </p>
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate("/applications?stage=undated")}>
            Add dates
          </Button>
        </Card>
      )}
    </div>
  );
}
