import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowsClockwise, CloudWarning, X } from '@phosphor-icons/react';
import { COPY, type Language } from '../data/i18n';
import { formatLastSavedTime } from '../lib/umakSiteHealth';

interface MaintenanceBannerProps {
  visible: boolean;
  lastSavedAt: string | null;
  isChecking: boolean;
  language: Language;
  onRetry: () => void;
  onDismiss: () => void;
}

export const MaintenanceBanner: React.FC<MaintenanceBannerProps> = ({
  visible,
  lastSavedAt,
  isChecking,
  language,
  onRetry,
  onDismiss,
}) => {
  const m = COPY[language].maintenance;
  const savedLabel = formatLastSavedTime(lastSavedAt);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22 }}
          role="status"
          aria-live="polite"
          data-testid="maintenance-banner"
          className="overflow-hidden border-b border-amber-200/80 bg-amber-50/95 text-amber-950 dark:border-amber-400/20 dark:bg-[#231B0E] dark:text-amber-100"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <CloudWarning
                className="h-4 w-4 shrink-0 text-amber-600 dark:text-[#FACC15] mt-0.5 sm:mt-0"
                weight="fill"
                aria-hidden="true"
              />
              <p className="text-xs leading-snug font-medium text-amber-950 dark:text-amber-100">
                <span className="font-bold">{m.bannerLead}</span>
                {' — '}
                <span className="text-amber-900/90 dark:text-amber-200/90">
                  {m.bannerSavedPrefix} {savedLabel}
                </span>
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRetry}
                disabled={isChecking}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-950 text-amber-50 dark:bg-[#FACC15] dark:text-[#0B1F4B] px-3 py-1.5 text-[11px] font-bold hover:opacity-90 active:scale-[0.97] transition disabled:opacity-60 cursor-pointer"
              >
                <ArrowsClockwise
                  className={`h-3.5 w-3.5 ${isChecking ? 'animate-spin' : ''}`}
                  weight="bold"
                  aria-hidden="true"
                />
                <span>{isChecking ? m.checking : m.retry}</span>
              </button>
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss maintenance notice"
                className="h-7 w-7 rounded-lg flex items-center justify-center text-amber-800/80 dark:text-amber-200/80 hover:bg-amber-200/60 dark:hover:bg-white/10 transition cursor-pointer"
              >
                <X className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
