import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { FileDown, FileJson, Kanban, ListFilter, Plus, Table, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { SearchInput } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Select } from "@/components/ui/Select";
import { ConfirmModal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { ApplicationForm } from "@/components/applications/ApplicationForm";
import { ImportJsonModal } from "@/components/applications/ImportJsonModal";
import { ApplicationTable } from "@/components/applications/ApplicationTable";
import { BulkActionBar } from "@/components/applications/BulkActionBar";
import { KanbanBoard } from "@/components/applications/KanbanBoard";
import { SubmissionDateForm } from "@/components/applications/SubmissionDateForm";
import { usePageTitle, useSessionState } from "@/hooks/useHooks";
import { downloadApplicationsCsv } from "@/lib/csvExport";
import { matchApplication, queryTokens } from "@/lib/search";
import { OUTCOME_META, STAGES, STAGE_META, STATE_META, currentState } from "@/lib/constants";
import type { Outcome } from "@/types";
import { useStore } from "@/store/StoreContext";
import type { Application, Stage } from "@/types";

/** Filter values: submission status, active stages and concluded outcomes. */
const STATE_FILTERS = [
  { value: "submitted", label: "Submitted", dot: STAGE_META.awaiting_response.dot },
  { value: "not_submitted", label: "Not submitted", dot: STATE_META.tracked.dot },
  { value: "undated", label: "Sent, no date yet", dot: STAGE_META.awaiting_response.dot },
  ...STAGES.map((s) => ({ value: s, label: STAGE_META[s].label, dot: STAGE_META[s].dot })),
  ...(["rejected", "withdrawn", "no_response"] as const).map((o) => ({
    value: o,
    label: OUTCOME_META[o].label,
    dot: OUTCOME_META[o].dot,
  })),
];

export default function Applications() {
  usePageTitle("Applications");
  const { data, setStage, setOutcome, deleteApplication, deleteApplications } = useStore();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useSessionState<"table" | "kanban">(
    "applytrack.applications.view",
    data.settings.defaultView,
    (v): v is "table" | "kanban" => v === "table" || v === "kanban",
  );
  // Search and state filter live in the URL, so going into an application
  // and pressing Back restores the list exactly as it was (and it can be bookmarked).
  const query = searchParams.get("q") ?? "";
  const stateFilter = searchParams.get("stage") ?? "all";
  const setParam = (key: string, value: string | null) => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );
  };
  const setQuery = (q: string) => setParam("q", q || null);
  const setStateFilter = (v: string) => setParam("stage", v === "all" ? null : v);
  const [addOpen, setAddOpen] = useState(searchParams.get("new") === "1");
  const [importOpen, setImportOpen] = useState(false);
  const [editApp, setEditApp] = useState<Application | null>(null);
  const [deleteApp, setDeleteApp] = useState<Application | null>(null);
  const [dateApp, setDateApp] = useState<Application | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

  useEffect(() => {
    if (searchParams.get("new") === "1") setAddOpen(true);
  }, [searchParams]);

  const closeNew = () => {
    setAddOpen(false);
    if (searchParams.get("new")) setParam("new", null);
  };

  const filtered = useMemo(() => {
    const tokens = queryTokens(query);
    return data.applications.filter((a) => {
      if (stateFilter === "submitted" && a.status !== "submitted") return false;
      if (stateFilter === "not_submitted" && a.status !== "tracked") return false;
      if (stateFilter === "undated" && (a.status !== "submitted" || a.submittedAt)) return false;
      if (
        stateFilter !== "all" &&
        stateFilter !== "submitted" &&
        stateFilter !== "not_submitted" &&
        stateFilter !== "undated" &&
        currentState(a) !== stateFilter
      )
        return false;
      if (tokens.length && !matchApplication(a, tokens)) return false;
      return true;
    });
  }, [data.applications, query, stateFilter]);

  const hasFilters = query !== "" || stateFilter !== "all";

  // Only rows that are currently listed count as selected: filtering never
  // lets a bulk action reach applications you can't see.
  const selectedApps = useMemo(() => filtered.filter((a) => selectedIds.has(a.id)), [filtered, selectedIds]);
  const selection = useMemo(() => new Set(selectedApps.map((a) => a.id)), [selectedApps]);
  const plural = (n: number) => `${n} ${n === 1 ? "application" : "applications"}`;

  const bulkStage = (stage: Stage) => {
    selectedApps.forEach((a) => setStage(a.id, stage));
    toast({ title: `Moved to ${STAGE_META[stage].label}`, description: plural(selectedApps.length) });
    setSelectedIds(new Set());
  };
  const bulkOutcome = (outcome: Exclude<Outcome, "offer">) => {
    selectedApps.forEach((a) => setOutcome(a.id, outcome));
    toast({
      title: `Marked as ${OUTCOME_META[outcome].label.toLowerCase()}`,
      description: plural(selectedApps.length),
      variant: "info",
    });
    setSelectedIds(new Set());
  };
  const bulkDelete = () => {
    const count = selectedApps.length;
    const undo = deleteApplications(selectedApps.map((a) => a.id));
    toast({ title: `${plural(count)} deleted`, variant: "info", action: { label: "Undo", onClick: undo } });
    setSelectedIds(new Set());
  };
  const trackedCount = data.applications.length;
  const submittedCount = data.applications.filter((a) => a.status === "submitted").length;
  const awaitingCount = data.applications.filter((a) => currentState(a) === "awaiting_response").length;

  const handleMove = (app: Application, stage: Stage) => {
    setStage(app.id, stage);
    toast({
      title: `Moved to ${STAGE_META[stage].label}`,
      description: `${app.company} — ${app.position}`,
    });
  };

  /** Exports exactly what is listed — the current search and filter apply. */
  const exportCsv = (apps: Application[] = filtered) => {
    const rows = apps.slice().sort((a, b) => a.company.localeCompare(b.company, "fi"));
    downloadApplicationsCsv(rows, `applytrack-applications-${new Date().toISOString().slice(0, 10)}.csv`);
    toast({
      title: "Spreadsheet exported",
      description: `${plural(rows.length)}${apps !== filtered ? " selected" : hasFilters ? " matching your filters" : ""}`,
    });
  };

  const clearFilters = () => {
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("q");
        next.delete("stage");
        return next;
      },
      { replace: true },
    );
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Applications</h1>
          <p className="mt-1 text-[13px] text-gray-500">
            {trackedCount} {trackedCount === 1 ? "application" : "applications"} · <span className="font-medium text-gray-700">{submittedCount} submitted</span> ·{" "}
            {awaitingCount} awaiting response
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            layoutId="view-toggle"
            value={view}
            onChange={(v) => setView(v as "table" | "kanban")}
            options={[
              { value: "table", label: "Table", icon: <Table /> },
              { value: "kanban", label: "Kanban", icon: <Kanban /> },
            ]}
          />
          <Button variant="secondary" onClick={() => setImportOpen(true)} aria-label="Import JSON">
            <FileJson className="size-4" />
            <span className="hidden sm:inline">Import JSON</span>
          </Button>
          <Button
            variant="secondary"
            onClick={() => exportCsv()}
            disabled={filtered.length === 0}
            aria-label="Export CSV"
            title="Download the listed applications as a spreadsheet (CSV)"
          >
            <FileDown className="size-4" />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
          <Button onClick={() => setAddOpen(true)}>
            <Plus className="size-4" />
            Add
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
        <SearchInput
          value={query}
          onChange={setQuery}
          placeholder="Search company, role, notes, contacts…"
          className="sm:max-w-xs sm:flex-1"
        />
        <div className="flex items-center gap-2.5">
          <Select
            ariaLabel="Filter by state"
            size="sm"
            className="w-44"
            value={stateFilter}
            onChange={setStateFilter}
            options={[{ value: "all", label: "All states" }, ...STATE_FILTERS]}
          />
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="size-3.5" />
              Clear
            </Button>
          )}
          <span className="ml-auto hidden text-xs font-medium text-gray-400 sm:block">
            {filtered.length} {filtered.length === 1 ? "result" : "results"}
          </span>
        </div>
      </div>

      {/* Content */}
      {data.applications.length === 0 ? (
        <Card>
          <EmptyState
            icon={ListFilter}
            title="No applications yet"
            description="Start tracking your job search by adding your first application."
            action={
              <Button onClick={() => setAddOpen(true)}>
                <Plus className="size-4" />
                Add your first application
              </Button>
            }
          />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={ListFilter}
            title="No results found"
            description="Nothing matches your current search and filters. Try adjusting them."
            action={
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        </Card>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={view}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            {view === "table" ? (
              <div className="space-y-3">
                <AnimatePresence>
                  {selectedApps.length > 0 && (
                    <BulkActionBar
                      count={selectedApps.length}
                      onStage={bulkStage}
                      onOutcome={bulkOutcome}
                      onExport={() => exportCsv(selectedApps)}
                      onDelete={() => setBulkDeleteOpen(true)}
                      onClear={() => setSelectedIds(new Set())}
                    />
                  )}
                </AnimatePresence>
                <ApplicationTable
                  selected={selection}
                  onSelectedChange={setSelectedIds}
                  apps={filtered}
                  onEdit={setEditApp}
                  onDelete={setDeleteApp}
                  onRecordDate={setDateApp}
                />
              </div>
            ) : (
              <KanbanBoard
                apps={filtered}
                onMove={handleMove}
                onEdit={setEditApp}
                onDelete={setDeleteApp}
                onRecordDate={setDateApp}
              />
            )}
          </motion.div>
        </AnimatePresence>
      )}

      <ApplicationForm open={addOpen} onClose={closeNew} />
      <ImportJsonModal open={importOpen} onClose={() => setImportOpen(false)} />
      <ApplicationForm open={editApp !== null} onClose={() => setEditApp(null)} initial={editApp ?? undefined} />
      <SubmissionDateForm open={dateApp !== null} onClose={() => setDateApp(null)} app={dateApp} />
      <ConfirmModal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        onConfirm={bulkDelete}
        title={`Delete ${plural(selectedApps.length)}?`}
        description="This will remove the selected applications with their interviews and follow-ups."
        note="You can undo this from the notification right after."
      />
      <ConfirmModal
        open={deleteApp !== null}
        onClose={() => setDeleteApp(null)}
        onConfirm={() => {
          if (!deleteApp) return;
          const undo = deleteApplication(deleteApp.id);
          toast({
            title: "Application deleted",
            description: `${deleteApp.company} — ${deleteApp.position}`,
            variant: "info",
            action: { label: "Undo", onClick: undo },
          });
        }}
        title={`Delete ${deleteApp?.company ?? "application"}?`}
        description={`This will remove the application, its interviews and follow-ups.`}
        note="You can undo this from the notification right after."
      />
    </div>
  );
}
