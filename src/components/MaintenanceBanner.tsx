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
  onDismiss?: () => void;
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
  const savedTimeLabel = formatLastSavedTime(lastSavedAt);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          key="umak-maintenance-banner"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          role="status"
          aria-live="polite"
          data-testid="umak-maintenance-banner"
          className="overflow-hidden border-b border-amber-200/90 dark:border-amber-400/25 bg-amber-50/95 dark:bg-[#171B2C] text-amber-950 dark:text-amber-100"
        >
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-8 py-2.5">
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              <CloudWarning
                className="h-4.5 w-4.5 shrink-0 text-amber-700 dark:text-[#FACC15] mt-0.5 sm:mt-0"
                weight="duotone"
                aria-hidden="true"
              />
              <p className="text-xs font-medium leading-snug text-amber-950 dark:text-amber-100">
                <span className="font-bold">{m.bannerLead}</span>
                {' — '}
                <span>
                  {m.bannerSavedPrefix}{' '}
                  <span className="font-semibold tabular-nums">{savedTimeLabel}</span>
                </span>
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRetry}
                disabled={isChecking}
                aria-label="Retry connecting to umak.edu.ph"
                data-testid="maintenance-retry-btn"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-950/10 hover:bg-amber-950/15 dark:bg-[#FACC15]/15 dark:hover:bg-[#FACC15]/25 px-3 py-1.5 text-xs font-bold text-amber-950 dark:text-[#FACC15] whitespace-nowrap active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
              >
                <ArrowsClockwise
                  className={`h-3.5 w-3.5 shrink-0 ${isChecking ? 'animate-spin' : ''}`}
                  weight="bold"
                  aria-hidden="true"
                />
                <span>{isChecking ? m.checking : m.retry}</span>
              </button>

              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  aria-label="Dismiss maintenance banner"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-amber-800/75 hover:bg-amber-950/10 dark:text-amber-200/75 dark:hover:bg-white/10 transition cursor-pointer"
                >
                  <X className="h-4 w-4" weight="bold" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
