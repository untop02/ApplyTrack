import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { pageVariants } from "@/components/ui/motion";
import { useMediaQuery } from "@/hooks/useHooks";
import { cn } from "@/lib/utils";
import { useStore } from "@/store/StoreContext";

const COLLAPSE_KEY = "applytrack.sidebar.collapsed";

export function AppShell() {
  const { data } = useStore();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSE_KEY) === "1",
  );
  const [mobileOpen, setMobileOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const isWide = useMediaQuery("(min-width: 1280px)");
  const effectiveCollapsed = collapsed || !isWide;

  useEffect(() => {
    localStorage.setItem(COLLAPSE_KEY, collapsed ? "1" : "0");
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.motion =
      data.settings.reduceMotion === "reduced" ? "reduced" : "";
  }, [data.settings.reduceMotion]);

  const motionMode =
    data.settings.reduceMotion === "reduced"
      ? "always"
      : data.settings.reduceMotion === "full"
        ? "never"
        : "user";

  return (
    <MotionConfig reducedMotion={motionMode}>
      <div className="min-h-screen bg-canvas">
        <Sidebar
          collapsed={effectiveCollapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
        />

        <div
          className={cn(
            "transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            effectiveCollapsed ? "lg:pl-[76px]" : "lg:pl-[264px]",
          )}
        >
          <Topbar onOpenMobileNav={() => setMobileOpen(true)} onOpenSearch={() => setPaletteOpen(true)} />
          <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={location.pathname} variants={pageVariants} initial="initial" animate="animate" exit="exit">
                <Outlet />
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      </div>
    </MotionConfig>
  );
}
