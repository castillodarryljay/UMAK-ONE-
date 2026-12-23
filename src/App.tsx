import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { useShallow } from 'zustand/react/shallow';
import { WifiSlash } from '@phosphor-icons/react';
import { AskHeronSheet } from './components/AskHeronSheet';
import { BottomTabBar } from './components/BottomTabBar';
import { DesktopSidebar } from './components/DesktopSidebar';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { HeronMascot } from './components/HeronMascot';
import { MaintenanceBanner } from './components/MaintenanceBanner';
import { HeronBadgeSvg } from './components/ServiceIcon';
import { ServiceDetailSheet } from './components/ServiceDetailSheet';
import { ToastHost, type ToastMessage } from './components/ToastHost';
import { WhatsNewModal } from './components/WhatsNewModal';
import type { CampusOffice, CampusUnit } from './data/campus';
import type { UmakDownloadableForm } from './data/forms';
import { COPY } from './data/i18n';
import { getLinkById, type ServiceCategory, type UmakLink } from './data/links';
import { INITIAL_NEWS_ITEMS, type NewsCategory, type NewsItem } from './data/news';
import { BUILT_IN_APP_UPDATES, type AppUpdateRecord } from './data/updates';
import { useAcademics } from './hooks/useAcademics';
import { useFirebaseSync } from './hooks/useFirebaseSync';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAUpdate } from './hooks/usePWAUpdate';
import { useUmakSiteHealth } from './hooks/useUmakSiteHealth';
import { useUmakWeather } from './hooks/useUmakWeather';
import {
  mergeLiveAnnouncementsWithNews,
  mergeLiveAppUpdatesWithDefaults,
} from './lib/adminLogic';
import { fetchLiveAnnouncements, fetchLiveAppUpdates } from './lib/firebase';
import { getSignedInGoogleEmail } from './lib/googleAccountUrls';
import { useUmakStore, type TabKey } from './lib/store';
import { isTeacherRole } from './lib/umakLogic';
import AcademicsScreen from './screens/AcademicsScreen';
import CampusScreen from './screens/CampusScreen';
import HomeScreen from './screens/HomeScreen';
import { LoginScreen } from './screens/LoginScreen';
import NewsScreen from './screens/NewsScreen';
import { OnboardingScreen } from './screens/OnboardingScreen';
import ProfileScreen from './screens/ProfileScreen';
import ServicesScreen from './screens/ServicesScreen';

const AdminScreen = React.lazy(() => import('./screens/AdminScreen'));

