import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useEscape } from "@/hooks/useHooks";
import { Popover } from "@/components/ui/Popover";

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  onSelect?: () => void;
  danger?: boolean;
  disabled?: boolean;
  separatorBefore?: boolean;
  dot?: string;
}

export function Menu({
  trigger,
  items,
  align = "end",
  width = "w-48",
  label = "Open menu",
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  items: MenuItem[];
  align?: "start" | "end";
  width?: string;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEscape(() => setOpen(false), open);

  /* Close on outside click — portal panels count as inside */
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

  return (
    <div ref={ref} className="relative">
      {trigger({ open, toggle: () => setOpen((o) => !o) })}
      <Popover
        anchorRef={ref}
        open={open}
        align={align}
        estimatedHeight={items.length * 36 + 16}
        panelClassName={cn(
          "z-50 overflow-hidden rounded-xl border border-gray-200/80 bg-surface p-1 shadow-lg",
          width,
        )}
      >
        <div role="menu" aria-label={label}>
          {items.map((item, i) => (
            <div key={item.label + i}>
              {item.separatorBefore && <div className="mx-2 my-1 h-px bg-gray-100" />}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  item.onSelect?.();
                  setOpen(false);
                }}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] font-medium transition-colors disabled:opacity-40",
                  item.danger ? "text-red-600 hover:bg-red-50" : "text-gray-700 hover:bg-gray-50 hover:text-gray-900",
                )}
              >
                {item.dot && <span className={cn("size-2 shrink-0 rounded-full", item.dot)} />}
                {item.icon && <span className="shrink-0 text-gray-400 [&_svg]:size-4">{item.icon}</span>}
                <span className="truncate">{item.label}</span>
              </button>
            </div>
          ))}
        </div>
      </Popover>
    </div>
  );
}
