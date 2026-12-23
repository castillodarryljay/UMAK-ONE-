import React from 'react';
import { useShallow } from 'zustand/react/shallow';
import { useUmakStore } from '../lib/store';
import { HeronAvatar } from './HeronMascot';

interface CollapsingHeaderProps {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  onOpenHeron?: () => void;
  onOpenProfile?: () => void;
  isProfileActive?: boolean;
}

export const CollapsingHeader: React.FC<CollapsingHeaderProps> = React.memo(
  ({
    title,
    subtitle,
    rightAction,
    onOpenHeron,
    onOpenProfile,
    isProfileActive = false,
  }) => {
    const { studentName, photoURL } = useUmakStore(
      useShallow((s) => ({
        studentName: s.studentName,
        photoURL: s.photoURL,
      }))
    );

    const initials = (studentName || 'MH').slice(0, 2).toUpperCase();

    return (
      <>
        {/* Unified Compact Sticky App Bar (matches Home & Academics; zero blank pre-scroll band) */}
        <header className="sticky top-0 z-30 pt-safe bg-slate-50/97 dark:bg-[#060E21]/97 border-b border-slate-200/80 dark:border-white/10 shadow-xs transform-gpu">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white leading-none truncate">
                {title}
              </h1>
              {subtitle && (
                <p className="mt-1 hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate max-w-2xl">
                  {subtitle}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {rightAction}

              {onOpenHeron && (
                <button
                  type="button"
                  onClick={onOpenHeron}
                  aria-label="Open Ask Heron AI assistant"
                  className="lg:hidden flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1F4B] to-[#1D4ED8] border border-[#FACC15]/45 shadow-xs hover:brightness-110 active:scale-[0.95] transition cursor-pointer"
                >
                  <HeronAvatar pose="wave-hello" size="xs" />
                </button>
              )}

              {onOpenProfile && (
                <button
                  type="button"
                  onClick={onOpenProfile}
                  aria-label="Open Profile and Digital ID settings"
                  aria-current={isProfileActive ? 'page' : undefined}
                  className={`lg:hidden flex h-11 w-11 items-center justify-center rounded-2xl overflow-hidden transition active:scale-[0.95] cursor-pointer ${
                    isProfileActive
                      ? 'ring-2 ring-[#1D4ED8] dark:ring-[#FACC15] bg-blue-100 dark:bg-blue-500/25'
                      : 'bg-white dark:bg-white/10 border border-slate-200/85 dark:border-white/12 shadow-xs'
                  }`}
                >
                  {photoURL ? (
                    <img
                      src={photoURL}
                      alt={studentName || 'Profile'}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xs font-extrabold text-[#1D4ED8] dark:text-[#FACC15]">
                      {initials}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Mobile-only subtitle line cleanly below sticky bar so header stays compact */}
        {subtitle && (
          <div className="sm:hidden mx-auto max-w-7xl px-4 pt-3 pb-1">
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {subtitle}
            </p>
          </div>
        )}
        <div className="pt-3 sm:pt-4" aria-hidden="true" />
      </>
    );
  }
);

CollapsingHeader.displayName = 'CollapsingHeader';
