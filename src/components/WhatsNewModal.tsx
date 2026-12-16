import React, { useState } from 'react';
import {
  CaretDown,
  CaretUp,
  CheckCircle,
  Sparkle,
} from '@phosphor-icons/react';
import type { AppUpdateRecord } from '../data/updates';
import { BottomSheet } from './BottomSheet';
import { HeronMascot } from './HeronMascot';

interface WhatsNewModalProps {
  open: boolean;
  updates: AppUpdateRecord[];
  onClose: () => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  open,
  updates,
  onClose,
}) => {
  const [showHistory, setShowHistory] = useState(false);

  const activeUpdates = updates.filter((u) => u.active);
  const latest = activeUpdates[0] ?? null;
  const previous = activeUpdates.slice(1);

  if (!latest) return null;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title="What's New in UMak One"
      subtitle={`Release ${latest.version} · ${latest.dateLabel}`}
      maxWidthClass="md:max-w-lg"
      footer={
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[48px] rounded-2xl bg-[#1D4ED8] px-4 text-sm font-bold text-white shadow-md shadow-blue-600/25 hover:bg-[#1E40AF] active:scale-[0.98] transition cursor-pointer"
        >
          Got it, let&apos;s explore
        </button>
      }
    >
      <div className="space-y-4">
        {/* Highlight Hero Banner for Latest Release */}
        <div
          className="rounded-3xl p-4.5 text-white border border-white/15 shadow-md flex items-center justify-between gap-3.5"
          style={{
            background:
              'radial-gradient(circle at 88% 15%, rgba(250, 204, 21, 0.28), transparent 46%), linear-gradient(135deg, #0B1F4B 0%, #17388A 58%, #1D4ED8 100%)',
          }}
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FACC15] px-2.5 py-0.5 text-[11px] font-extrabold text-[#0B1F4B]">
                <Sparkle className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
                New Update · {latest.version}
              </span>
              <span className="text-[11px] font-semibold text-blue-100/90">
                {latest.dateLabel}
              </span>
            </div>
            <h3 className="text-lg font-extrabold tracking-tight leading-snug">
              {latest.title}
            </h3>
            <p className="text-xs text-blue-100/95 leading-relaxed">
              {latest.summary}
            </p>
          </div>
          <HeronMascot
            pose="cheering-wings-up"
            eager
            className="h-24 w-24 shrink-0 drop-shadow-[0_12px_20px_rgba(6,14,33,0.45)]"
          />
        </div>

        {/* Feature & Fix Bullet List */}
        {latest.highlights.length > 0 && (
          <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-4 space-y-2.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Highlights in this release
            </p>
            <ul className="space-y-2">
              {latest.highlights.map((bullet, index) => (
                <li
                  key={`${latest.id}-h-${index}`}
                  className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200 leading-relaxed"
                >
                  <CheckCircle
                    className="h-4.5 w-4.5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400"
                    weight="fill"
                    aria-hidden="true"
                  />
                  <span>{bullet}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Expandable Previous Updates History */}
        {previous.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 overflow-hidden">
            <button
              type="button"
              onClick={() => setShowHistory((prev) => !prev)}
              className="flex w-full min-h-[44px] items-center justify-between gap-2 bg-white dark:bg-white/4 px-4 py-2.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/8 transition cursor-pointer"
            >
              <span>Previous Updates ({previous.length})</span>
              {showHistory ? (
                <CaretUp className="h-4 w-4 text-slate-400" weight="bold" aria-hidden="true" />
              ) : (
                <CaretDown className="h-4 w-4 text-slate-400" weight="bold" aria-hidden="true" />
              )}
            </button>
            {showHistory && (
              <div className="divide-y divide-slate-100 dark:divide-white/8 bg-slate-50/70 dark:bg-white/[0.02] px-4 py-2">
                {previous.map((item) => (
                  <div key={item.id} className="py-3 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {item.version} · {item.title}
                      </span>
                      <span className="text-[10.5px] font-medium text-slate-500 dark:text-slate-400 shrink-0">
                        {item.dateLabel}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </BottomSheet>
  );
};
