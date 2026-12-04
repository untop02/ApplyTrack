import { useState } from "react";
import { ListChecks, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { defaultPrep } from "@/lib/interviewPrep";
import { cn, uid } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";
import type { Interview } from "@/types";

/** Tick-off preparation list for one interview; edits save immediately. */
export function PrepChecklist({ interview }: { interview: Interview }) {
  const { updateInterview } = useStore();
  const [draft, setDraft] = useState("");
  const items = interview.prep ?? [];
  const save = (prep: Interview["prep"]) => updateInterview(interview.id, { prep });

  if (items.length === 0) {
    return (
      <div className="flex flex-wrap items-center gap-3 text-[13px] text-gray-500">
        <ListChecks className="size-4 text-gray-400" />
        No preparation checklist yet.
        <Button size="sm" variant="secondary" onClick={() => save(defaultPrep(interview.mode))}>
          Add the standard checklist
        </Button>
      </div>
    );
  }

  const add = () => {
    const label = draft.trim();
    if (!label) return;
    save([...items, { id: uid("prep"), label, done: false }]);
    setDraft("");
  };

  return (
    <div>
      <ul className="space-y-1">
        {items.map((item) => (
          <li key={item.id} className="group flex items-center gap-2.5 rounded-lg px-1.5 py-1 hover:bg-gray-50">
            <input
              type="checkbox"
              checked={item.done}
              onChange={() => save(items.map((p) => (p.id === item.id ? { ...p, done: !p.done } : p)))}
              aria-label={item.label}
              className="size-4 shrink-0 cursor-pointer rounded border-gray-300 accent-emerald-600"
            />
            <span className={cn("flex-1 text-[13px]", item.done ? "text-gray-400 line-through" : "text-gray-700")}>{item.label}</span>
            <button
              type="button"
              onClick={() => save(items.filter((p) => p.id !== item.id))}
              aria-label={`Remove "${item.label}"`}
              className="grid size-6 place-items-center rounded-md text-gray-300 opacity-0 transition hover:bg-gray-100 hover:text-gray-600 focus-visible:opacity-100 group-hover:opacity-100"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <form
        className="mt-2 flex items-center gap-2 px-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <Plus className="size-4 shrink-0 text-gray-300" />
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Add a step, e.g. Ask about the team's way of working"
          aria-label="New checklist item"
          className="h-8 flex-1 rounded-lg border border-transparent bg-transparent px-1 text-[13px] text-gray-700 outline-none placeholder:text-gray-400 focus:border-gray-200 focus:bg-surface"
        />
        {draft.trim() && (
          <Button size="sm" type="submit">
            Add
          </Button>
        )}
      </form>
    </div>
  );
}
