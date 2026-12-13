import React from 'react';
import { motion } from 'motion/react';
import {
  Buildings,
  House,
  Newspaper,
  SquaresFour,
  UserCircle,
  type IconProps,
} from '@phosphor-icons/react';
import { COPY, type Language } from '../data/i18n';
import type { TabKey } from '../lib/store';

interface BottomTabBarProps {
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  language: Language;
}

const TAB_ITEMS: Array<{
  key: TabKey;
  icon: React.ComponentType<IconProps>;
}> = [
  { key: 'home', icon: House },
  { key: 'services', icon: SquaresFour },
  { key: 'campus', icon: Buildings },
  { key: 'news', icon: Newspaper },
  { key: 'profile', icon: UserCircle },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = React.memo(
  ({ activeTab, onSelectTab, language }) => {
    const labels = COPY[language].tabs;

    return (
      <div className="lg:hidden pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-[calc(0.65rem+env(safe-area-inset-bottom,0px))]">
        <nav
          aria-label="Primary navigation"
          className="pointer-events-auto grid w-full max-w-lg grid-cols-5 items-center rounded-[26px] bg-white/92 dark:bg-[#0B1733]/94 backdrop-blur-md border border-slate-200/80 dark:border-white/12 p-1.5 shadow-[0_10px_28px_-10px_rgba(11,31,75,0.28)] transform-gpu"
        >
          {TAB_ITEMS.map(({ key, icon: Icon }) => {
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={labels[key]}
                onClick={() => onSelectTab(key)}
                className={`relative flex min-h-[50px] flex-col items-center justify-center rounded-[20px] px-1 py-1.5 transition-colors active:scale-[0.95] cursor-pointer ${
                  isActive
                    ? 'text-[#1D4ED8] dark:text-[#FACC15]'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {isActive && (
                  <motion.span
                    layoutId="active-tab-pill"
                    transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                    className="absolute inset-0 rounded-[20px] bg-blue-50 dark:bg-[#1D4ED8]/28 border border-blue-200/60 dark:border-blue-400/20"
                  />
                )}
                <Icon
                  size={22}
                  weight={isActive ? 'duotone' : 'regular'}
                  className="relative z-10"
                  aria-hidden="true"
                />
                <span className="relative z-10 mt-0.5 text-[10px] font-semibold tracking-tight leading-none whitespace-nowrap">
                  {labels[key]}
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    );
  }
);

BottomTabBar.displayName = 'BottomTabBar';
