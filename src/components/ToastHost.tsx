import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowsClockwise, CheckCircle, Info, X } from '@phosphor-icons/react';

export interface ToastMessage {
  id: number;
  text: string;
  tone?: 'default' | 'success' | 'info';
}

interface ToastHostProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
  updateAvailable?: boolean;
  updateText?: string;
  updateActionLabel?: string;
  onApplyUpdate?: () => void;
  onDismissUpdate?: () => void;
}

export const ToastHost: React.FC<ToastHostProps> = ({
  toasts,
  onDismiss,
  updateAvailable,
  updateText = 'New version available.',
  updateActionLabel = 'Refresh',
  onApplyUpdate,
  onDismissUpdate,
}) => {
  const content = (
    <div
      className="pointer-events-none fixed inset-x-0 top-[4.5rem] lg:top-5 z-[120] flex flex-col items-center gap-2 px-4 pt-safe"
      aria-live="polite"
    >
      <AnimatePresence>
        {updateAvailable && (
          <motion.div
            key="pwa-update-toast"
            initial={{ opacity: 0, y: -16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.96 }}
            className="pointer-events-auto flex w-full max-w-md items-center justify-between gap-3 rounded-2xl bg-[#0B1F4B] text-white px-4 py-3 shadow-xl border border-[#FACC15]/40"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <ArrowsClockwise className="h-4 w-4 shrink-0 text-[#FACC15]" weight="bold" aria-hidden="true" />
              <span className="text-sm font-medium truncate">{updateText}</span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onApplyUpdate}
                className="min-h-[36px] rounded-xl bg-[#FACC15] px-3 py-1.5 text-xs font-bold text-[#0B1F4B] hover:bg-[#FEF08A] active:scale-[0.97] transition whitespace-nowrap"
              >
                {updateActionLabel}
              </button>
              {onDismissUpdate && (
                <button
                  type="button"
                  onClick={onDismissUpdate}
                  aria-label="Dismiss update notification"
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-white/10"
                >
                  <X className="h-4 w-4" weight="bold" aria-hidden="true" />
                </button>
              )}
            </div>
          </motion.div>
        )}

        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: -12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            className="pointer-events-auto flex max-w-md items-center gap-2.5 rounded-2xl bg-slate-900/95 dark:bg-white text-white dark:text-slate-900 px-4 py-2.5 shadow-lg border border-white/10 dark:border-slate-200 backdrop-blur-md"
          >
            {toast.tone === 'success' ? (
              <CheckCircle
                className="h-4.5 w-4.5 shrink-0 text-[#FACC15] dark:text-[#1D4ED8]"
                weight="fill"
                aria-hidden="true"
              />
            ) : (
              <Info
                className="h-4.5 w-4.5 shrink-0 text-blue-300 dark:text-[#1D4ED8]"
                weight="duotone"
                aria-hidden="true"
              />
            )}
            <span className="text-sm font-medium">{toast.text}</span>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              aria-label="Dismiss toast"
              className="ml-1 flex h-7 w-7 items-center justify-center rounded-full hover:bg-white/15 dark:hover:bg-slate-200"
            >
              <X className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(content, document.body);
};
