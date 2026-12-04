import { Modal } from "@/components/ui/Modal";
import { SHORTCUTS } from "@/lib/shortcuts";

export function ShortcutsHelp({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Keyboard shortcuts" description="Work faster without the mouse." size="sm">
      <ul className="divide-y divide-gray-100">
        {SHORTCUTS.map((s) => (
          <li key={s.label} className="flex items-center justify-between py-2.5 text-[13.5px] text-gray-700">
            {s.label}
            <span className="flex gap-1">
              {s.keys.map((k, i) => (
                <kbd
                  key={i}
                  className="min-w-6 rounded-md border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-center text-[11.5px] font-semibold text-gray-600"
                >
                  {k}
                </kbd>
              ))}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-gray-400">Press G, then the letter, to jump between pages.</p>
    </Modal>
  );
}
