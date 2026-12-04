import { Suspense, useEffect, useRef, useState } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { ShortcutsHelp } from "@/components/layout/ShortcutsHelp";
import { isTypingTarget, resolveShortcut } from "@/lib/shortcuts";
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
  const [helpOpen, setHelpOpen] = useState(false);
  const navigate = useNavigate();
  const pendingG = useRef<ReturnType<typeof setTimeout> | null>(null);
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
        return;
      }
      if (e.defaultPrevented || e.repeat || isTypingTarget(e.target)) return;
      if (document.querySelector('[role="dialog"]')) return;
      const action = resolveShortcut(e, pendingG.current !== null);
      if (pendingG.current) {
        clearTimeout(pendingG.current);
        pendingG.current = null;
      }
      if (!action) return;
      e.preventDefault();
      switch (action.kind) {
        case "palette":
          setPaletteOpen(true);
          break;
        case "new":
          navigate("/applications?new=1");
          break;
        case "help":
          setHelpOpen(true);
          break;
        case "goto":
          navigate(action.to);
          break;
        case "pending-g":
          // "g" starts a two-key sequence; it expires after a second.
          pendingG.current = setTimeout(() => (pendingG.current = null), 1000);
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navigate]);

  // Colour theme: "system" follows the OS setting live.
  const theme = data.settings.theme ?? "light";
  useEffect(() => {
    const root = document.documentElement;
    if (theme !== "system") {
      root.dataset.theme = theme;
      return;
    }
    const query = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => (root.dataset.theme = query.matches ? "dark" : "light");
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, [theme]);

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
        <div data-print="hide" className="contents">
          <Sidebar
          collapsed={effectiveCollapsed}
          onToggleCollapse={() => setCollapsed((c) => !c)}
          mobileOpen={mobileOpen}
          onCloseMobile={() => setMobileOpen(false)}
          />
        </div>

        <div
          data-print="flush"
          className={cn(
            "transition-[padding] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
            effectiveCollapsed ? "lg:pl-[76px]" : "lg:pl-[264px]",
          )}
        >
          <div data-print="hide" className="contents">
            <Topbar onOpenMobileNav={() => setMobileOpen(true)} onOpenSearch={() => setPaletteOpen(true)} />
          </div>
          <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={location.pathname} variants={pageVariants} initial="initial" animate="animate" exit="exit">
                {/* Pages are lazy-loaded; a page only waits on its own chunk the first time it opens. */}
                <Suspense fallback={<div className="min-h-[60vh]" aria-busy="true" />}>
                  <Outlet />
                </Suspense>
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
        <ShortcutsHelp open={helpOpen} onClose={() => setHelpOpen(false)} />
      </div>
    </MotionConfig>
  );
}
