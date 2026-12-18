import React, { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Buildings,
  FileArrowDown,
  FileText,
  GraduationCap,
  MagnifyingGlass,
  Newspaper,
  X,
} from '@phosphor-icons/react';
import {
  CAMPUS_OFFICES,
  CAMPUS_UNITS,
  type CampusOffice,
  type CampusUnit,
} from '../data/campus';
import { UMAK_DOWNLOADABLE_FORMS, type UmakDownloadableForm } from '../data/forms';
import { UMAK_LINKS, type UmakLink } from '../data/links';
import type { NewsItem } from '../data/news';
import { searchGlobalResources, type GlobalSearchResult } from '../lib/umakLogic';
import { CollegeLogoBadge } from './CollegeLogoBadge';
import { HeronMascot } from './HeronMascot';

interface GlobalSearchModalProps {
  open: boolean;
  onClose: () => void;
  newsItems: NewsItem[];
  onSelectLink: (link: UmakLink) => void;
  onSelectForm?: (form: UmakDownloadableForm) => void;
  onSelectUnit: (unit: CampusUnit) => void;
  onOpenOffice: (office: CampusOffice) => void;
}

export const GlobalSearchModal: React.FC<GlobalSearchModalProps> = ({
  open,
  onClose,
  newsItems,
  onSelectLink,
  onSelectForm,
  onSelectUnit,
  onOpenOffice,
}) => {
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    const timer = window.setTimeout(() => inputRef.current?.focus(), 60);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (open) onClose();
      } else if (e.key === 'Escape' && open) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const results = useMemo(() => {
    return searchGlobalResources(deferredQuery, {
      links: UMAK_LINKS,
      units: CAMPUS_UNITS,
      offices: CAMPUS_OFFICES,
      news: newsItems,
      forms: UMAK_DOWNLOADABLE_FORMS,
    }).slice(0, 20);
  }, [deferredQuery, newsItems]);

  const handleSelect = (item: GlobalSearchResult) => {
    if (item.type === 'form') {
      const form = UMAK_DOWNLOADABLE_FORMS.find((f) => f.id === item.refId);
      if (form) {
        onClose();
        onSelectForm?.(form);
      }
      return;
    }
    if (item.type === 'service') {
      const link = UMAK_LINKS.find((l) => l.id === item.refId);
      if (link) {
        onClose();
        onSelectLink(link);
      }
      return;
    }
    if (item.type === 'college') {
      const unit = CAMPUS_UNITS.find((u) => u.id === item.refId);
      if (unit) {
        onClose();
        onSelectUnit(unit);
      }
      return;
    }
    if (item.type === 'office') {
      const office = CAMPUS_OFFICES.find((o) => o.id === item.refId);
      if (office) {
        onClose();
        onOpenOffice(office);
      }
      return;
    }
  };

  const renderIcon = (type: GlobalSearchResult['type']) => {
    switch (type) {
      case 'form':
        return <FileArrowDown className="h-4.5 w-4.5 text-rose-600 dark:text-rose-300" weight="duotone" aria-hidden="true" />;
      case 'service':
        return <FileText className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-blue-300" weight="duotone" aria-hidden="true" />;
      case 'college':
        return <GraduationCap className="h-4.5 w-4.5 text-amber-700 dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />;
      case 'office':
        return <Buildings className="h-4.5 w-4.5 text-indigo-600 dark:text-indigo-300" weight="duotone" aria-hidden="true" />;
      case 'news':
        return <Newspaper className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-300" weight="duotone" aria-hidden="true" />;
    }
  };

  const modalContent = (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-start justify-center px-3 pt-[calc(1rem+env(safe-area-inset-top,0px))] sm:pt-16"
          role="dialog"
          aria-modal="true"
          aria-label="Global search"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#060E21]/68"
          />

          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex w-full max-w-2xl max-h-[82dvh] flex-col overflow-hidden rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/12 shadow-2xl transform-gpu"
          >
            {/* Input Row */}
            <div className="flex items-center gap-3 border-b border-slate-100 dark:border-white/10 px-4 py-3">
              <MagnifyingGlass className="h-5 w-5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
              <label htmlFor="umak-global-search-input" className="sr-only">
                Search UMak services, colleges, offices, forms, and news
              </label>
              <input
                ref={inputRef}
                id="umak-global-search-input"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search OLEA, CLP-QF-06, LOA, INC, Medical forms, colleges..."
                className="w-full min-h-[44px] bg-transparent text-sm sm:text-base text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={onClose}
                aria-label="Close search"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/15"
              >
                <X className="h-4 w-4" weight="bold" aria-hidden="true" />
              </button>
            </div>

            {/* Quick suggestions when empty */}
            {!query.trim() && (
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-white/10 px-4 py-2.5">
                <span className="text-xs text-slate-500 dark:text-slate-400">Popular:</span>
                {['OLEA', 'CLP-QF-06', 'LOA', 'Medical', 'Scan to Pay', 'OLROG', 'Registrar'].map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="min-h-[32px] rounded-xl bg-slate-100 dark:bg-white/10 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-blue-50 hover:text-[#1D4ED8] dark:hover:bg-blue-500/20 dark:hover:text-[#FACC15] transition cursor-pointer"
                  >
                    {term}
                  </button>
                ))}
              </div>
            )}

            {/* Results */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-2">
              {results.length === 0 ? (
                <div className="px-6 py-10 text-center">
                  <HeronMascot
                    pose="searching-magnifying-glass"
                    decorative
                    className="mx-auto h-28 w-28 mb-2"
                  />
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    No matching UMak resources
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Try searching for &ldquo;OLEA&rdquo;, &ldquo;Accounting&rdquo;, &ldquo;HSU&rdquo;, or ask Heron directly.
                  </p>
                </div>
              ) : (
                <ul className="space-y-1">
                  {results.map((item) => (
                    <li key={item.id}>
                      {item.type === 'news' && item.url ? (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={onClose}
                          className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left hover:bg-slate-100/90 dark:hover:bg-white/10 active:scale-[0.99] transition cursor-pointer"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10">
                              {renderIcon(item.type)}
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                {item.badge} · {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSelect(item)}
                          className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 text-left hover:bg-slate-100/90 dark:hover:bg-white/10 active:scale-[0.99] transition cursor-pointer"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {(() => {
                              if (item.type === 'college') {
                                const unit = CAMPUS_UNITS.find((u) => u.id === item.refId);
                                if (unit?.logoUrl) {
                                  return (
                                    <CollegeLogoBadge
                                      acronym={unit.acronym}
                                      name={unit.name}
                                      logoUrl={unit.logoUrl}
                                      size="sm"
                                      className="mt-0.5"
                                    />
                                  );
                                }
                              }
                              return (
                                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10">
                                  {renderIcon(item.type)}
                                </div>
                              );
                            })()}
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                                {item.title}
                              </p>
                              <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                                {item.badge} · {item.subtitle}
                              </p>
                            </div>
                          </div>
                          <ArrowUpRight
                            className="h-4 w-4 shrink-0 text-slate-400"
                            aria-hidden="true"
                          />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(modalContent, document.body);
};
