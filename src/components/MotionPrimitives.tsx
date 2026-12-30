import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion, type MotionProps } from 'framer-motion';
import { X } from 'lucide-react';
import { formatBaht } from '../lib/storage';
import type { TabKey } from '../lib/types';

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 460, damping: 32, mass: 0.72 };
export const SPRING_SHEET = { type: 'spring' as const, stiffness: 380, damping: 30, mass: 0.85 };
export const SPRING_BOUNCY = { type: 'spring' as const, stiffness: 340, damping: 22, mass: 0.8 };

/**
 * Distinct 21st.dev-inspired motion signature for every window/tab
 * so no two views animate the same way.
 */
export const TAB_TRANSITIONS: Record<TabKey, MotionProps> = {
  orders: {
    // Crisp ticket snap from left
    initial: { opacity: 0, x: -24, filter: 'blur(3px)' },
    animate: { opacity: 1, x: 0, filter: 'blur(0px)' },
    exit: { opacity: 0, x: 18, filter: 'blur(2px)' },
    transition: { type: 'spring', stiffness: 430, damping: 30 },
  },
  menu: {
    // Bento gallery scale-in
    initial: { opacity: 0, scale: 0.94, y: 10 },
    animate: { opacity: 1, scale: 1, y: 0 },
    exit: { opacity: 0, scale: 0.96, y: -8 },
    transition: { type: 'spring', stiffness: 390, damping: 28 },
  },
  ledger: {
    // Editorial curtain rise
    initial: { opacity: 0, y: 26 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: -16 },
    transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
  },
  credit: {
    // Subtle 3D ledger card tilt
    initial: { opacity: 0, rotateX: 10, y: 14, transformPerspective: 800 },
    animate: { opacity: 1, rotateX: 0, y: 0, transformPerspective: 800 },
    exit: { opacity: 0, rotateX: -8, y: -10, transformPerspective: 800 },
    transition: { type: 'spring', stiffness: 340, damping: 26 },
  },
  billing: {
    // Elastic focus zoom pop
    initial: { opacity: 0, scale: 0.9, filter: 'blur(4px)' },
    animate: { opacity: 1, scale: 1, filter: 'blur(0px)' },
    exit: { opacity: 0, scale: 0.95, filter: 'blur(2px)' },
    transition: SPRING_BOUNCY,
  },
  settings: {
    // Clean horizontal glide from right
    initial: { opacity: 0, x: 26 },
    animate: { opacity: 1, x: 0 },
    exit: { opacity: 0, x: -20 },
    transition: { duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] },
  },
};

/**
 * Smoothly animates a Baht figure with tabular numerals so numbers never jitter.
 */
export function AnimatedBaht({ value, className = '' }: { value: number; className?: string }) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const start = prevRef.current;
    const end = value;
    if (start === end) return;
    const duration = 360;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(start + (end - start) * eased);
      if (t < 1) {
        raf = requestAnimationFrame(tick);
      } else {
        setDisplay(end);
        prevRef.current = end;
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  const absFormatted = formatBaht(Math.abs(Math.round(display * 100) / 100));
  return (
    <span className={`tabular-nums ${className}`}>
      {display < -0.005 ? '-' : ''}฿{absFormatted}
    </span>
  );
}

/**
 * Subtle breathing monochrome dot indicator for live incoming orders.
 */
export function LivePulse({ color = 'bg-ink' }: { color?: string }) {
  return (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      <span
        className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 ${color}`}
      />
      <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${color}`} />
    </span>
  );
}

interface SpringSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  titleId?: string;
}

/**
 * Pure white 21st.dev-style spring modal / bottom sheet with Escape close.
 */
export function SpringSheet({
  open,
  onClose,
  title,
  children,
  titleId = 'spring-sheet-title',
}: SpringSheetProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="sheet-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 backdrop-blur-[4px] sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            key="sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ y: 56, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.97 }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-line bg-white px-5 pt-2.5 pb-5 shadow-2xl sm:rounded-[28px] sm:pt-5"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line sm:hidden" />
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 id={titleId} className="text-lg font-bold text-ink">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-white text-ink-muted transition hover:text-ink active:scale-95"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
