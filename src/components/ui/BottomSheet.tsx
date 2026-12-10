"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function BottomSheet({
  open,
  onClose,
  title,
  subtitle,
  children,
}: BottomSheetProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-label={title || "Sheet"}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-stone-950/55 backdrop-blur-sm"
          />

          {/* Sheet body */}
          <motion.div
            initial={prefersReduced ? { opacity: 0 } : { y: "100%", opacity: 0.9 }}
            animate={prefersReduced ? { opacity: 1 } : { y: 0, opacity: 1 }}
            exit={prefersReduced ? { opacity: 0 } : { y: "100%", opacity: 0 }}
            transition={{ type: "spring", stiffness: 360, damping: 32 }}
            drag={prefersReduced ? false : "y"}
            dragConstraints={{ top: 0, bottom: 320 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 500) {
                onClose();
              }
            }}
            className="relative z-10 max-h-[90dvh] w-full max-w-lg overflow-hidden rounded-t-[28px] border border-amber-900/10 bg-cream-50 shadow-2xl dark:border-amber-200/10 dark:bg-[#1c1612] sm:rounded-[28px]"
          >
            {/* Drag Handle */}
            <div className="flex justify-center pt-3 sm:hidden">
              <div className="h-1.5 w-11 rounded-full bg-stone-300 dark:bg-stone-700" />
            </div>

            {(title || subtitle) && (
              <div className="flex items-start justify-between border-b border-amber-900/10 px-5 pb-3 pt-4 dark:border-amber-200/10">
                <div>
                  {title && (
                    <h3 className="font-display text-lg font-bold text-stone-900 dark:text-cream-50">
                      {title}
                    </h3>
                  )}
                  {subtitle && (
                    <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sheet"
                  className="rounded-full p-2 text-stone-500 transition hover:bg-amber-900/5 active:scale-95 dark:text-stone-400 dark:hover:bg-white/5"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            )}

            <div className="max-h-[calc(90dvh-76px)] overflow-y-auto px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
              {children}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
