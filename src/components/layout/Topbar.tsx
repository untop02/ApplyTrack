import { Link, useLocation } from "react-router-dom";
import { Menu, Plus, Search } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";
import { Button } from "@/components/ui/Button";
import { useStore } from "@/store/StoreContext";

const SECTION_LABELS: Array<[string, string]> = [
  ["/applications", "Applications"],
  ["/interviews", "Interviews"],
  ["/follow-ups", "Follow-ups"],
  ["/analytics", "Analytics"],
  ["/settings", "Settings"],
];

export function Topbar({
  onOpenMobileNav,
  onOpenSearch,
}: {
  onOpenMobileNav: () => void;
  onOpenSearch: () => void;
}) {
  const { pathname } = useLocation();
  const { data } = useStore();
  const section = SECTION_LABELS.find(([prefix]) => pathname.startsWith(prefix));

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-gray-200/70 bg-canvas/85 px-4 backdrop-blur-md sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={onOpenMobileNav}
        aria-label="Open navigation"
        className="grid size-9 place-items-center rounded-[10px] text-gray-600 transition hover:bg-gray-100 hover:text-gray-900 lg:hidden"
      >
        <Menu className="size-5" />
      </button>

      <Link to="/" className="flex items-center gap-2 lg:hidden" aria-label="ApplyTrack home">
        <LogoMark className="size-7" />
        <span className="text-[15px] font-semibold tracking-tight text-gray-900">
          Apply<span className="text-cobalt-600">Track</span>
        </span>
      </Link>

      <p className="hidden text-[13px] font-medium text-gray-500 lg:block">
        {section ? section[1] : "Overview"}
      </p>

      <div className="ml-auto flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenSearch}
          className="hidden h-9 w-56 items-center gap-2 rounded-[10px] border border-gray-200 bg-surface px-3 text-[13px] text-gray-400 shadow-xs transition hover:border-gray-300 hover:text-gray-500 sm:flex lg:w-64"
        >
          <Search className="size-4" />
          <span>Search…</span>
          <kbd className="ml-auto rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10.5px] font-medium text-gray-400">
            ⌘K
          </kbd>
        </button>
        <button
          type="button"
          onClick={onOpenSearch}
          aria-label="Search"
          className="grid size-9 place-items-center rounded-[10px] text-gray-600 transition hover:bg-gray-100 hover:text-gray-900 sm:hidden"
        >
          <Search className="size-5" />
        </button>
        <Link to="/applications?new=1" className="max-sm:hidden">
          <Button size="sm">
            <Plus className="size-4" />
            New application
          </Button>
        </Link>
        <Link
          to="/applications?new=1"
          aria-label="New application"
          className="grid size-9 place-items-center rounded-[10px] bg-cobalt-600 text-white shadow-xs transition hover:bg-cobalt-700 sm:hidden"
        >
          <Plus className="size-4.5" />
        </Link>
        <Link
          to="/settings"
          aria-label="Settings"
          className="grid size-9 place-items-center rounded-[10px] border border-gray-200 bg-surface text-xs font-semibold text-gray-600 shadow-xs transition hover:border-gray-300 hover:text-gray-900"
        >
          {data.profile.name
            .split(/\s+/)
            .slice(0, 2)
            .map((w) => w[0]?.toUpperCase())
            .join("")}
        </Link>
      </div>
    </header>
  );
}
