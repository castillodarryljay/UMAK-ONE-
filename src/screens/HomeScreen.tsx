import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useShallow } from 'zustand/react/shallow';
import {
  ArrowSquareOut,
  Bell,
  CaretRight,
  CloudWarning,
  MagnifyingGlass,
  SealCheck,
  ShieldCheck,
  SignIn,
} from '@phosphor-icons/react';
import { DigitalIdCard } from '../components/DigitalIdCard';
import { HeronAvatar, HeronMascot } from '../components/HeronMascot';
import { InstallCard } from '../components/InstallCard';
import { NotificationSheet } from '../components/NotificationSheet';
import { HeronBadgeSvg, ServiceIconTile } from '../components/ServiceIcon';
import { NextClassCard } from '../components/NextClassCard';
import { VirtualIdScannerSheet } from '../components/VirtualIdScannerSheet';
import { WeatherAdvisoryCard } from '../components/WeatherAdvisoryCard';
import { COPY } from '../data/i18n';
import { getLinkById, type UmakLink } from '../data/links';
import { getGreetingMascotPose } from '../data/mascot';
import type { AppNotification, NewsItem } from '../data/news';
import { useScanToPayStatus } from '../hooks/useScanToPayStatus';
import type { AcademicCourse } from '../lib/academics';
import { useUmakStore, type TabKey } from '../lib/store';
import { getTimeGreeting } from '../lib/umakLogic';
import { isUmakHostedUrl, type UmakSiteStatusKind } from '../lib/umakSiteHealth';
import type { UmakWeatherPayload } from '../lib/umakWeather';

interface HomeScreenProps {
  newsItems: NewsItem[];
  onOpenSearch: () => void;
  onOpenHeron?: () => void;
  onSelectLink: (link: UmakLink) => void;
  onNavigateTab: (tab: TabKey) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
  onGoogleSignIn?: () => void;
  isSigningIn?: boolean;
  onClearRecents?: () => void;
  onIdentityChanged?: () => void | Promise<void>;
  onClearDigitalIdCloud?: () => void | Promise<void>;
  onOpenFormsHub?: () => void;
  isAdmin?: boolean;
  siteStatus?: UmakSiteStatusKind;
  weather?: UmakWeatherPayload | null;
  isLoadingWeather?: boolean;
  isOnline?: boolean;
  onOpenWeather?: () => void;
  academicCourses?: AcademicCourse[];
}

const QUICK_ACTION_IDS: Array<{ id: string; shortLabel: string; isFormsHub?: boolean }> = [
  { id: 'olea', shortLabel: 'Enrollment' },
  { id: 'olrog', shortLabel: 'Grades' },
  { id: 'scantopay', shortLabel: 'Scan to Pay' },
  { id: 'virtual-id', shortLabel: 'Virtual ID' },
  { id: 'tbl-hub', shortLabel: 'TBL Hub' },
  { id: 'handbook-portal', shortLabel: 'Handbook' },
  { id: 'academic-calendar', shortLabel: 'Calendar' },
  { id: 'form-medical', shortLabel: 'Forms', isFormsHub: true },
];

