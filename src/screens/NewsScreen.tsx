import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowSquareOut, ArrowsClockwise, WifiSlash } from '@phosphor-icons/react';
import { CollapsingHeader } from '../components/CollapsingHeader';
import { HeronMascot } from '../components/HeronMascot';
import { WeatherAdvisoryCard } from '../components/WeatherAdvisoryCard';
import { COPY } from '../data/i18n';
import { getNewsCategoryMascotPose } from '../data/mascot';
import { NEWS_SOURCES, type NewsCategory, type NewsItem } from '../data/news';
import { useUmakStore } from '../lib/store';
import {
  formatLastSavedTime,
  UMAK_OFFICIAL_FACEBOOK_URL,
  type UmakSiteStatusKind,
} from '../lib/umakSiteHealth';
import { WEATHER_OFFICIAL_SOURCES, type UmakWeatherPayload } from '../lib/umakWeather';

interface NewsScreenProps {
  newsItems: NewsItem[];
  isRefreshing: boolean;
  isOnline: boolean;
  lastSyncedAt?: string | null;
  syncSourceLabel?: string | null;
  siteStatus?: UmakSiteStatusKind;
  weather?: UmakWeatherPayload | null;
  isLoadingWeather?: boolean;
  isRefreshingWeather?: boolean;
  requestedFilter?: NewsCategory | null;
  onRequestedFilterConsumed?: () => void;
  onOpenHeron?: () => void;
  onOpenProfile?: () => void;
  onRefreshWeather?: () => Promise<unknown>;
  onRefresh: () => Promise<void>;
}

const NEWS_FILTERS: NewsCategory[] = [
  'All',
  'Weather',
  'Announcements',
  'Admissions',
  'Academic',
  'Campus Life',
];

function formatSyncTime(iso?: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}

