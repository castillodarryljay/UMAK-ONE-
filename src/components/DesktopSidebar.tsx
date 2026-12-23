import React from 'react';
import { motion } from 'motion/react';
import {
  Buildings,
  CalendarBlank,
  House,
  MagnifyingGlass,
  Newspaper,
  SealCheck,
  ShieldCheck,
  SignIn,
  SquaresFour,
  UserCircle,
  type IconProps,
} from '@phosphor-icons/react';
import { COPY, type Language } from '../data/i18n';
import type { TabKey } from '../lib/store';
import { HeronAvatar } from './HeronMascot';
import { HeronBadgeSvg } from './ServiceIcon';

interface DesktopSidebarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  onOpenSearch: () => void;
  onOpenHeron: () => void;
  onGoogleSignIn: () => void;
  isSigningIn: boolean;
  language: Language;
  studentName: string;
  studentNumber: string | null;
  email: string | null;
  photoURL: string;
  isUmakAccount: boolean;
  authMode: 'firebase' | 'guest' | null;
  isAdmin?: boolean;
}

type StandardTabKey = Exclude<TabKey, 'admin'>;

const TAB_ITEMS: Array<{
  key: StandardTabKey;
  icon: React.ComponentType<IconProps>;
}> = [
  { key: 'home', icon: House },
  { key: 'academics', icon: CalendarBlank },
  { key: 'services', icon: SquaresFour },
  { key: 'campus', icon: Buildings },
  { key: 'news', icon: Newspaper },
  { key: 'profile', icon: UserCircle },
];

export const DesktopSidebar: React.FC<DesktopSidebarProps> = React.memo(
  ({
    activeTab,
    onSelectTab,
    onOpenSearch,
    onOpenHeron,
    onGoogleSignIn,
    isSigningIn,
    language,
    studentName,
    studentNumber,
    email,
    photoURL,
    isUmakAccount,
    authMode,
    isAdmin = false,
  }) => {
    const copy = COPY[language];

    return (
      <aside
        aria-label="Desktop navigation sidebar"
        className="hidden lg:flex lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:w-64 xl:w-72 flex-col justify-between overflow-y-auto overscroll-contain border-r border-slate-200/80 dark:border-white/10 bg-white dark:bg-[#08132B] px-4 py-5 transform-gpu"
      >
        <div className="space-y-6">
          {/* Brand Header */}
          <div className="flex items-center gap-3 px-2">
            <HeronBadgeSvg className="h-10 w-10 shrink-0 rounded-xl shadow-sm" />
            <div className="min-w-0">
              <p className="font-display text-base font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                UMak One
              </p>
              <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                Aim High, UMak
              </p>
            </div>
          </div>

          {/* Command Search Trigger */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-2xl bg-slate-100/90 dark:bg-white/8 border border-slate-200/70 dark:border-white/10 px-3.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-[#1D4ED8]/40 dark:hover:border-[#FACC15]/40 active:scale-[0.985] transition cursor-pointer"
          >
            <span className="flex items-center gap-2 truncate">
              <MagnifyingGlass size={17} weight="duotone" className="text-[#1D4ED8] dark:text-[#FACC15]" aria-hidden="true" />
              <span>Search UMak...</span>
            </span>
            <kbd className="rounded-md bg-white dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-white/10">
              ⌘K
            </kbd>
          </button>

          {/* Primary Navigation Links */}
          <nav aria-label="Sidebar sections" className="space-y-1">
            {TAB_ITEMS.map(({ key, icon: Icon }) => {
              const isActive = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => onSelectTab(key)}
                  className={`relative flex w-full min-h-[46px] items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                    isActive
                      ? 'text-[#1D4ED8] dark:text-[#FACC15]'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-white/6 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="desktop-sidebar-indicator"
                      transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-2xl bg-blue-50 dark:bg-[#1D4ED8]/28 border border-blue-200/70 dark:border-blue-400/25"
                    />
                  )}
                  <Icon
                    size={21}
                    weight={isActive ? 'duotone' : 'regular'}
                    className="relative z-10 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="relative z-10 whitespace-nowrap">{copy.tabs[key]}</span>
                </button>
              );
            })}
            {isAdmin && (
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'admin'}
                onClick={() => onSelectTab('admin')}
                className={`relative flex w-full min-h-[46px] items-center gap-3 rounded-2xl px-3.5 text-sm font-semibold transition-colors duration-150 cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-amber-50 dark:bg-amber-400/20 border border-amber-300/80 dark:border-amber-400/35 text-amber-900 dark:text-[#FACC15]'
                    : 'border border-transparent text-amber-700 dark:text-[#FEF08A] hover:bg-amber-50/80 dark:hover:bg-amber-400/10'
                }`}
              >
                <ShieldCheck
                  size={21}
                  weight={activeTab === 'admin' ? 'fill' : 'duotone'}
                  className="relative z-10 shrink-0"
                  aria-hidden="true"
                />
                <span className="relative z-10 whitespace-nowrap">Admin Console</span>
              </button>
            )}
          </nav>

          {/* Ask Heron Sidebar CTA */}
          <button
            type="button"
            onClick={onOpenHeron}
            className="flex w-full min-h-[50px] items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-[#0B1F4B] to-[#1D4ED8] px-4 text-sm font-bold text-white shadow-md border border-[#FACC15]/35 hover:brightness-110 active:scale-[0.98] transition-transform cursor-pointer"
          >
            <HeronAvatar pose="wave-hello" size="xs" />
            <span>{copy.heron.title}</span>
          </button>
        </div>

        {/* Bottom Student Account Card */}
        <div className="space-y-2.5 pt-4 border-t border-slate-200/80 dark:border-white/10">
          <button
            type="button"
            onClick={() => onSelectTab('profile')}
            className="flex w-full items-center gap-3 rounded-2xl p-2 text-left hover:bg-slate-100/80 dark:hover:bg-white/6 transition-colors cursor-pointer"
          >
            {photoURL ? (
              <img
                src={photoURL}
                alt={studentName}
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-xl object-cover border border-slate-200 dark:border-white/15"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-500/20 text-xs font-extrabold text-[#1D4ED8] dark:text-[#FACC15]">
                {(studentName || 'MH').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                  {studentName}
                </p>
                {isUmakAccount && (
                  <SealCheck
                    size={15}
                    weight="fill"
                    className="shrink-0 text-emerald-600 dark:text-emerald-400"
                    aria-label="UMak Google Verified"
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {email || studentNumber || 'Offline Companion'}
              </p>
            </div>
          </button>

          {authMode !== 'firebase' && (
            <button
              type="button"
              disabled={isSigningIn}
              onClick={onGoogleSignIn}
              className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-400/25 px-3 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition-colors cursor-pointer disabled:opacity-50"
            >
              <SignIn size={15} weight="duotone" aria-hidden="true" />
              <span>{isSigningIn ? 'Connecting...' : 'Sign in with UMak Google'}</span>
            </button>
          )}

          <p className="px-2 pt-1 text-[10.5px] font-medium text-slate-400 dark:text-slate-500">
            Created by <span className="font-bold text-slate-600 dark:text-slate-300">SHIRO</span>
          </p>
        </div>
      </aside>
    );
  }
);

DesktopSidebar.displayName = 'DesktopSidebar';