export const HomeScreen: React.FC<HomeScreenProps> = ({
  newsItems,
  onOpenSearch,
  onOpenHeron,
  onSelectLink,
  onNavigateTab,
  onToast,
  onGoogleSignIn,
  isSigningIn = false,
  onClearRecents,
  onIdentityChanged,
  onClearDigitalIdCloud,
  onOpenFormsHub,
  isAdmin = false,
  siteStatus = 'online',
  weather = null,
  isLoadingWeather = false,
  isOnline = true,
  onOpenWeather,
  academicCourses = [],
}) => {
  const {
    studentNumber,
    studentName,
    college,
    program,
    yearLevel,
    email,
    photoURL,
    isUmakAccount,
    authMode,
    customIdFrontImage,
    customPortraitPhoto,
    customCollegeAcronym,
    emergencyContactName,
    emergencyContactAddress,
    emergencyContactPhone,
    customQrPayload,
    usePhotoIdAsFront,
    idDisplayMode,
    language,
    favorites,
    recents,
    notifications,
    setUsePhotoIdAsFront,
    setIdDisplayMode,
    updateStudentProfileLocal,
    markAllNotificationsRead,
    markNotificationRead,
    clearRecents,
  } = useUmakStore(
    useShallow((s) => ({
      studentNumber: s.studentNumber,
      studentName: s.studentName,
      college: s.college,
      program: s.program,
      yearLevel: s.yearLevel,
      email: s.email,
      photoURL: s.photoURL,
      isUmakAccount: s.isUmakAccount,
      authMode: s.authMode,
      customIdFrontImage: s.customIdFrontImage,
      customPortraitPhoto: s.customPortraitPhoto,
      customCollegeAcronym: s.customCollegeAcronym,
      emergencyContactName: s.emergencyContactName,
      emergencyContactAddress: s.emergencyContactAddress,
      emergencyContactPhone: s.emergencyContactPhone,
      customQrPayload: s.customQrPayload,
      usePhotoIdAsFront: s.usePhotoIdAsFront,
      idDisplayMode: s.idDisplayMode,
      language: s.language,
      favorites: s.favorites,
      recents: s.recents,
      notifications: s.notifications,
      setUsePhotoIdAsFront: s.setUsePhotoIdAsFront,
      setIdDisplayMode: s.setIdDisplayMode,
      updateStudentProfileLocal: s.updateStudentProfileLocal,
      markAllNotificationsRead: s.markAllNotificationsRead,
      markNotificationRead: s.markNotificationRead,
      clearRecents: s.clearRecents,
    }))
  );

  const [notifOpen, setNotifOpen] = useState(false);
  const [idStudioOpen, setIdStudioOpen] = useState(false);

  const t = COPY[language].home;
  const currentHour = new Date().getHours();
  const greeting = getTimeGreeting(currentHour, language);
  const greetingPose = getGreetingMascotPose(currentHour);
  const scanStatus = useScanToPayStatus();
  const unreadCount = notifications.filter((n) => n.unread).length;

  const favoriteLinks = useMemo(
    () =>
      favorites
        .map((id) => getLinkById(id))
        .filter((item): item is UmakLink => Boolean(item)),
    [favorites]
  );

  const recentLinks = useMemo(
    () =>
      recents
        .map((id) => getLinkById(id))
        .filter((item): item is UmakLink => Boolean(item)),
    [recents]
  );

  const handleSelectNotification = (notif: AppNotification) => {
    markNotificationRead(notif.id);
    setNotifOpen(false);
    if (notif.linkId) {
      const target = getLinkById(notif.linkId);
      if (target) onSelectLink(target);
      return;
    }
    if (notif.externalUrl) {
      onNavigateTab('news');
    }
  };

  return (
    <div className="pb-32 lg:pb-12">
      {/* Sticky Top App Header (crisp opaque surface — zero mobile backdrop-blur scroll jank) */}
      <header className="sticky top-0 z-30 pt-safe bg-slate-50/97 dark:bg-[#060E21]/97 border-b border-slate-200/75 dark:border-white/10 transform-gpu">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => onNavigateTab('profile')}
            aria-label="Open Profile and Digital ID settings"
            className="flex items-center gap-3 min-w-0 text-left rounded-2xl py-1 pr-2 -ml-1 hover:bg-slate-200/50 dark:hover:bg-white/6 lg:pointer-events-none transition cursor-pointer lg:cursor-default"
          >
            {photoURL ? (
              <img
                src={photoURL}
                alt={studentName || 'Profile'}
                referrerPolicy="no-referrer"
                className="h-10 w-10 shrink-0 rounded-2xl object-cover border border-slate-200 dark:border-white/15 shadow-xs lg:hidden"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0B1F4B] to-[#1D4ED8] text-xs font-extrabold text-[#FACC15] shadow-xs border border-[#FACC15]/30 lg:hidden">
                {(studentName || 'MH').slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-none">
                {greeting}
              </p>
              <div className="mt-0.5 flex items-center gap-1.5">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                  {studentName || 'Makati Heron'}
                </h1>
                {isUmakAccount && (
                  <SealCheck
                    className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                    weight="fill"
                    aria-label="Verified @umak.edu.ph Google account"
                  />
                )}
              </div>
            </div>
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigateTab('admin')}
                aria-label="Open Admin Console"
                className="flex h-11 px-3 items-center justify-center gap-1.5 rounded-2xl bg-amber-50 dark:bg-amber-400/15 border border-amber-300/80 dark:border-amber-400/35 text-amber-900 dark:text-[#FACC15] shadow-xs hover:bg-amber-100 dark:hover:bg-amber-400/25 active:scale-[0.97] transition cursor-pointer"
              >
                <ShieldCheck className="h-4.5 w-4.5 shrink-0" weight="fill" aria-hidden="true" />
                <span className="text-xs font-bold">Admin</span>
              </button>
            )}
            {onOpenHeron && (
              <button
                type="button"
                onClick={onOpenHeron}
                aria-label="Open Ask Heron AI assistant"
                className="lg:hidden flex h-11 w-11 sm:w-auto sm:px-3 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-br from-[#0B1F4B] to-[#1D4ED8] border border-[#FACC15]/45 text-white shadow-xs hover:brightness-110 active:scale-[0.96] transition cursor-pointer"
              >
                <HeronAvatar pose="wave-hello" size="xs" />
                <span className="hidden sm:inline text-xs font-bold whitespace-nowrap">
                  Heron
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="Open global search"
              className="lg:hidden flex h-11 w-11 sm:w-auto sm:px-3.5 items-center justify-center gap-2 rounded-2xl bg-white dark:bg-white/8 border border-slate-200/80 dark:border-white/10 text-slate-600 dark:text-slate-200 shadow-xs hover:border-[#1D4ED8]/40 active:scale-[0.97] transition cursor-pointer"
            >
              <MagnifyingGlass className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
              <span className="hidden sm:inline text-xs font-medium text-slate-500 dark:text-slate-300">
                Search
              </span>
            </button>
            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              aria-label={`Open notification center (${unreadCount} unread)`}
              className="relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white dark:bg-white/8 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 shadow-xs hover:border-[#1D4ED8]/40 active:scale-[0.97] transition cursor-pointer"
            >
              <Bell className="h-5 w-5" weight="duotone" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#1D4ED8] dark:bg-[#FACC15] px-1 text-[10px] font-bold text-white dark:text-[#0B1F4B] tabular-nums">
                  {unreadCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-5">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN (ID Card + Scan to Pay Pill + UMak Google Connect + Install Card) */}
          <div className="xl:col-span-5 space-y-4">
            <DigitalIdCard
              studentNumber={studentNumber ?? 'K12345678'}
              studentName={studentName}
              college={college}
              program={program}
              yearLevel={yearLevel}
              email={email}
              photoURL={photoURL}
              isUmakAccount={isUmakAccount}
              customIdFrontImage={customIdFrontImage}
              customPortraitPhoto={customPortraitPhoto}
              customCollegeAcronym={customCollegeAcronym}
              emergencyContactName={emergencyContactName}
              emergencyContactAddress={emergencyContactAddress}
              emergencyContactPhone={emergencyContactPhone}
              customQrPayload={customQrPayload}
              usePhotoIdAsFront={usePhotoIdAsFront}
              idDisplayMode={idDisplayMode}
              onTogglePhotoMode={() => setUsePhotoIdAsFront(!usePhotoIdAsFront)}
              onChangeDisplayMode={setIdDisplayMode}
              onOpenIdStudio={() => setIdStudioOpen(true)}
              tapToFlipLabel={t.tapToFlip}
              tapToFrontLabel={t.tapToFront}
            />

            {/* Scan to Pay Live Status Pill */}
            <button
              type="button"
              onClick={() => {
                const scanLink = getLinkById('scantopay');
                if (scanLink) onSelectLink(scanLink);
              }}
              aria-label={`${scanStatus.isOpen ? t.scanToPayOpen : t.scanToPayClosed}, ${t.scanToPaySchedule}. Open Scan to Pay details`}
              className="flex w-full min-h-[58px] items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-4 py-3 text-left shadow-xs hover:border-[#1D4ED8]/40 active:scale-[0.985] transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl p-1 ${
                    scanStatus.isOpen
                      ? 'bg-emerald-50 dark:bg-emerald-500/15'
                      : 'bg-amber-50 dark:bg-amber-400/15'
                  }`}
                >
                  <HeronMascot
                    pose={scanStatus.isOpen ? 'scan-qr-phone' : 'coffee-break'}
                    eager
                    decorative
                    className="h-10 w-10"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${
                        scanStatus.isOpen
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                          : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                      }`}
                    >
                      {scanStatus.isOpen ? t.scanToPayOpen : t.scanToPayClosed}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {t.scanToPaySchedule}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 truncate">
                    {scanStatus.manilaTimeLabel} · {scanStatus.detailLabel}
                  </p>
                </div>
              </div>
              <CaretRight className="h-4 w-4 shrink-0 text-slate-400" weight="bold" aria-hidden="true" />
            </button>

            {/* Live UMak Campus Weather & Heat Index Card */}
            <WeatherAdvisoryCard
              weather={weather}
              isLoading={isLoadingWeather}
              isOnline={isOnline}
              language={language}
              variant="compact"
              onOpenWeatherTab={onOpenWeather ?? (() => onNavigateTab('news'))}
            />

            {/* Live Next Class / COR Auto-Schedule Card */}
            <NextClassCard
              courses={academicCourses}
              weather={weather}
              onOpenAcademics={() => onNavigateTab('academics')}
            />

            {/* UMak Google Account Connect Card (Mobile & Tablet only — Desktop uses Sidebar trigger) */}
            {!isUmakAccount && onGoogleSignIn && (
              <div className="lg:hidden rounded-2xl bg-blue-50/90 dark:bg-blue-500/12 border border-blue-200/80 dark:border-blue-400/25 p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white shadow-xs">
                    <ShieldCheck className="h-5 w-5" weight="duotone" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {authMode === 'firebase'
                        ? 'Switch to @umak.edu.ph Google'
                        : 'Connect your UMak Google Account'}
                    </p>
                    <p className="mt-0.5 text-[11.5px] text-slate-600 dark:text-slate-300 leading-snug">
                      Sync favorites across devices & speed up TBL Hub and UMak Gmail sign-in.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isSigningIn}
                  onClick={onGoogleSignIn}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] px-4 text-xs font-semibold text-white hover:bg-[#1E40AF] active:scale-[0.97] transition whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <SignIn className="h-4 w-4" weight="bold" aria-hidden="true" />
                  <span>{isSigningIn ? 'Connecting...' : 'Sign in'}</span>
                </button>
              </div>
            )}

            <InstallCard variant="banner" onToast={onToast} />
          </div>

          {/* RIGHT COLUMN (Quick Actions + Announcements + Favorites + Recents) */}
          <div className="xl:col-span-7 space-y-7 min-w-0">
            {/* Quick Actions 4x2 Grid (2-col on <360px, 4-col on >=360px) */}
            <motion.section
              aria-labelledby="quick-actions-heading"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between mb-3">
                <h2
                  id="quick-actions-heading"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  {t.quickActions}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('services')}
                  className="min-h-[40px] px-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="grid grid-cols-2 min-[360px]:grid-cols-4 gap-2 sm:gap-3">
                {QUICK_ACTION_IDS.map(({ id, shortLabel, isFormsHub }) => {
                  const link = getLinkById(id);
                  if (!link) return null;
                  const isDownPortal =
                    !isFormsHub && siteStatus === 'maintenance' && isUmakHostedUrl(link.url);
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        if (isFormsHub && onOpenFormsHub) {
                          onOpenFormsHub();
                          return;
                        }
                        onSelectLink(link);
                      }}
                      aria-label={
                        isDownPortal
                          ? `${shortLabel} — under maintenance, tap for alternatives`
                          : shortLabel
                      }
                      className="relative flex min-h-[84px] flex-col items-center justify-center gap-1.5 rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-1.5 py-2.5 text-center shadow-xs hover:-translate-y-0.5 hover:border-[#1D4ED8]/45 dark:hover:border-[#FACC15]/45 active:scale-[0.97] transition duration-150 cursor-pointer"
                    >
                      {isDownPortal && (
                        <span
                          title="Under maintenance — tap for alternatives"
                          className="absolute top-1.5 right-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-[#FACC15]"
                        >
                          <CloudWarning className="h-3 w-3" weight="fill" aria-hidden="true" />
                        </span>
                      )}
                      <ServiceIconTile
                        name={isFormsHub ? 'ScrollText' : link.icon}
                        category={isFormsHub ? 'Forms' : link.category}
                        size="sm"
                      />
                      <span className="text-[10.5px] sm:text-[11px] font-semibold tracking-tight text-slate-800 dark:text-slate-200 leading-tight whitespace-nowrap">
                        {shortLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </motion.section>

            {/* Announcements Carousel */}
            <motion.section
              aria-labelledby="announcements-heading"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.04, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between mb-3">
                <h2
                  id="announcements-heading"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  {t.announcements}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('news')}
                  className="min-h-[40px] px-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                >
                  {t.seeAll}
                </button>
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar snap-x snap-mandatory pb-1 -mx-1 px-1">
                {newsItems.slice(0, 4).map((item, idx) => (
                  <a
                    key={item.id}
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`snap-start shrink-0 w-[264px] sm:w-[300px] flex flex-col justify-between rounded-3xl p-4.5 border transition duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${
                      idx === 0
                        ? 'bg-gradient-to-br from-[#0B1F4B] via-[#17388A] to-[#1D4ED8] text-white border-white/10 shadow-md'
                        : 'bg-white dark:bg-[#0B1733] text-slate-900 dark:text-white border-slate-200/80 dark:border-white/10 shadow-xs hover:border-[#1D4ED8]/40'
                    }`}
                  >
                    <div>
                      <p
                        className={`text-[11px] font-semibold ${
                          idx === 0
                            ? 'text-[#FEF08A]'
                            : 'text-[#1D4ED8] dark:text-[#FACC15]'
                        }`}
                      >
                        {item.category} · {item.date}
                      </p>
                      <h3 className="mt-1.5 text-sm font-bold leading-snug line-clamp-2">
                        {item.title}
                      </h3>
                      <p
                        className={`mt-1.5 text-xs leading-relaxed line-clamp-2 ${
                          idx === 0
                            ? 'text-blue-100/90'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {item.summary}
                      </p>
                    </div>
                    <div
                      className={`mt-3 flex items-center gap-1 text-xs font-semibold ${
                        idx === 0
                          ? 'text-[#FACC15]'
                          : 'text-[#1D4ED8] dark:text-blue-300'
                      }`}
                    >
                      <span>{item.sourceLabel}</span>
                      <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                    </div>
                  </a>
                ))}
              </div>
            </motion.section>

            {/* Favorites Row (Carousel on narrow mobile, responsive 2-col grid on sm+ so labels never clip) */}
            <motion.section
              aria-labelledby="favorites-heading"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between mb-3">
                <h2
                  id="favorites-heading"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  {t.favorites}
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab('profile')}
                  className="min-h-[40px] px-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                >
                  Manage
                </button>
              </div>
              {favoriteLinks.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 dark:border-white/15 p-5 text-center">
                  <HeronMascot
                    pose="love-heart-hands"
                    decorative
                    className="mx-auto h-20 w-20"
                  />
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                    {t.emptyFavorites}
                  </p>
                </div>
              ) : (
                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1 sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0">
                  {favoriteLinks.map((link) => {
                    const isDownPortal =
                      siteStatus === 'maintenance' && isUmakHostedUrl(link.url);
                    return (
                      <button
                        key={link.id}
                        type="button"
                        onClick={() => onSelectLink(link)}
                        className="shrink-0 w-[216px] sm:w-auto min-h-[62px] flex items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-left shadow-xs hover:-translate-y-0.5 hover:border-[#1D4ED8]/40 dark:hover:border-[#FACC15]/40 active:scale-[0.98] transition duration-150 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <ServiceIconTile name={link.icon} category={link.category} size="sm" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                              {link.title}
                            </p>
                            <p
                              className={`text-[11px] truncate ${
                                isDownPortal
                                  ? 'font-semibold text-amber-700 dark:text-[#FACC15]'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {isDownPortal ? 'Under maintenance' : link.category}
                            </p>
                          </div>
                        </div>
                        <CaretRight className="hidden sm:block h-4 w-4 shrink-0 text-slate-400" weight="bold" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              )}
            </motion.section>

            {/* Recents Row */}
            <motion.section
              aria-labelledby="recents-heading"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="flex items-center justify-between mb-3">
                <h2
                  id="recents-heading"
                  className="text-base font-bold text-slate-900 dark:text-white"
                >
                  {t.recent}
                </h2>
                {recentLinks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      (onClearRecents ?? clearRecents)();
                      onToast('Cleared recent history', 'info');
                    }}
                    className="min-h-[40px] px-2.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
              {recentLinks.length === 0 ? (
                <div className="flex items-center gap-3 rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/70 dark:border-white/10 px-4 py-3.5">
                  <HeronMascot
                    pose={greetingPose}
                    decorative
                    className="h-14 w-12 shrink-0"
                  />
                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t.emptyRecents}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {recentLinks.slice(0, 4).map((link) => (
                    <button
                      key={link.id}
                      type="button"
                      onClick={() => onSelectLink(link)}
                      className="flex min-h-[62px] items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-3.5 py-2.5 text-left shadow-xs hover:-translate-y-0.5 hover:border-[#1D4ED8]/40 dark:hover:border-[#FACC15]/40 active:scale-[0.98] transition duration-150 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <ServiceIconTile name={link.icon} category={link.category} size="sm" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                            {link.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {link.category}
                          </p>
                        </div>
                      </div>
                      <CaretRight className="h-4 w-4 shrink-0 text-slate-400" weight="bold" aria-hidden="true" />
                    </button>
                  ))}
                </div>
              )}
            </motion.section>
          </div>
        </div>
      </main>

      <NotificationSheet
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        notifications={notifications}
        onMarkAllRead={markAllNotificationsRead}
        onSelectNotification={handleSelectNotification}
      />

      <VirtualIdScannerSheet
        open={idStudioOpen}
        onClose={() => setIdStudioOpen(false)}
        onToast={onToast}
        onStudentNumberDetected={(detectedNum) => {
          updateStudentProfileLocal({
            studentNumber: detectedNum,
            studentName,
            college,
            program,
            yearLevel,
          });
          void onIdentityChanged?.();
        }}
        onExtractedProfileApply={(details) => {
          updateStudentProfileLocal({
            studentNumber: details.studentNumber,
            studentName: details.studentName,
            college: details.college,
            program: details.program,
            yearLevel,
          });
          void onIdentityChanged?.();
        }}
        onVaultCleared={onClearDigitalIdCloud}
      />
    </div>
  );
};

export default HomeScreen;
