import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import { FileJson, Kanban, ListFilter, Plus, Table, X } from "lucide-react";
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
import { KanbanBoard } from "@/components/applications/KanbanBoard";
import { SubmissionDateForm } from "@/components/applications/SubmissionDateForm";
import { usePageTitle } from "@/hooks/useHooks";
import { OUTCOME_META, STAGES, STAGE_META, STATE_META, currentState } from "@/lib/constants";
import { useStore } from "@/store/StoreContext";
import type { Application, Stage } from "@/types";

/** Filter values: submission status, active stages and concluded outcomes. */
const STATE_FILTERS = [
  { value: "submitted", label: "Submitted", dot: STAGE_META.awaiting_response.dot },
  { value: "not_submitted", label: "Not submitted", dot: STATE_META.tracked.dot },
  ...STAGES.map((s) => ({ value: s, label: STAGE_META[s].label, dot: STAGE_META[s].dot })),
  ...(["rejected", "withdrawn", "no_response"] as const).map((o) => ({
    value: o,
    label: OUTCOME_META[o].label,
    dot: OUTCOME_META[o].dot,
  })),
];

export default function Applications() {
  usePageTitle("Applications");
  const { data, setStage, deleteApplication } = useStore();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const [view, setView] = useState<"table" | "kanban">(data.settings.defaultView);
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState<string>(searchParams.get("stage") ?? "all");
  const [addOpen, setAddOpen] = useState(searchParams.get("new") === "1");
  const [importOpen, setImportOpen] = useState(false);
  const [editApp, setEditApp] = useState<Application | null>(null);
  const [deleteApp, setDeleteApp] = useState<Application | null>(null);
  const [dateApp, setDateApp] = useState<Application | null>(null);

  useEffect(() => {
    if (searchParams.get("new") === "1") setAddOpen(true);
    const s = searchParams.get("stage");
    if (s) setStateFilter(s);
  }, [searchParams]);

  const closeNew = () => {
    setAddOpen(false);
    if (searchParams.get("new")) {
      searchParams.delete("new");
      setSearchParams(searchParams, { replace: true });
    }
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return data.applications.filter((a) => {
      if (stateFilter === "submitted" && a.status !== "submitted") return false;
      if (stateFilter === "not_submitted" && a.status !== "tracked") return false;
      if (
        stateFilter !== "all" &&
        stateFilter !== "submitted" &&
        stateFilter !== "not_submitted" &&
        currentState(a) !== stateFilter
      )
        return false;
      if (q && !`${a.company} ${a.position} ${a.location ?? ""} ${a.notes.map((n) => n.body).join(" ")}`.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [data.applications, query, stateFilter]);

  const hasFilters = query !== "" || stateFilter !== "all";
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

  const clearFilters = () => {
    setQuery("");
    setStateFilter("all");
    if (searchParams.get("stage")) {
      searchParams.delete("stage");
      setSearchParams(searchParams, { replace: true });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-gray-900">Applications</h1>
          <p className="mt-1 text-[13px] text-gray-500">
            {trackedCount} tracked · <span className="font-medium text-gray-700">{submittedCount} submitted</span> ·{" "}
            {awaitingCount} awaiting response
          </p>
        </div>
        <div className="flex items-center gap-2">
          <SegmentedControl
            layoutId="view-toggle"
            value={view}
            onChange={(v) => setView(v as "table" | "kanban")}
            options={[
              { value: "table", label: "Table", icon: <Table /> },
              { value: "kanban", label: "Kanban", icon: <Kanban /> },
            ]}
          />
          <Button variant="secondary" onClick={() => setImportOpen(true)}>
            <FileJson className="size-4" />
            Import JSON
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
          placeholder="Search company, position, notes…"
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
              <ApplicationTable
                apps={filtered}
                onEdit={setEditApp}
                onDelete={setDeleteApp}
                onRecordDate={setDateApp}
              />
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
        open={deleteApp !== null}
        onClose={() => setDeleteApp(null)}
        onConfirm={() => {
          if (!deleteApp) return;
          deleteApplication(deleteApp.id);
          toast({ title: "Application deleted", description: `${deleteApp.company} — ${deleteApp.position}`, variant: "info" });
        }}
        title={`Delete ${deleteApp?.company ?? "application"}?`}
        description={`This will remove the application, its interviews and follow-ups.`}
      />
    </div>
  );
}
