import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowRight,
  BellRing,
  Briefcase,
  CalendarDays,
  CalendarPlus,
  CornerDownLeft,
  FileDown,
  FileText,
  LayoutDashboard,
  Plus,
  Search,
  Settings,
  TrendingUp,
} from "lucide-react";
import { STATE_META, currentState } from "@/lib/constants";
import { searchApplications, type MatchField } from "@/lib/search";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

interface PaletteAction {
  id: string;
  label: string;
  icon: typeof Search;
  to: string;
}

const ACTIONS: PaletteAction[] = [
  { id: "new", label: "Add new application", icon: Plus, to: "/applications?new=1" },
  { id: "new-int", label: "Schedule an interview", icon: CalendarPlus, to: "/interviews?new=1" },
  { id: "new-fu", label: "Add a follow-up reminder", icon: BellRing, to: "/follow-ups?new=1" },
  { id: "report", label: "Job-search report (this month)", icon: FileText, to: "/report" },
  { id: "backup", label: "Back up data (export JSON)", icon: FileDown, to: "/settings#data" },
  { id: "dash", label: "Go to Dashboard", icon: LayoutDashboard, to: "/" },
  { id: "apps", label: "Go to Applications", icon: Briefcase, to: "/applications" },
  { id: "int", label: "Go to Interviews", icon: CalendarDays, to: "/interviews" },
  { id: "fu", label: "Go to Follow-ups", icon: BellRing, to: "/follow-ups" },
  { id: "ana", label: "Go to Analytics", icon: TrendingUp, to: "/analytics" },
  { id: "set", label: "Go to Settings", icon: Settings, to: "/settings" },
];

const MATCH_LABEL: Record<MatchField, string> = {
  company: "Company",
  position: "Position",
  location: "Location",
  source: "Source",
  note: "Note",
  contact: "Contact",
  job: "Job ad",
  document: "Documents",
};

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data } = useStore();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setIndex(0);
      requestAnimationFrame(() => inputRef.current?.focus());
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const actions = ACTIONS.filter((a) => !q || a.label.toLowerCase().includes(q));
    // With no query, show what you touched last.
    const apps = q
      ? searchApplications(data.applications, query).slice(0, 8)
      : data.applications
          .slice()
          .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
          .slice(0, 5)
          .map((app) => ({ app, matchedIn: "company" as MatchField, snippet: undefined as string | undefined }));
    return { actions, apps };
  }, [query, data.applications]);

  const flat = useMemo(
    () => [
      ...results.actions.map((a) => ({ kind: "action" as const, item: a })),
      ...results.apps.map((h) => ({ kind: "app" as const, item: h.app })),
    ],
    [results],
  );

  useEffect(() => {
    setIndex((i) => Math.min(i, Math.max(flat.length - 1, 0)));
  }, [flat.length]);

  const run = (i: number) => {
    const entry = flat[i];
    if (!entry) return;
    onClose();
    if (entry.kind === "action") navigate(entry.item.to);
    else navigate(`/applications/${entry.item.id}`);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndex((i) => (i + 1) % Math.max(flat.length, 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndex((i) => (i - 1 + flat.length) % Math.max(flat.length, 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      run(index);
    } else if (e.key === "Escape") {
      onClose();
    }
  };

  useEffect(() => {
    const el = listRef.current?.querySelector(`[data-index="${index}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [index]);

  let cursor = -1;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Command palette">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="absolute inset-0 bg-navy-950/45 backdrop-blur-[3px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -8 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className="absolute left-1/2 top-[13vh] w-[min(580px,calc(100vw-2rem))] -translate-x-1/2 overflow-hidden rounded-2xl border border-gray-200/60 bg-surface shadow-xl"
          >
            <div className="flex items-center gap-3 border-b border-gray-200/70 px-4">
              <Search className="size-4.5 shrink-0 text-gray-400" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Search applications, notes, contacts — or jump to a page…"
                className="h-12 w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
              />
              <kbd className="shrink-0 rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10.5px] font-medium text-gray-400">
                ESC
              </kbd>
            </div>

            <div ref={listRef} className="max-h-[340px] overflow-y-auto p-2">
              {flat.length === 0 && (
                <p className="px-3 py-8 text-center text-[13px] text-gray-400">No matches for “{query}”</p>
              )}

              {results.actions.length > 0 && (
                <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  Actions
                </p>
              )}
              {results.actions.map((a) => {
                cursor++;
                const i = cursor;
                return (
                  <button
                    key={a.id}
                    data-index={i}
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => run(i)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors",
                      i === index ? "bg-cobalt-50 text-cobalt-800" : "text-gray-700",
                    )}
                  >
                    <a.icon className={cn("size-4", i === index ? "text-cobalt-600" : "text-gray-400")} />
                    {a.label}
                    {i === index && <CornerDownLeft className="ml-auto size-3.5 text-cobalt-400" />}
                  </button>
                );
              })}

              {results.apps.length > 0 && (
                <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  {query.trim() ? "Applications" : "Recently updated"}
                </p>
              )}
              {results.apps.map(({ app: a, matchedIn, snippet }) => {
                cursor++;
                const i = cursor;
                const meta = STATE_META[currentState(a)];
                return (
                  <button
                    key={a.id}
                    data-index={i}
                    onMouseEnter={() => setIndex(i)}
                    onClick={() => run(i)}
                    className={cn(
                      "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors",
                      i === index ? "bg-cobalt-50" : "",
                    )}
                  >
                    <span className={cn("size-2 shrink-0 rounded-full", meta.dot)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px]">
                        <span className="font-semibold text-gray-900">{a.company}</span>
                        <span className="text-gray-400"> — {a.position}</span>
                      </span>
                      {snippet && (
                        <span className="block truncate text-[11.5px] text-gray-400">
                          <span className="font-medium text-gray-500">{MATCH_LABEL[matchedIn]}:</span> {snippet}
                        </span>
                      )}
                    </span>
                    <span className={cn("shrink-0 text-[11.5px] font-medium", meta.badge.split(" ")[1])}>
                      {meta.label}
                    </span>
                    <ArrowRight
                      className={cn("size-3.5 shrink-0", i === index ? "text-cobalt-500" : "text-transparent")}
                    />
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-4 border-t border-gray-200/70 bg-gray-50/60 px-4 py-2.5 text-[11px] text-gray-400">
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-gray-200 bg-surface px-1 font-medium">↑↓</kbd> navigate
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-gray-200 bg-surface px-1 font-medium">↵</kbd> open
              </span>
              <span className="ml-auto flex items-center gap-1.5">
                <kbd className="rounded border border-gray-200 bg-surface px-1 font-medium">?</kbd> all shortcuts
              </span>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
