import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useShallow } from 'zustand/react/shallow';
import {
  Clock,
  CloudWarning,
  MagnifyingGlass,
  ShieldCheck,
  Star,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import { CollapsingHeader } from '../components/CollapsingHeader';
import { FormsHubPanel } from '../components/FormsHubPanel';
import { HeronMascot } from '../components/HeronMascot';
import { ServiceIconTile } from '../components/ServiceIcon';
import { COPY } from '../data/i18n';
import {
  SERVICE_CATEGORIES,
  UMAK_LINKS,
  type ServiceCategory,
  type UmakLink,
} from '../data/links';
import { useUmakStore } from '../lib/store';
import { isUmakHostedUrl, type UmakSiteStatusKind } from '../lib/umakSiteHealth';

interface ServicesScreenProps {
  onSelectLink: (link: UmakLink) => void;
  onOpenSearch: () => void;
  onOpenHeron?: () => void;
  onOpenProfile?: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
  onToggleFavorite?: (id: string) => void;
  onGoogleSignIn?: () => void;
  requestedCategory?: ServiceCategory | null;
  requestedFilter?: string | null;
  onRequestConsumed?: () => void;
  siteStatus?: UmakSiteStatusKind;
  formsRefreshVersion?: number;
}

export const ServicesScreen: React.FC<ServicesScreenProps> = ({
  onSelectLink,
  onOpenSearch,
  onOpenHeron,
  onOpenProfile,
  onToast,
  onToggleFavorite,
  onGoogleSignIn,
  requestedCategory,
  requestedFilter,
  onRequestConsumed,
  siteStatus = 'online',
  formsRefreshVersion = 0,
}) => {
  const {
    favorites,
    toggleFavorite,
    language,
    authMode,
    studentName,
    studentNumber,
    college,
    program,
    email,
  } = useUmakStore(
    useShallow((s) => ({
      favorites: s.favorites,
      toggleFavorite: s.toggleFavorite,
      language: s.language,
      authMode: s.authMode,
      studentName: s.studentName,
      studentNumber: s.studentNumber,
      college: s.college,
      program: s.program,
      email: s.email,
    }))
  );
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory>(
    requestedCategory ?? 'Student Portals'
  );
  const [localFilter, setLocalFilter] = useState(requestedFilter ?? '');
  const deferredFilter = useDeferredValue(localFilter);

  useEffect(() => {
    if (!requestedCategory && requestedFilter == null) return;
    if (requestedCategory) {
      setSelectedCategory(requestedCategory);
    }
    if (requestedFilter != null) {
      setLocalFilter(requestedFilter);
    }
    onRequestConsumed?.();
  }, [requestedCategory, requestedFilter, onRequestConsumed]);

  const t = COPY[language].services;
  const m = COPY[language].maintenance;

  const filteredLinks = useMemo(() => {
    const q = deferredFilter.trim().toLowerCase();
    return UMAK_LINKS.filter((item) => {
      if (item.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [selectedCategory, deferredFilter]);

  return (
    <div className="pb-32 lg:pb-12">
      <CollapsingHeader
        title={t.title}
        subtitle={t.subtitle}
        onOpenHeron={onOpenHeron}
        onOpenProfile={onOpenProfile}
        rightAction={
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Global search"
            className="lg:hidden flex h-11 w-11 items-center justify-center rounded-2xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 shadow-xs active:scale-[0.97] transition cursor-pointer"
          >
            <MagnifyingGlass className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
          </button>
        }
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        {/* Segmented Control */}
        <div
          role="tablist"
          aria-label="Service categories"
          className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-2xl bg-slate-200/75 dark:bg-white/8 p-1.5"
        >
          {SERVICE_CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`relative min-h-[42px] shrink-0 flex-1 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'text-[#0B1F4B] dark:text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="services-category-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-xl bg-white dark:bg-[#1D4ED8] shadow-xs"
                  />
                )}
                <span className="relative z-10">{category}</span>
              </button>
            );
          })}
        </div>

        {/* Inline Category Filter */}
        <div className="relative">
          <MagnifyingGlass
            className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
            weight="bold"
            aria-hidden="true"
          />
          <label htmlFor="services-filter-input" className="sr-only">
            Filter {selectedCategory}
          </label>
          <input
            id="services-filter-input"
            type="search"
            value={localFilter}
            onChange={(e) => setLocalFilter(e.target.value)}
            placeholder={
              selectedCategory === 'Forms'
                ? 'Search forms by code or title (e.g. CLP-QF-06, LOA, INC, Medical, MOA)...'
                : `Filter ${selectedCategory.toLowerCase()}...`
            }
            className="w-full min-h-[46px] rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 pl-11 pr-11 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
          />
          {localFilter && (
            <button
              type="button"
              onClick={() => setLocalFilter('')}
              aria-label="Clear services filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/20 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Dedicated UMak Downloadable Forms Hub (Clinic, Registrar, Accounting & CLP Internship) */}
        {selectedCategory === 'Forms' ? (
          <FormsHubPanel
            searchQuery={deferredFilter}
            authMode={authMode}
            onGoogleSignIn={onGoogleSignIn}
            studentIdentity={{
              studentName: studentName || 'UMak Member',
              studentNumber: studentNumber || '',
              college: college || '',
              program: program || '',
              email,
            }}
            onToast={onToast}
            onResetSearch={() => setLocalFilter('')}
            siteStatus={siteStatus}
            formsRefreshVersion={formsRefreshVersion}
          />
        ) : filteredLinks.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-8 sm:p-10 text-center">
            <HeronMascot
              pose="searching-magnifying-glass"
              decorative
              className="mx-auto h-28 w-28 mb-2"
            />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              No matching items in {selectedCategory}
            </p>
            <button
              type="button"
              onClick={() => setLocalFilter('')}
              className="mt-3 min-h-[40px] rounded-xl bg-blue-50 dark:bg-blue-500/20 px-4 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 cursor-pointer"
            >
              Reset filter
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredLinks.map((link) => {
              const isFav = favorites.includes(link.id);
              const isPortalMaintenance =
                siteStatus === 'maintenance' && isUmakHostedUrl(link.url);
              return (
                <div
                  key={link.id}
                  data-testid={`service-card-${link.id}`}
                  className="content-auto group relative flex flex-col justify-between rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs hover:-translate-y-0.5 hover:border-[#1D4ED8]/45 dark:hover:border-[#FACC15]/40 transition duration-150"
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectLink(link)}
                      className="flex flex-1 items-start gap-3.5 text-left min-w-0 active:scale-[0.985] transition cursor-pointer"
                    >
                      <ServiceIconTile name={link.icon} category={link.category} size="md" />
                      <div className="min-w-0 flex-1 pt-0.5">
                        <h2 className="text-sm font-bold text-slate-900 dark:text-white leading-snug group-hover:text-[#1D4ED8] dark:group-hover:text-[#FACC15] transition-colors">
                          {link.title}
                        </h2>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                          {link.description}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        (onToggleFavorite ?? toggleFavorite)(link.id);
                        onToast(
                          isFav
                            ? `Removed ${link.title} from favorites`
                            : `Pinned ${link.title} to favorites`,
                          'success'
                        );
                      }}
                      aria-label={
                        isFav
                          ? `Remove ${link.title} from favorites`
                          : `Save ${link.title} to favorites`
                      }
                      aria-pressed={isFav}
                      className={`shrink-0 flex h-11 w-11 items-center justify-center rounded-2xl transition active:scale-[0.94] cursor-pointer ${
                        isFav
                          ? 'bg-amber-50 text-amber-500 dark:bg-amber-400/20 dark:text-[#FACC15]'
                          : 'text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10 hover:text-amber-500'
                      }`}
                    >
                      <Star
                        className="h-5 w-5"
                        weight={isFav ? 'fill' : 'regular'}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  {/* Card Footer Row */}
                  <div className="mt-3.5 flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-white/8">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap">
                      {isPortalMaintenance ? (
                        <span
                          data-testid={`service-maintenance-status-${link.id}`}
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 dark:text-[#FACC15] truncate"
                        >
                          <CloudWarning className="h-3.5 w-3.5 shrink-0" weight="duotone" aria-hidden="true" />
                          <span className="truncate">{m.portalStatusBadge}</span>
                        </span>
                      ) : (
                        <>
                          {!link.verified && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-[#FACC15] shrink-0">
                              <WarningCircle className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                              <span>{t.verify}</span>
                            </span>
                          )}

                          {link.requiresUmakAccount ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300 truncate">
                              <ShieldCheck className="h-3.5 w-3.5 shrink-0" weight="duotone" aria-hidden="true" />
                              <span className="truncate">
                                {link.authType === 'umak-google' ? 'UMak Google' : 'Student Login'}
                              </span>
                            </span>
                          ) : link.hours ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              <Clock className="h-3.5 w-3.5 shrink-0" weight="duotone" aria-hidden="true" />
                              <span className="truncate">{link.hours}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
                              Official UMak Portal
                            </span>
                          )}
                        </>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectLink(link)}
                      className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-blue-500/15 transition whitespace-nowrap cursor-pointer"
                    >
                      {isPortalMaintenance ? 'Alternatives' : 'Details'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
};

export default ServicesScreen;
