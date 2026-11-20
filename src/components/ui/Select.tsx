import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { useEscape } from "@/hooks/useHooks";
import { Popover } from "@/components/ui/Popover";
import type { SelectOption } from "@/components/ui/SelectOption";

export type { SelectOption };

export function Select({
  value,
  onChange,
  options,
  placeholder = "Select…",
  className,
  size = "md",
  ariaLabel,
}: {
  value: string | null;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  className?: string;
  size?: "sm" | "md";
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const id = useId();
  useEscape(() => setOpen(false), open);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (ref.current?.contains(target)) return;
      if (target.closest("[data-popover-panel]")) return;
      setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  const selected = options.find((o) => o.value === value);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center gap-2 rounded-[10px] border bg-surface text-left shadow-xs outline-none transition-all duration-150 hover:border-gray-300 focus-visible:border-cobalt-400 focus-visible:ring-4 focus-visible:ring-cobalt-500/10",
          open ? "border-cobalt-400 ring-4 ring-cobalt-500/10" : "border-gray-200",
          size === "sm" ? "h-9 px-2.5 text-[13px]" : "h-10 px-3 text-sm",
        )}
      >
        {selected ? (
          <>
            {selected.dot && <span className={cn("size-2 shrink-0 rounded-full", selected.dot)} />}
            <span className="truncate font-medium text-gray-800">{selected.label}</span>
          </>
        ) : (
          <span className="truncate text-gray-400">{placeholder}</span>
        )}
        <ChevronDown
          className={cn("ml-auto size-4 shrink-0 text-gray-400 transition-transform duration-200", open && "rotate-180")}
        />
      </button>

      <Popover
        anchorRef={ref}
        open={open}
        estimatedHeight={Math.min(options.length * 38 + 10, 290)}
        panelClassName="z-50 w-full min-w-44 max-w-72"
      >
        <ul
          role="listbox"
          aria-labelledby={id}
          className="max-h-72 overflow-auto rounded-xl border border-gray-200/80 bg-surface p-1 shadow-lg"
        >
          {options.map((o) => {
            const isSelected = o.value === value;
            return (
              <li key={o.value} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition-colors",
                    isSelected ? "bg-cobalt-50 font-medium text-cobalt-700" : "text-gray-700 hover:bg-gray-50",
                  )}
                >
                  {o.dot && <span className={cn("size-2 shrink-0 rounded-full", o.dot)} />}
                  <span className="truncate">{o.label}</span>
                  {o.hint && <span className="ml-auto shrink-0 text-xs text-gray-400">{o.hint}</span>}
                  {isSelected && <Check className="ml-auto size-3.5 shrink-0 text-cobalt-600" />}
                </button>
              </li>
            );
          })}
        </ul>
      </Popover>
    </div>
  );
}