function AppContent() {
  const {
    hasCompletedOnboarding,
    authMode,
    studentNumber,
    studentName,
    college,
    program,
    yearLevel,
    email,
    photoURL,
    isUmakAccount,
    theme,
    language,
    favorites,
    lastSeenUpdateId,
    completeOnboarding,
    signIn,
    toggleFavorite,
    recordRecent,
    clearRecents,
    markUpdateSeen,
    syncLiveNotifications,
  } = useUmakStore(
    useShallow((s) => ({
      hasCompletedOnboarding: s.hasCompletedOnboarding,
      authMode: s.authMode,
      studentNumber: s.studentNumber,
      studentName: s.studentName,
      college: s.college,
      program: s.program,
      yearLevel: s.yearLevel,
      email: s.email,
      photoURL: s.photoURL,
      isUmakAccount: s.isUmakAccount,
      theme: s.theme,
      language: s.language,
      favorites: s.favorites,
      lastSeenUpdateId: s.lastSeenUpdateId,
      completeOnboarding: s.completeOnboarding,
      signIn: s.signIn,
      toggleFavorite: s.toggleFavorite,
      recordRecent: s.recordRecent,
      clearRecents: s.clearRecents,
      markUpdateSeen: s.markUpdateSeen,
      syncLiveNotifications: s.syncLiveNotifications,
    }))
  );

  const isOnline = useOnlineStatus();
  const { needRefresh, applyUpdate, dismissUpdate } = usePWAUpdate();

  const [showSplash, setShowSplash] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') !== '1' && params.get('screen') !== 'login';
  });

  const {
    weather,
    isLoadingWeather,
    isRefreshingWeather,
    refreshWeather,
  } = useUmakWeather(isOnline);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [requestedServiceCategory, setRequestedServiceCategory] =
    useState<ServiceCategory | null>(null);
  const [requestedServiceFilter, setRequestedServiceFilter] = useState<string | null>(null);
  const [requestedNewsFilter, setRequestedNewsFilter] = useState<NewsCategory | null>(null);
  const [selectedLink, setSelectedLink] = useState<UmakLink | null>(null);
  const [selectedCampusUnit, setSelectedCampusUnit] = useState<CampusUnit | null>(null);
  const [selectedCampusOfficeId, setSelectedCampusOfficeId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [heronOpen, setHeronOpen] = useState(false);
  const [heronInitialPrompt, setHeronInitialPrompt] = useState<string | null>(null);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [appUpdates, setAppUpdates] = useState<AppUpdateRecord[]>(BUILT_IN_APP_UPDATES);
  const [newsItems, setNewsItems] = useState<NewsItem[]>(() => {
    try {
      const raw = window.localStorage.getItem('umak-one-cached-news-v1');
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as NewsItem[];
        }
      }
    } catch {
      // ignore storage errors and fall back to bundled advisories
    }
    return INITIAL_NEWS_ITEMS;
  });
  const [isRefreshingNews, setIsRefreshingNews] = useState(false);
  const [lastNewsSyncAt, setLastNewsSyncAt] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem('umak-one-news-sync-at-v1');
    } catch {
      return null;
    }
  });
  const [newsSyncSourceLabel, setNewsSyncSourceLabel] = useState<string | null>('umak.edu.ph');
  const newsItemsRef = useRef<NewsItem[]>(newsItems);
  newsItemsRef.current = newsItems;
  const lastNewsSyncAtRef = useRef<string | null>(lastNewsSyncAt);
  lastNewsSyncAtRef.current = lastNewsSyncAt;
  const lastAutoSyncMsRef = useRef<number>(0);
  const siteStatusRef = useRef<'online' | 'maintenance' | 'degraded'>('online');
  const reportNewsOutcomeRef = useRef<
    (
      payload: {
        source?: string;
        websiteStatus?: 'online' | 'maintenance' | 'degraded';
        confirmedMaintenance?: boolean;
        liveCount?: number;
        updatedAt?: string;
      } | null,
      httpOk: boolean
    ) => void
  >(() => {});
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'default') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Firebase Auth + Firestore cloud sync lifecycle
  const {
    firebaseUser,
    isAdmin,
    isSigningIn,
    authError,
    clearAuthError,
    handleGoogleSignIn,
    handleSignOutAll,
    syncFavoritesAndRecents,
    syncPreferences,
    syncStudentIdentity,
    clearCloudDigitalId,
  } = useFirebaseSync(pushToast);

  // Account-scoped private on-device Academic COR schedule & companion tools
  const {
    academicData,
    applyUploadedCor,
    clearCor,
    upsertCourse,
    deleteCourse,
    updateCourseGrade,
    updateCourseMaxAbsences,
    updateGwaSettings,
    addDeadline,
    toggleDeadline,
    deleteDeadline,
    logAttendance,
    deleteAttendanceRecord,
    addVaultItem,
    deleteVaultItem,
  } = useAcademics({
    firebaseUid: firebaseUser?.uid ?? null,
    email,
    studentNumber,
  });

  // Immediately exit admin view if admin session ends or is not verified
  useEffect(() => {
    if (!isAdmin && activeTab === 'admin') {
      setActiveTab('home');
    }
  }, [activeTab, isAdmin]);

  // Support ?autostart=1, ?screen=login, and PWA manifest shortcut deep links (once on mount)
  const hasHandledQueryRef = useRef(false);
  useEffect(() => {
    if (hasHandledQueryRef.current) return;
    hasHandledQueryRef.current = true;

    const params = new URLSearchParams(window.location.search);
    if (params.get('screen') === 'login') {
      if (!hasCompletedOnboarding) {
        completeOnboarding();
      }
      setShowSplash(false);
    } else if (params.get('autostart') === '1') {
      if (!studentNumber) {
        signIn('K12345678', 'Makati Heron');
      } else if (!hasCompletedOnboarding) {
        completeOnboarding();
      }
      setShowSplash(false);
    }

    const tabParam = params.get('tab') as TabKey | null;
    if (tabParam && ['home', 'academics', 'services', 'campus', 'news', 'profile'].includes(tabParam)) {
      setActiveTab(tabParam);
    }

    const serviceParam = params.get('service');
    if (serviceParam) {
      const found = getLinkById(serviceParam);
      if (found) {
        setSelectedLink(found);
      }
    }
  }, [completeOnboarding, hasCompletedOnboarding, signIn, studentNumber]);

  // Brief native-feel splash screen matching manifest colors
  useEffect(() => {
    if (!showSplash) return;
    const timer = window.setTimeout(() => setShowSplash(false), 750);
    return () => window.clearTimeout(timer);
  }, [showSplash]);

  // Theme application (system-aware + manual toggle) & dynamic theme-color meta tag
  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');

    const applyTheme = () => {
      const isDark =
        theme === 'dark' || (theme === 'system' && mediaQuery.matches);
      document.documentElement.classList.toggle('dark', isDark);

      const themeMeta = document.querySelectorAll('meta[name="theme-color"]');
      themeMeta.forEach((el) => {
        el.setAttribute('content', isDark ? '#0B1F4B' : '#1D4ED8');
      });
    };

    applyTheme();
    mediaQuery.addEventListener('change', applyTheme);
    return () => mediaQuery.removeEventListener('change', applyTheme);
  }, [theme]);

  // Keyboard shortcut Cmd/Ctrl + K for global search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const loadLiveAppUpdates = useCallback(async () => {
    const liveUpdates = await fetchLiveAppUpdates(15);
    const normalizedLive: AppUpdateRecord[] = liveUpdates.map((u) => ({
      id: `live-upd-${u.id}`,
      version: u.version,
      title: u.title,
      summary: u.summary,
      highlights: u.highlights,
      dateLabel: u.dateLabel,
      active: u.active,
      createdAtMs: u.createdAtMs,
    }));
    setAppUpdates(mergeLiveAppUpdatesWithDefaults(normalizedLive, BUILT_IN_APP_UPDATES));
  }, []);

  // Unified live sync: pulls fresh umak.edu.ph website posts + Firestore admin advisories
  const syncLiveFeed = useCallback(
    async (options?: { force?: boolean; showToast?: boolean }) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (options?.showToast) {
          pushToast('Offline — showing cached advisories', 'info');
        }
        return;
      }

      if (options?.showToast) {
        setIsRefreshingNews(true);
      }

      try {
        const apiUrl = options?.force ? '/api/news?force=1' : '/api/news';
        let apiHttpOk = false;
        const [liveAnns, apiPayload] = await Promise.all([
          fetchLiveAnnouncements(30),
          fetch(apiUrl, { cache: 'no-store' })
            .then(async (res) => {
              const contentType = res.headers.get('content-type') || '';
              apiHttpOk = res.ok && contentType.includes('application/json');
              if (!apiHttpOk) return null;
              return (await res.json()) as {
                updatedAt?: string;
                source?: string;
                sourceLabel?: string;
                liveCount?: number;
                websiteStatus?: 'online' | 'maintenance' | 'degraded';
                confirmedMaintenance?: boolean;
                items?: NewsItem[];
              };
            })
            .catch(() => null),
        ]);

        // Notify automatic maintenance detector of /api/news health outcome
        reportNewsOutcomeRef.current(apiPayload, apiHttpOk);

        const apiItems =
          Array.isArray(apiPayload?.items) && apiPayload.items.length > 0
            ? apiPayload.items
            : null;
        const isLiveUpdate = Boolean(
          apiPayload && apiPayload.source !== 'bundled-fallback' && (apiPayload.liveCount ?? 0) > 0
        );

        const prevNews = newsItemsRef.current;
        // During maintenance fallback, keep previously saved live news items instead of overwriting with defaults
        const base = isLiveUpdate
          ? apiItems ?? prevNews
          : prevNews.length > 0
          ? prevNews
          : apiItems ?? INITIAL_NEWS_ITEMS;
        const merged = mergeLiveAnnouncementsWithNews(liveAnns, base);

        setNewsItems(merged);
        syncLiveNotifications(merged);
        try {
          window.localStorage.setItem('umak-one-cached-news-v1', JSON.stringify(merged));
        } catch {
          // ignore quota errors
        }

        lastAutoSyncMsRef.current = Date.now();

        if (isLiveUpdate || !lastNewsSyncAtRef.current) {
          const syncedAt = apiPayload?.updatedAt || new Date().toISOString();
          setLastNewsSyncAt(syncedAt);
          try {
            window.localStorage.setItem('umak-one-news-sync-at-v1', syncedAt);
          } catch {
            // ignore quota errors
          }
        }
        if (apiPayload?.sourceLabel && isLiveUpdate) {
          setNewsSyncSourceLabel(apiPayload.sourceLabel.replace(/^Live\s*·\s*/i, ''));
        }

        if (options?.showToast) {
          if (isLiveUpdate) {
            pushToast('Synced latest updates from umak.edu.ph', 'success');
          } else if (siteStatusRef.current === 'maintenance') {
            pushToast(COPY[language].maintenance.stillMaintenanceToast, 'info');
          } else {
            pushToast('Showing saved UMak advisories', 'info');
          }
        }
      } catch {
        reportNewsOutcomeRef.current(null, false);
        if (options?.showToast) {
          pushToast('Offline — showing cached advisories', 'info');
        }
      } finally {
        if (options?.showToast) {
          window.setTimeout(() => setIsRefreshingNews(false), 320);
        }
      }
    },
    [language, pushToast, syncLiveNotifications]
  );

  // Automatic UMak website maintenance detection + quiet background auto-recovery sync
  const {
    siteStatus,
    isMaintenance,
    isChecking: isCheckingSite,
    bannerDismissed: maintenanceBannerDismissed,
    dismissBanner: dismissMaintenanceBanner,
    formsRefreshVersion,
    retryNow: retryUmakWebsite,
    reportNewsSyncOutcome,
  } = useUmakSiteHealth({
    isOnline,
    onRecovered: async () => {
      await Promise.all([
        syncLiveFeed({ force: true, showToast: false }),
        loadLiveAppUpdates(),
      ]);
    },
    onToast: pushToast,
    recoveredToastText: COPY[language].maintenance.recoveredToast,
    stillMaintenanceToastText: COPY[language].maintenance.stillMaintenanceToast,
  });

  siteStatusRef.current = siteStatus;
  reportNewsOutcomeRef.current = reportNewsSyncOutcome;

  const loadLiveAnnouncements = useCallback(async () => {
    await syncLiveFeed({ force: false, showToast: false });
  }, [syncLiveFeed]);

  // Auto-sync live UMak website posts, advisories, and What's New on mount & reconnect
  useEffect(() => {
    if (!isOnline) return;
    void syncLiveFeed({ force: false, showToast: false });
    void loadLiveAppUpdates();
  }, [isOnline, syncLiveFeed, loadLiveAppUpdates]);

  // Keep app always fresh: auto re-sync when returning to foreground (5 min cooldown) or every 10 min
  useEffect(() => {
    if (!isOnline) return;
    const FIVE_MIN = 5 * 60 * 1000;
    const TEN_MIN = 10 * 60 * 1000;

    const handleResume = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastAutoSyncMsRef.current >= FIVE_MIN) {
        void syncLiveFeed({ force: false, showToast: false });
        void loadLiveAppUpdates();
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncLiveFeed({ force: false, showToast: false });
        void loadLiveAppUpdates();
      }
    }, TEN_MIN);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      window.clearInterval(interval);
    };
  }, [isOnline, syncLiveFeed, loadLiveAppUpdates]);

  const latestUpdate = appUpdates[0] ?? null;
  const hasUnseenUpdate = Boolean(latestUpdate && latestUpdate.id !== lastSeenUpdateId);

  // Only auto-open "What's New" for returning users (never stack over fresh Onboarding + Sign-in)
  const wasOnboardedBeforeMountRef = useRef<boolean>(
    Boolean(hasCompletedOnboarding && studentNumber)
  );
  const hasAutoShownUpdateRef = useRef<string | null>(null);
  useEffect(() => {
    if (!wasOnboardedBeforeMountRef.current) return;
    if (showSplash || !hasCompletedOnboarding || !studentNumber) return;
    if (!latestUpdate || !hasUnseenUpdate) return;
    if (hasAutoShownUpdateRef.current === latestUpdate.id) return;
    hasAutoShownUpdateRef.current = latestUpdate.id;
    const timer = window.setTimeout(() => {
      setWhatsNewOpen(true);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [showSplash, hasCompletedOnboarding, studentNumber, latestUpdate, hasUnseenUpdate]);

  const handleCloseWhatsNew = useCallback(() => {
    setWhatsNewOpen(false);
    if (latestUpdate) {
      markUpdateSeen(latestUpdate.id);
    }
  }, [latestUpdate, markUpdateSeen]);

  // Manual Pull-to-Refresh & Refresh button handler
  const refreshNews = useCallback(async () => {
    await Promise.all([
      syncLiveFeed({ force: true, showToast: true }),
      refreshWeather({ force: true, silent: false }),
    ]);
    void loadLiveAppUpdates();
  }, [syncLiveFeed, refreshWeather, loadLiveAppUpdates]);

  const handleOpenWeatherTab = useCallback(() => {
    setRequestedNewsFilter('Weather');
    setActiveTab('news');
    window.scrollTo(0, 0);
  }, []);

  const handleToggleFavorite = useCallback(
    (linkId: string) => {
      toggleFavorite(linkId);
      void syncFavoritesAndRecents();
    },
    [syncFavoritesAndRecents, toggleFavorite]
  );

  const handleSelectLink = useCallback(
    (link: UmakLink) => {
      recordRecent(link.id);
      void syncFavoritesAndRecents();
      setSelectedLink(link);
    },
    [recordRecent, syncFavoritesAndRecents]
  );

  const handleClearRecents = useCallback(() => {
    clearRecents();
    void syncFavoritesAndRecents();
  }, [clearRecents, syncFavoritesAndRecents]);

  const handleSelectUnitFromSearch = useCallback((unit: CampusUnit) => {
    setActiveTab('campus');
    setSelectedCampusUnit(unit);
  }, []);

  const handleSelectOfficeFromSearch = useCallback((office: CampusOffice) => {
    setActiveTab('campus');
    setSelectedCampusOfficeId(office.id);
  }, []);

  const handleOpenFormsHub = useCallback((initialFilter = '') => {
    setRequestedServiceCategory('Forms');
    setRequestedServiceFilter(initialFilter);
    setActiveTab('services');
    window.scrollTo(0, 0);
  }, []);

  const handleSelectFormFromSearch = useCallback(
    (form: UmakDownloadableForm) => {
      handleOpenFormsHub(form.code || form.title);
    },
    [handleOpenFormsHub]
  );

  const handleAskHeronDraftFromFallback = useCallback((prompt: string) => {
    setSelectedLink(null);
    setHeronInitialPrompt(prompt);
    setHeronOpen(true);
  }, []);

  const handleSelectTab = useCallback(
    (tab: TabKey) => {
      if (tab === 'admin' && !isAdmin) {
        setActiveTab('home');
        return;
      }
      setActiveTab(tab);
      window.scrollTo(0, 0);
    },
    [isAdmin]
  );

  const copy = COPY[language];

  // 1. Splash Screen (matches manifest #0B1F4B / #1D4ED8)
  if (showSplash) {
    return (
      <div
        className="min-h-[100dvh] flex flex-col items-center justify-center text-white px-6"
        style={{
          background:
            'radial-gradient(circle at 75% 22%, rgba(250, 204, 21, 0.25), transparent 46%), linear-gradient(155deg, #0B1F4B 0%, #1D4ED8 100%)',
        }}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 280, damping: 22 }}
          className="flex flex-col items-center text-center"
        >
          <HeronMascot
            pose="wave-hello"
            eager
            className="h-36 w-36 drop-shadow-[0_18px_28px_rgba(6,14,33,0.45)]"
          />
          <div className="mt-4 flex items-center gap-2.5">
            <HeronBadgeSvg className="h-9 w-9 rounded-xl shadow-lg" />
            <h1 className="text-3xl font-extrabold tracking-tight">UMak One</h1>
          </div>
          <p className="mt-1.5 text-xs font-semibold tracking-widest text-[#FACC15] uppercase">
            Aim High, UMak
          </p>
        </motion.div>
      </div>
    );
  }

  // 2. Onboarding Flow (3 slides with Skip)
  if (!hasCompletedOnboarding) {
    return <OnboardingScreen onComplete={completeOnboarding} />;
  }

  // 3. Firebase UMak Google Sign-In & Offline Student Number Login
  if (!studentNumber) {
    return (
      <>
        <LoginScreen
          onLogin={(num, name, role) => {
            signIn(num, name, role);
            pushToast('Welcome to UMak One!', 'success');
          }}
          onGoogleSignIn={handleGoogleSignIn}
          isSigningIn={isSigningIn}
          isOnline={isOnline}
          authError={authError}
          onClearAuthError={clearAuthError}
        />
        <ToastHost
          toasts={toasts}
          onDismiss={dismissToast}
          updateAvailable={needRefresh}
          updateText={copy.updateBanner}
          updateActionLabel={copy.updateAction}
          onApplyUpdate={applyUpdate}
          onDismissUpdate={dismissUpdate}
        />
      </>
    );
  }

  // 4. Main Adaptive Native-Feel App Shell (Desktop Sidebar on lg+, Floating Bottom Tab Bar on <lg)
  return (
    <div className="min-h-[100dvh] bg-slate-50 text-slate-900 dark:bg-[#060E21] dark:text-slate-100 transition-colors">
      {/* Desktop Left Navigation Sidebar (>= 1024px) */}
      <DesktopSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenHeron={() => setHeronOpen(true)}
        onGoogleSignIn={() => void handleGoogleSignIn(true)}
        isSigningIn={isSigningIn}
        language={language}
        studentName={studentName}
        studentNumber={studentNumber}
        email={email}
        photoURL={photoURL}
        isUmakAccount={isUmakAccount}
        authMode={authMode}
        isAdmin={isAdmin}
      />

      {/* Main Content Region */}
      <div className="lg:pl-64 xl:pl-72 min-h-[100dvh] flex flex-col">
        {/* Offline Banner */}
        <AnimatePresence>
          {!isOnline && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              role="status"
              className="bg-amber-500 text-[#0B1F4B] px-4 py-2 text-center text-xs font-bold flex items-center justify-center gap-2 pt-safe"
            >
              <WifiSlash className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
              <span>{copy.offlineBanner}</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Calm UMak Website Maintenance Banner (auto-hides on recovery or when offline banner is active) */}
        <MaintenanceBanner
          visible={isOnline && isMaintenance && !maintenanceBannerDismissed}
          lastSavedAt={lastNewsSyncAt}
          isChecking={isCheckingSite}
          language={language}
          onRetry={() => void retryUmakWebsite()}
          onDismiss={dismissMaintenanceBanner}
        />

        {/* Active Screen (eagerly bundled + CSS GPU fade for instant 0-wait tab switching) */}
        <div className="flex-1 min-w-0">
          <div key={activeTab} className="animate-tab-enter">
              {activeTab === 'home' && (
                <HomeScreen
                  newsItems={newsItems}
                  onOpenSearch={() => setSearchOpen(true)}
                  onOpenHeron={() => setHeronOpen(true)}
                  onSelectLink={handleSelectLink}
                  onNavigateTab={handleSelectTab}
                  onToast={pushToast}
                  onGoogleSignIn={() => void handleGoogleSignIn(true)}
                  isSigningIn={isSigningIn}
                  onClearRecents={handleClearRecents}
                  onIdentityChanged={syncStudentIdentity}
                  onClearDigitalIdCloud={clearCloudDigitalId}
                  onOpenFormsHub={() => handleOpenFormsHub('')}
                  isAdmin={isAdmin}
                  siteStatus={siteStatus}
                  weather={weather}
                  isLoadingWeather={isLoadingWeather}
                  isOnline={isOnline}
                  onOpenWeather={handleOpenWeatherTab}
                  academicCourses={academicData.courses}
                />
              )}
              {activeTab === 'academics' && (
                <AcademicsScreen
                  academicData={academicData}
                  language={language}
                  defaultRoleMode={isTeacherRole(yearLevel) ? 'faculty' : 'student'}
                  weather={weather}
                  onOpenHeron={() => setHeronOpen(true)}
                  onOpenProfile={() => handleSelectTab('profile')}
                  studentName={studentName}
                  photoURL={photoURL}
                  onApplyUploadedCor={applyUploadedCor}
                  onClearCor={clearCor}
                  onUpsertCourse={upsertCourse}
                  onDeleteCourse={deleteCourse}
                  onUpdateCourseGrade={updateCourseGrade}
                  onUpdateCourseMaxAbsences={updateCourseMaxAbsences}
                  onUpdateGwaSettings={updateGwaSettings}
                  onAddDeadline={addDeadline}
                  onToggleDeadline={toggleDeadline}
                  onDeleteDeadline={deleteDeadline}
                  onLogAttendance={logAttendance}
                  onDeleteAttendanceRecord={deleteAttendanceRecord}
                  onAddVaultItem={addVaultItem}
                  onDeleteVaultItem={deleteVaultItem}
                  onToast={pushToast}
                />
              )}
              {activeTab === 'services' && (
                <ServicesScreen
                  onSelectLink={handleSelectLink}
                  onOpenSearch={() => setSearchOpen(true)}
                  onOpenHeron={() => setHeronOpen(true)}
                  onOpenProfile={() => handleSelectTab('profile')}
                  onToast={pushToast}
                  onToggleFavorite={handleToggleFavorite}
                  onGoogleSignIn={() => void handleGoogleSignIn(true)}
                  requestedCategory={requestedServiceCategory}
                  requestedFilter={requestedServiceFilter}
                  onRequestConsumed={() => {
                    setRequestedServiceCategory(null);
                    setRequestedServiceFilter(null);
                  }}
                  siteStatus={siteStatus}
                  formsRefreshVersion={formsRefreshVersion}
                />
              )}
              {activeTab === 'campus' && (
                <CampusScreen
                  onOpenSearch={() => setSearchOpen(true)}
                  onOpenHeron={() => setHeronOpen(true)}
                  onOpenProfile={() => handleSelectTab('profile')}
                  externalSelectedUnit={selectedCampusUnit}
                  onClearExternalUnit={() => setSelectedCampusUnit(null)}
                  externalSelectedOfficeId={selectedCampusOfficeId}
                  onClearExternalOffice={() => setSelectedCampusOfficeId(null)}
                />
              )}
              {activeTab === 'news' && (
                <NewsScreen
                  newsItems={newsItems}
                  isRefreshing={isRefreshingNews}
                  isOnline={isOnline}
                  lastSyncedAt={lastNewsSyncAt}
                  syncSourceLabel={newsSyncSourceLabel}
                  siteStatus={siteStatus}
                  weather={weather}
                  isLoadingWeather={isLoadingWeather}
                  isRefreshingWeather={isRefreshingWeather}
                  requestedFilter={requestedNewsFilter}
                  onRequestedFilterConsumed={() => setRequestedNewsFilter(null)}
                  onOpenHeron={() => setHeronOpen(true)}
                  onOpenProfile={() => handleSelectTab('profile')}
                  onRefreshWeather={async () => {
                    const res = await refreshWeather({ force: true, silent: false });
                    if (res) {
                      pushToast('Live UMak weather updated', 'success');
                    } else {
                      pushToast('Showing saved weather reading', 'info');
                    }
                  }}
                  onRefresh={refreshNews}
                />
              )}
              {activeTab === 'profile' && (
                <ProfileScreen
                  onSelectLink={handleSelectLink}
                  onToast={pushToast}
                  onToggleFavorite={handleToggleFavorite}
                  onPreferencesChanged={syncPreferences}
                  onIdentityChanged={syncStudentIdentity}
                  onClearDigitalIdCloud={clearCloudDigitalId}
                  onGoogleSignIn={handleGoogleSignIn}
                  isSigningIn={isSigningIn}
                  onSignOut={handleSignOutAll}
                  isAdmin={isAdmin}
                  onOpenAdmin={() => handleSelectTab('admin')}
                  onOpenWhatsNew={() => setWhatsNewOpen(true)}
                  onOpenHeron={() => setHeronOpen(true)}
                  hasUnseenUpdate={hasUnseenUpdate}
                  latestVersionLabel={latestUpdate?.version ?? 'v2.6'}
                />
              )}
              {activeTab === 'admin' && isAdmin && firebaseUser?.uid && (
                <Suspense
                  fallback={
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12 space-y-4">
                      <div className="h-28 rounded-3xl bg-slate-200/70 dark:bg-white/8 animate-pulse" />
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className="h-24 rounded-3xl bg-slate-200/70 dark:bg-white/8 animate-pulse"
                          />
                        ))}
                      </div>
                    </div>
                  }
                >
                  <AdminScreen
                    adminUid={firebaseUser.uid}
                    adminEmail={firebaseUser.email || ''}
                    onToast={pushToast}
                    onAnnouncementsUpdated={loadLiveAnnouncements}
                    onAppUpdatesUpdated={loadLiveAppUpdates}
                  />
                </Suspense>
              )}
          </div>
        </div>
      </div>

      {/* Floating Glass Bottom Tab Bar (Mobile & Tablet only) */}
      <BottomTabBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        language={language}
      />

      {/* Global Overlays */}
      <ServiceDetailSheet
        link={selectedLink}
        onClose={() => setSelectedLink(null)}
        isFavorite={selectedLink ? favorites.includes(selectedLink.id) : false}
        onToggleFavorite={handleToggleFavorite}
        onToast={pushToast}
        language={language}
        authMode={authMode}
        studentEmail={email}
        studentNumber={studentNumber}
        isUmakAccount={isUmakAccount}
        onGoogleSignIn={() => void handleGoogleSignIn(true)}
        isSigningIn={isSigningIn}
        siteStatus={siteStatus}
        onAskHeronDraft={handleAskHeronDraftFromFallback}
      />

      <GlobalSearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        newsItems={newsItems}
        onSelectLink={handleSelectLink}
        onSelectForm={handleSelectFormFromSearch}
        onSelectUnit={handleSelectUnitFromSearch}
        onOpenOffice={handleSelectOfficeFromSearch}
      />

      <AskHeronSheet
        open={heronOpen}
        onClose={() => setHeronOpen(false)}
        isOnline={isOnline}
        language={language}
        newsItems={newsItems}
        weather={weather}
        academicData={academicData}
        initialPrompt={heronInitialPrompt}
        onInitialPromptConsumed={() => setHeronInitialPrompt(null)}
        studentContext={{
          studentName,
          studentNumber,
          college,
          program,
          yearLevel,
          signedInGoogleEmail: getSignedInGoogleEmail(authMode, email),
        }}
      />

      <WhatsNewModal
        open={whatsNewOpen}
        updates={appUpdates}
        onClose={handleCloseWhatsNew}
      />

      <ToastHost
        toasts={toasts}
        onDismiss={dismissToast}
        updateAvailable={needRefresh}
        updateText={copy.updateBanner}
        updateActionLabel={copy.updateAction}
        onApplyUpdate={applyUpdate}
        onDismissUpdate={dismissUpdate}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <AppContent />
      </MotionConfig>
    </ErrorBoundary>
  );
}