export const NewsScreen: React.FC<NewsScreenProps> = ({
  newsItems,
  isRefreshing,
  isOnline,
  lastSyncedAt = null,
  syncSourceLabel = null,
  siteStatus = 'online',
  weather = null,
  isLoadingWeather = false,
  isRefreshingWeather = false,
  requestedFilter = null,
  onRequestedFilterConsumed,
  onOpenHeron,
  onOpenProfile,
  onRefreshWeather,
  onRefresh,
}) => {
  const language = useUmakStore((s) => s.language);
  const [selectedFilter, setSelectedFilter] = useState<NewsCategory>('All');
  const [pullDistance, setPullDistance] = useState(0);
  const startYRef = useRef<number | null>(null);

  const t = COPY[language].news;

  useEffect(() => {
    if (!requestedFilter) return;
    setSelectedFilter(requestedFilter);
    onRequestedFilterConsumed?.();
  }, [requestedFilter, onRequestedFilterConsumed]);

  const weatherNewsItems = useMemo<NewsItem[]>(() => {
    if (!weather?.advisories?.length) return [];
    return weather.advisories.map((item) => ({
      id: item.id,
      title: item.title,
      summary: item.summary,
      category: 'Weather',
      date: item.date,
      readTime: item.severity === 'danger' ? 'Alert' : 'Advisory',
      sourceLabel: item.sourceLabel,
      url: item.url,
    }));
  }, [weather]);

  const combinedNews = useMemo(() => {
    if (weatherNewsItems.length === 0) return newsItems;
    // Keep campus announcements first for "All", then surface live weather advisories
    return [...newsItems, ...weatherNewsItems];
  }, [newsItems, weatherNewsItems]);

  const filteredNews = useMemo(() => {
    if (selectedFilter === 'All') return combinedNews;
    if (selectedFilter === 'Weather') return weatherNewsItems;
    return newsItems.filter((item) => item.category === selectedFilter);
  }, [combinedNews, newsItems, selectedFilter, weatherNewsItems]);

  const featuredItem = filteredNews[0];
  const listItems = filteredNews.slice(1);
  const showWeatherPanel = selectedFilter === 'All' || selectedFilter === 'Weather';
  const isBusyRefreshing = isRefreshing || isRefreshingWeather;

  const handleTouchStart = (e: React.TouchEvent) => {
    if (window.scrollY <= 4) {
      startYRef.current = e.touches[0].clientY;
    } else {
      startYRef.current = null;
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (startYRef.current === null) return;
    const delta = e.touches[0].clientY - startYRef.current;
    if (delta > 0 && delta < 110) {
      setPullDistance(delta);
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 58 && !isRefreshing) {
      void onRefresh();
    }
    setPullDistance(0);
    startYRef.current = null;
  };

  return (
    <div
      className="pb-32 lg:pb-12"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <CollapsingHeader
        title={t.title}
        subtitle={t.subtitle}
        onOpenHeron={onOpenHeron}
        onOpenProfile={onOpenProfile}
        rightAction={
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isBusyRefreshing}
            aria-label="Refresh news and weather advisories"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 px-3 sm:px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-100 shadow-xs active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
          >
            <ArrowsClockwise
              className={`h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15] ${
                isBusyRefreshing ? 'animate-spin' : ''
              }`}
              weight="bold"
              aria-hidden="true"
            />
            <span className="hidden sm:inline">{t.refresh}</span>
          </button>
        }
      />

      {/* Pull-to-refresh gesture hint */}
      {pullDistance > 16 && (
        <div
          className="mx-auto max-w-7xl px-4 pb-2 flex items-center justify-center gap-2 text-xs font-medium text-[#1D4ED8] dark:text-[#FACC15]"
          style={{ opacity: Math.min(1, pullDistance / 64) }}
        >
          <ArrowsClockwise className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
          <span>{pullDistance >= 58 ? 'Release to refresh' : 'Pull down to refresh'}</span>
        </div>
      )}

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-5">
        {!isOnline && (
          <div className="flex items-center gap-2.5 rounded-2xl bg-amber-50 dark:bg-amber-400/15 border border-amber-200 dark:border-amber-400/25 px-4 py-3 text-xs font-medium text-amber-900 dark:text-[#FEF08A]">
            <WifiSlash className="h-4 w-4 shrink-0" weight="bold" aria-hidden="true" />
            <span>{t.cachedNotice}</span>
          </div>
        )}

        {/* Filter Chips */}
        <div
          role="tablist"
          aria-label="Filter news by category"
          className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1"
        >
          {NEWS_FILTERS.map((cat) => {
            const active = selectedFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedFilter(cat)}
                className={`relative min-h-[42px] shrink-0 rounded-2xl px-4 text-xs font-semibold whitespace-nowrap transition-colors active:scale-[0.97] cursor-pointer ${
                  active
                    ? 'text-white'
                    : 'bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-300 hover:border-[#1D4ED8]/40'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="news-filter-pill"
                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                    aria-hidden="true"
                    className="absolute inset-0 rounded-2xl bg-[#1D4ED8] shadow-sm"
                  />
                )}
                <span className="relative z-10">{cat}</span>
              </button>
            );
          })}
        </div>

        {/* Live UMak Campus Weather & Heat Index Card (single unified header Refresh avoids duplicate buttons) */}
        {showWeatherPanel && (
          <WeatherAdvisoryCard
            weather={weather}
            isLoading={isLoadingWeather}
            isRefreshing={isRefreshingWeather}
            isOnline={isOnline}
            language={language}
            variant="full"
            onRefresh={
              !weather
                ? () => {
                    if (onRefreshWeather) {
                      void onRefreshWeather();
                    } else {
                      void onRefresh();
                    }
                  }
                : undefined
            }
          />
        )}

        {/* Skeleton Loader while Refreshing */}
        {isRefreshing ? (
          <div className="space-y-4" aria-busy="true" aria-label="Loading latest advisories">
            <div className="h-52 rounded-3xl bg-slate-200/80 dark:bg-white/10 animate-pulse" />
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  className="h-32 rounded-3xl bg-slate-200/70 dark:bg-white/8 animate-pulse"
                />
              ))}
            </div>
          </div>
        ) : filteredNews.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/10 p-8 sm:p-10 text-center">
            <HeronMascot
              pose={selectedFilter === 'Weather' ? 'rainy-day-umbrella' : 'surprised-shocked'}
              decorative
              className="mx-auto h-28 w-28 mb-2"
            />
            <p className="text-sm font-semibold text-slate-900 dark:text-white">
              {selectedFilter === 'Weather'
                ? 'No major Metro Manila weather bulletins right now'
                : `No advisories in ${selectedFilter}`}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {selectedFilter === 'Weather'
                ? 'Live campus conditions are shown above. You can also check PAGASA directly.'
                : 'Try switching back to all updates.'}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
              {selectedFilter === 'Weather' && (
                <a
                  href={WEATHER_OFFICIAL_SOURCES.pagasa}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF] transition"
                >
                  <span>Open PAGASA</span>
                  <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelectedFilter('All')}
                className="min-h-[40px] rounded-xl bg-blue-50 dark:bg-blue-500/20 px-4 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 cursor-pointer"
              >
                Show all news
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Featured Card */}
            {featuredItem && (
              <a
                href={featuredItem.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-4 rounded-3xl p-5 sm:p-6 text-white shadow-lg border border-white/10 hover:brightness-105 active:scale-[0.99] transition"
                style={{
                  background:
                    'radial-gradient(circle at 86% 14%, rgba(250, 204, 21, 0.28), transparent 42%), linear-gradient(135deg, #0B1F4B 0%, #17388A 55%, #1D4ED8 100%)',
                }}
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#FEF08A]">
                    Featured · {featuredItem.category} · {featuredItem.date} · {featuredItem.readTime}
                  </p>
                  <h2 className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight leading-snug text-balance">
                    {featuredItem.title}
                  </h2>
                  <p className="mt-2.5 text-sm text-blue-100/90 leading-relaxed max-w-3xl">
                    {featuredItem.summary}
                  </p>
                  <div className="mt-5 inline-flex items-center gap-1.5 text-xs font-bold text-[#FACC15]">
                    <span>{t.readOfficial}</span>
                    <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                  </div>
                </div>
                <HeronMascot
                  pose={getNewsCategoryMascotPose(selectedFilter)}
                  eager
                  className="hidden sm:block h-32 w-28 md:h-36 md:w-32 shrink-0 drop-shadow-[0_14px_24px_rgba(6,14,33,0.45)]"
                />
              </a>
            )}

            {/* List Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {listItems.map((item) => (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col justify-between rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs hover:-translate-y-0.5 hover:border-[#1D4ED8]/45 dark:hover:border-[#FACC15]/40 active:scale-[0.985] transition duration-150"
                >
                  <div>
                    <p className="text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15]">
                      {item.category} · {item.date} · {item.readTime}
                    </p>
                    <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between pt-3 border-t border-slate-100 dark:border-white/8 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>{item.sourceLabel}</span>
                    <ArrowSquareOut
                      className="h-4 w-4 text-[#1D4ED8] dark:text-blue-300"
                      weight="bold"
                      aria-hidden="true"
                    />
                  </div>
                </a>
              ))}
            </div>
          </>
        )}

        {/* Official Sources Strip */}
        <section className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              Official UMak Website Sync
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isOnline && siteStatus === 'maintenance'
                ? `umak.edu.ph is under maintenance — showing saved advisories from ${formatLastSavedTime(lastSyncedAt)}. Auto-checking in the background.`
                : isOnline && formatSyncTime(lastSyncedAt)
                ? `Auto-synced from ${syncSourceLabel || 'umak.edu.ph'} · Updated ${formatSyncTime(lastSyncedAt)}`
                : 'Auto-updates from umak.edu.ph whenever you are online.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {siteStatus === 'maintenance' && (
              <a
                href={UMAK_OFFICIAL_FACEBOOK_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#1D4ED8] text-white px-3.5 text-xs font-semibold hover:bg-[#1E40AF] transition"
              >
                <span>UMak Official Facebook</span>
                <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
              </a>
            )}
            <a
              href={NEWS_SOURCES.officialHome}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/10 px-3.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 transition"
            >
              <span>umak.edu.ph</span>
              <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            </a>
            <a
              href={NEWS_SOURCES.announcements}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 px-3.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-100 transition"
            >
              <span>Announcements</span>
              <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            </a>
            <a
              href={NEWS_SOURCES.admissionsAdvisories}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-400/15 px-3.5 text-xs font-semibold text-amber-800 dark:text-[#FACC15] hover:bg-amber-100 transition"
            >
              <span>Admissions Advisories</span>
              <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            </a>
          </div>
        </section>
      </main>
    </div>
  );
};

export default NewsScreen;
