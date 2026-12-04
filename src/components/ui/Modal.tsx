import { type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useBodyScrollLock, useEscape } from "@/hooks/useHooks";

const SIZES = {
  sm: "max-w-sm",
  md: "max-w-lg",
  lg: "max-w-2xl",
  xl: "max-w-3xl",
};

export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title?: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: keyof typeof SIZES;
}) {
  useEscape(onClose, open);
  useBodyScrollLock(open);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={typeof title === "string" ? title : undefined}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-navy-950/45 backdrop-blur-[3px]"
            onClick={onClose}
          />
          <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-y-auto p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: 6 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className={cn(
                "pointer-events-auto my-auto w-full overflow-hidden rounded-2xl border border-gray-200/60 bg-surface shadow-xl",
                SIZES[size],
              )}
            >
              {(title || description) && (
                <div className="relative px-6 pb-4 pt-5">
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close dialog"
                    className="absolute right-4 top-4 grid size-8 place-items-center rounded-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
                  >
                    <X className="size-4" />
                  </button>
                  {title && <h2 className="pr-8 text-base font-semibold tracking-tight text-gray-900">{title}</h2>}
                  {description && <p className="mt-1 pr-8 text-[13px] leading-relaxed text-gray-500">{description}</p>}
                </div>
              )}
              <div className="px-6 pb-6">{children}</div>
              {footer && (
                <div className="flex items-center justify-end gap-2 border-t border-gray-200/70 bg-gray-50/60 px-6 py-3.5">
                  {footer}
                </div>
              )}
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function ConfirmModal({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Delete",
  danger = true,
  note = "This action can't be undone.",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  /** Small print under the description. */
  note?: string;
}) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      size="sm"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-9 items-center rounded-[9px] border border-gray-200 bg-surface px-3.5 text-[13px] font-medium text-gray-700 shadow-xs transition hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={cn(
              "inline-flex h-9 items-center rounded-[9px] px-3.5 text-[13px] font-medium text-white shadow-xs transition active:scale-[0.98]",
              danger ? "bg-red-600 hover:bg-red-700" : "bg-cobalt-600 hover:bg-cobalt-700",
            )}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-gray-600">
        {note}
      </p>
    </Modal>
  );
}
