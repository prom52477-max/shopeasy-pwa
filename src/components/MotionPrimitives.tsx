import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { formatBaht } from '../lib/storage';

export const SPRING_SNAPPY = { type: 'spring' as const, stiffness: 420, damping: 34, mass: 0.8 };
export const SPRING_SHEET = { type: 'spring' as const, stiffness: 360, damping: 32, mass: 0.9 };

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
 * Subtle breathing dot indicator for active kitchen orders.
 */
export function LivePulse({ color = 'bg-gold' }: { color?: string }) {
  return (
    <span className="relative flex h-2.5 w-2.5 shrink-0">
      <span
        className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-70 ${color}`}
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
 * Spring-animated accessible bottom sheet / modal with Escape close and drag handle.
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
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 backdrop-blur-[2px] sm:items-center sm:p-4"
          onClick={onClose}
        >
          <motion.div
            key="sheet-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            initial={{ y: 64, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 48, opacity: 0, scale: 0.98 }}
            transition={SPRING_SHEET}
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] border border-line bg-surface px-5 pt-2.5 pb-5 shadow-2xl sm:rounded-[28px] sm:pt-5"
          >
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-line sm:hidden" />
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 id={titleId} className="text-lg font-bold text-ink">
                {title}
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface-muted text-ink-muted transition hover:text-ink active:scale-95"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
