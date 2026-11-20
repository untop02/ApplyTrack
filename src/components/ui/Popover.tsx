import { useLayoutEffect, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";

/**
 * Renders floating panel content in a portal, anchored to a trigger element.
 * Escapes overflow clipping from scroll containers and flips up when space is tight.
 */
export function Popover({
  anchorRef,
  open,
  align = "end",
  estimatedHeight = 260,
  panelClassName,
  children,
}: {
  anchorRef: RefObject<HTMLElement | null>;
  open: boolean;
  align?: "start" | "end";
  estimatedHeight?: number;
  panelClassName?: string;
  children: ReactNode;
}) {
  const [style, setStyle] = useState<CSSProperties>({});

  useLayoutEffect(() => {
    if (!open) return;
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      const spaceBelow = window.innerHeight - rect.bottom;
      const openUp = spaceBelow < Math.min(estimatedHeight, 180) && rect.top > spaceBelow;
      setStyle({
        position: "fixed",
        ...(openUp
          ? { bottom: window.innerHeight - rect.top + 6 }
          : { top: rect.bottom + 6 }),
        ...(align === "end"
          ? { right: Math.max(8, window.innerWidth - rect.right) }
          : { left: Math.max(8, rect.left) }),
      });
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, align, estimatedHeight, anchorRef]);

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          data-popover-panel
          initial={{ opacity: 0, y: -4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -4, scale: 0.98 }}
          transition={{ duration: 0.15, ease: "easeOut" }}
          style={style}
          className={panelClassName}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
