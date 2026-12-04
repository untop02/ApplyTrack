import { NavLink } from "react-router-dom";
import { motion } from "motion/react";
import {
  BellRing,
  Briefcase,
  CalendarDays,
  FileText,
  LayoutDashboard,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  TrendingUp,
  X,
} from "lucide-react";
import { Logo } from "@/components/layout/Logo";
import { Avatar } from "@/components/ui/Avatar";
import { countDue, countUpcoming } from "@/lib/analytics";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/applications", label: "Applications", icon: Briefcase },
  { to: "/interviews", label: "Interviews", icon: CalendarDays },
  { to: "/follow-ups", label: "Follow-ups", icon: BellRing },
  { to: "/analytics", label: "Analytics", icon: TrendingUp },
  { to: "/report", label: "Report", icon: FileText },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const { data } = useStore();
  const upcoming = countUpcoming(data.interviews);
  const due = countDue(data.followUps);

  const counts: Record<string, { value: number; tone: "default" | "amber" } | undefined> = {
    "/applications": { value: data.applications.length, tone: "default" },
    "/interviews": upcoming > 0 ? { value: upcoming, tone: "default" } : undefined,
    "/follow-ups": due > 0 ? { value: due, tone: "amber" } : undefined,
  };

  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-navy-950/50 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
          aria-hidden
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col bg-navy-950 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
          "max-lg:shadow-2xl",
          mobileOpen ? "max-lg:translate-x-0" : "max-lg:-translate-x-full",
          collapsed && "lg:w-[76px]",
        )}
      >
        {/* Logo row */}
        <div className={cn("flex h-16 shrink-0 items-center px-5", collapsed && "lg:justify-center lg:px-0")}>
          <Logo collapsed={collapsed} className={cn(collapsed && "lg:hidden")} />
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="ml-auto grid size-8 place-items-center rounded-lg text-navy-300 transition hover:bg-white/5 hover:text-white lg:hidden"
          >
            <X className="size-4.5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onCloseMobile}
              title={collapsed ? item.label : undefined}
              className={({ isActive }) =>
                cn(
                  "group relative flex h-10 items-center gap-3 rounded-[10px] px-3 text-[13.5px] font-medium transition-colors duration-150",
                  collapsed && "lg:justify-center lg:px-0",
                  isActive ? "text-white" : "text-navy-300 hover:bg-white/[0.04] hover:text-white",
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active"
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-0 rounded-[10px] bg-white/[0.08] ring-1 ring-inset ring-white/[0.07]"
                    />
                  )}
                  <item.icon
                    className={cn(
                      "relative z-10 size-[18px] shrink-0 transition-colors",
                      isActive ? "text-cobalt-300" : "text-navy-400 group-hover:text-navy-200",
                    )}
                    strokeWidth={1.9}
                  />
                  <span className={cn("relative z-10 truncate", collapsed && "lg:hidden")}>{item.label}</span>
                  {counts[item.to] && (
                    <span
                      className={cn(
                        "relative z-10 ml-auto rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums",
                        collapsed && "lg:hidden",
                        counts[item.to]!.tone === "amber"
                          ? "bg-amber-400/15 text-amber-300"
                          : "bg-white/[0.08] text-navy-200",
                      )}
                    >
                      {counts[item.to]!.value}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Footer */}
        <div className="shrink-0 border-t border-white/[0.06] p-3">
          <div className={cn("flex items-center gap-3 rounded-xl p-2", collapsed && "lg:justify-center lg:p-0")}>
            <Avatar name={data.profile.name} size="sm" className="bg-cobalt-500/20 text-cobalt-200" />
            <div className={cn("min-w-0 flex-1", collapsed && "lg:hidden")}>
              <p className="truncate text-[13px] font-medium text-white">{data.profile.name}</p>
              <p className="truncate text-[11px] text-navy-400">{data.profile.role || "Personal workspace"}</p>
            </div>
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={cn(
                "hidden size-8 shrink-0 place-items-center rounded-lg text-navy-400 transition hover:bg-white/5 hover:text-white lg:grid",
                collapsed && "lg:hidden",
              )}
            >
              <PanelLeftClose className="size-4.5" />
            </button>
          </div>
          {collapsed && (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label="Expand sidebar"
              className="mx-auto mt-1 hidden size-9 place-items-center rounded-lg text-navy-400 transition hover:bg-white/5 hover:text-white lg:grid"
            >
              <PanelLeftOpen className="size-4.5" />
            </button>
          )}
        </div>
      </aside>
    </>
  );
}
