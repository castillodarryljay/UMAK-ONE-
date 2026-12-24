import React from 'react';
import { motion } from 'motion/react';
import {
  Buildings,
  CalendarBlank,
  House,
  Newspaper,
  SquaresFour,
  type IconProps,
} from '@phosphor-icons/react';
import { COPY, type Language } from '../data/i18n';
import type { TabKey } from '../lib/store';

interface BottomTabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  language: Language;
}

type MobileTabKey = Exclude<TabKey, 'admin' | 'profile'>;

const TAB_ITEMS: Array<{
  key: MobileTabKey;
  icon: React.ComponentType<IconProps>;
  shortLabel?: string;
}> = [
  { key: 'home', icon: House },
  { key: 'academics', icon: CalendarBlank, shortLabel: 'Schedule' },
  { key: 'services', icon: SquaresFour },
  { key: 'campus', icon: Buildings },
  { key: 'news', icon: Newspaper },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = React.memo(
  ({ activeTab, onSelectTab, language }) => {
    const labels = COPY[language].tabs;

    return (
      <div className="lg:hidden pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center bg-gradient-to-t from-slate-50 via-slate-50/92 to-transparent dark:from-[#060E21] dark:via-[#060E21]/92 dark:to-transparent px-3 pt-3 pb-[calc(0.6rem+env(safe-area-inset-bottom,0px))]">
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto w-full max-w-md rounded-[26px] bg-white/95 dark:bg-[#0B1733]/96 backdrop-blur-md border border-slate-200/85 dark:border-white/12 p-1 shadow-[0_12px_30px_-10px_rgba(11,31,75,0.28)] transform-gpu"
        >
          <div role="tablist" aria-label="App sections" className="grid w-full grid-cols-5 items-center">
          {TAB_ITEMS.map(({ key, icon: Icon, shortLabel }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={labels[key]}
                onClick={() => onSelectTab(key)}
                className={`relative flex min-h-[52px] flex-col items-center justify-center rounded-[21px] px-1 py-1.5 transition-colors duration-150 active:scale-[0.94] cursor-pointer ${
                  isActive
                    ? 'text-[#1D4ED8] dark:text-[#FACC15]'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="mobile-tab-indicator"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-[21px] bg-blue-50 dark:bg-[#1D4ED8]/30 border border-blue-200/70 dark:border-blue-400/25"
                  />
                )}
                <Icon
                  size={22}
                  weight={isActive ? 'duotone' : 'regular'}
                  className="relative z-10"
                  aria-hidden="true"
                />
                <span className="relative z-10 mt-0.5 text-[10.5px] font-semibold tracking-tight leading-none whitespace-nowrap">
                  {shortLabel ?? labels[key]}
                </span>
              </button>
            );
          })}
          </div>
        </nav>
      </div>
    );
  }
);

BottomTabBar.displayName = 'BottomTabBar';
