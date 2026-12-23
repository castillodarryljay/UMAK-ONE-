import React, { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import {
  Bell,
  CaretRight,
  CloudCheck,
  Code,
  FileText,
  GlobeHemisphereWest,
  Info,
  LockKey,
  Monitor,
  Moon,
  PencilSimple,
  Question,
  SealCheck,
  ShieldCheck,
  SignIn,
  SignOut,
  Sparkle,
  Star,
  Sun,
  Trash,
} from '@phosphor-icons/react';
import { BottomSheet } from '../components/BottomSheet';
import { CollapsingHeader } from '../components/CollapsingHeader';
import { CollegeLogoBadge } from '../components/CollegeLogoBadge';
import { DigitalIdCard } from '../components/DigitalIdCard';
import { HeronMascot, HeronMascotGallery } from '../components/HeronMascot';
import { InstallCard } from '../components/InstallCard';
import { LegalSheet } from '../components/LegalSheet';
import { HeronBadgeSvg, ServiceIconTile } from '../components/ServiceIcon';
import { VirtualIdScannerSheet } from '../components/VirtualIdScannerSheet';
import { CAMPUS_UNITS } from '../data/campus';
import { COPY, type Language } from '../data/i18n';
import { APP_CREATOR, type LegalDocTab } from '../data/legal';
import { getLinkById, type UmakLink } from '../data/links';
import {
  queueOfflineFeedback,
  submitCloudFeedback,
  type FeedbackCategory,
} from '../lib/firebase';
import { useUmakStore, type NotificationPrefs, type ThemeMode } from '../lib/store';
import {
  isTeacherRole,
  STUDENT_YEAR_LEVEL_OPTIONS,
  TEACHER_ROLE_OPTIONS,
  validateStudentNumber,
  type AccountRole,
} from '../lib/umakLogic';

interface ProfileScreenProps {
  onSelectLink: (link: UmakLink) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
  onToggleFavorite?: (id: string) => void;
  onPreferencesChanged?: () => void | Promise<void>;
  onIdentityChanged?: () => void | Promise<void>;
  onClearDigitalIdCloud?: () => void | Promise<void>;
  onGoogleSignIn?: (preferUmakDomain?: boolean) => Promise<boolean>;
  isSigningIn?: boolean;
  onSignOut?: () => Promise<void>;
  isAdmin?: boolean;
  onOpenAdmin?: () => void;
  onOpenWhatsNew?: () => void;
  onOpenHeron?: () => void;
  hasUnseenUpdate?: boolean;
  latestVersionLabel?: string;
}

const FEEDBACK_CATEGORIES: Array<{ key: FeedbackCategory; label: string }> = [
  { key: 'broken-link', label: 'Broken Link' },
  { key: 'suggestion', label: 'Suggestion' },
  { key: 'bug', label: 'Bug Report' },
  { key: 'other', label: 'Other' },
];

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  onSelectLink,
  onToast,
  onToggleFavorite,
  onPreferencesChanged,
  onIdentityChanged,
  onClearDigitalIdCloud,
  onGoogleSignIn,
  isSigningIn = false,
  onSignOut,
  isAdmin = false,
  onOpenAdmin,
  onOpenWhatsNew,
  onOpenHeron,
  hasUnseenUpdate = false,
  latestVersionLabel = 'v2.4',
}) => {
  const {
    authMode,
    firebaseUid,
    email,
    photoURL,
    isUmakAccount,
    studentNumber,
    studentName,
    college,
    program,
    yearLevel,
    customIdFrontImage,
    customPortraitPhoto,
    customCollegeAcronym,
    emergencyContactName,
    emergencyContactAddress,
    emergencyContactPhone,
    customQrPayload,
    usePhotoIdAsFront,
    idDisplayMode,
    theme,
    language,
    favorites,
    notificationPrefs,
    setTheme,
    setLanguage,
    setUsePhotoIdAsFront,
    setIdDisplayMode,
    toggleFavorite,
    toggleNotificationPref,
    updateStudentProfileLocal,
    signOut,
  } = useUmakStore(
    useShallow((s) => ({
      authMode: s.authMode,
      firebaseUid: s.firebaseUid,
      email: s.email,
      photoURL: s.photoURL,
      isUmakAccount: s.isUmakAccount,
      studentNumber: s.studentNumber,
      studentName: s.studentName,
      college: s.college,
      program: s.program,
      yearLevel: s.yearLevel,
      customIdFrontImage: s.customIdFrontImage,
      customPortraitPhoto: s.customPortraitPhoto,
      customCollegeAcronym: s.customCollegeAcronym,
      emergencyContactName: s.emergencyContactName,
      emergencyContactAddress: s.emergencyContactAddress,
      emergencyContactPhone: s.emergencyContactPhone,
      customQrPayload: s.customQrPayload,
      usePhotoIdAsFront: s.usePhotoIdAsFront,
      idDisplayMode: s.idDisplayMode,
      theme: s.theme,
      language: s.language,
      favorites: s.favorites,
      notificationPrefs: s.notificationPrefs,
      setTheme: s.setTheme,
      setLanguage: s.setLanguage,
      setUsePhotoIdAsFront: s.setUsePhotoIdAsFront,
      setIdDisplayMode: s.setIdDisplayMode,
      toggleFavorite: s.toggleFavorite,
      toggleNotificationPref: s.toggleNotificationPref,
      updateStudentProfileLocal: s.updateStudentProfileLocal,
      signOut: s.signOut,
    }))
  );

  const [helpOpen, setHelpOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [editIdOpen, setEditIdOpen] = useState(false);
  const [idStudioOpen, setIdStudioOpen] = useState(false);
  const [legalTab, setLegalTab] = useState<LegalDocTab | null>(null);

  // Edit Digital ID form state
  const [draftRole, setDraftRole] = useState<AccountRole>(() =>
    isTeacherRole(yearLevel) ? 'teacher' : 'student'
  );
  const [draftName, setDraftName] = useState(studentName);
  const [draftNumber, setDraftNumber] = useState(studentNumber ?? 'K12345678');
  const [draftCollege, setDraftCollege] = useState(college);
  const [draftProgram, setDraftProgram] = useState(program);
  const [draftYear, setDraftYear] = useState(yearLevel);
  const [idError, setIdError] = useState<string | null>(null);
  const [isSavingId, setIsSavingId] = useState(false);

  // Feedback form state
  const [feedbackCategory, setFeedbackCategory] = useState<FeedbackCategory>('broken-link');
  const [feedbackText, setFeedbackText] = useState('');
  const [isSendingFeedback, setIsSendingFeedback] = useState(false);

  const t = COPY[language].profile;
  const homeCopy = COPY[language].home;

  const favoriteLinks = useMemo(
    () =>
      favorites
        .map((id) => getLinkById(id))
        .filter((item): item is UmakLink => Boolean(item)),
    [favorites]
  );

  const notifItems: Array<{
    key: keyof NotificationPrefs;
    label: string;
    desc: string;
  }> = [
    {
      key: 'enrollmentAlerts',
      label: 'Enrollment & OLEA Windows',
      desc: 'Reminders for enlistment and COR deadlines',
    },
    {
      key: 'scanToPayReminders',
      label: 'Scan to Pay Hours',
      desc: 'Weekday 8:00 AM–3:00 PM payment window status',
    },
    {
      key: 'campusAdvisories',
      label: 'UMak Advisories',
      desc: 'Announcements and faculty evaluation notices',
    },
  ];

  const openEditIdSheet = () => {
    setDraftRole(isTeacherRole(yearLevel) ? 'teacher' : 'student');
    setDraftName(studentName);
    setDraftNumber(studentNumber ?? 'K12345678');
    setDraftCollege(college);
    setDraftProgram(program);
    setDraftYear(yearLevel);
    setIdError(null);
    setEditIdOpen(true);
  };

  const handleSaveDigitalId = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateStudentNumber(draftNumber, draftRole);
    if (!check.valid) {
      setIdError(
        check.error ??
          (draftRole === 'teacher'
            ? 'Please enter a valid faculty or employee ID.'
            : 'Please enter a valid student number.')
      );
      return;
    }
    setIdError(null);
    setIsSavingId(true);
    try {
      updateStudentProfileLocal({
        studentNumber: check.normalized,
        studentName:
          draftName.trim() || (draftRole === 'teacher' ? 'Prof. Makati Heron' : 'Makati Heron'),
        college: draftCollege.trim() || 'College of Computer Science',
        program:
          draftProgram.trim() ||
          (draftRole === 'teacher' ? 'Faculty & Instruction' : 'BS Computer Science'),
        yearLevel:
          draftYear.trim() || (draftRole === 'teacher' ? 'Faculty / Teacher' : '1st Year'),
      });
      await onIdentityChanged?.();
      setEditIdOpen(false);
      onToast(
        authMode === 'firebase'
          ? 'Digital ID updated & synced to cloud'
          : 'Digital ID updated locally',
        'success'
      );
    } catch {
      onToast('Saved locally — cloud sync will retry when online.', 'info');
      setEditIdOpen(false);
    } finally {
      setIsSavingId(false);
    }
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = feedbackText.trim();
    if (clean.length < 3) {
      onToast('Please enter at least 3 characters.', 'info');
      return;
    }
    setIsSendingFeedback(true);
    try {
      if (authMode === 'firebase' && firebaseUid) {
        await submitCloudFeedback(firebaseUid, clean, feedbackCategory, {
          senderName: studentName,
          senderEmail: email ?? '',
          studentNumber: studentNumber ?? '',
        });
        onToast('Feedback sent! Thank you for helping improve UMak One.', 'success');
      } else {
        queueOfflineFeedback(clean, feedbackCategory);
        onToast('Feedback queued — sign in with Google to send it to the team.', 'info');
      }
      setFeedbackText('');
      setHelpOpen(false);
    } catch {
      queueOfflineFeedback(clean, feedbackCategory);
      onToast('Saved offline — will send automatically when connected.', 'info');
      setFeedbackText('');
      setHelpOpen(false);
    } finally {
      setIsSendingFeedback(false);
    }
  };

  return (
    <div className="pb-32 lg:pb-12">
      <CollapsingHeader
        title={t.title}
        subtitle={`${studentName} · ${studentNumber ?? 'K12345678'}`}
        onOpenHeron={onOpenHeron}
        isProfileActive
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Digital ID + UMak Google Account + Install + Sign Out */}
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
              tapToFlipLabel={homeCopy.tapToFlip}
              tapToFrontLabel={homeCopy.tapToFront}
              compact
            />

            {/* UMak Google Account & Cloud Sync Card */}
            <section
              aria-label="UMak Google Account status"
              className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  {photoURL ? (
                    <img
                      src={photoURL}
                      alt={studentName}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-2xl object-cover border border-slate-200 dark:border-white/15"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-100 dark:bg-blue-500/20 text-xs font-extrabold text-[#1D4ED8] dark:text-[#FACC15]">
                      {(studentName || 'MH').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {authMode === 'firebase' ? studentName : 'Offline Guest Mode'}
                      </p>
                      {isUmakAccount && (
                        <SealCheck
                          className="h-4.5 w-4.5 shrink-0 text-emerald-600 dark:text-emerald-400"
                          weight="fill"
                          aria-label="UMak Google Verified"
                        />
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {email || 'Device-only storage · Not synced'}
                    </p>
                  </div>
                </div>
                {authMode === 'firebase' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 shrink-0">
                    <CloudCheck className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                    Synced
                  </span>
                )}
              </div>

              <div className="flex flex-col sm:flex-row xl:flex-col 2xl:flex-row gap-2">
                {!isUmakAccount && !isAdmin && onGoogleSignIn && (
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => void onGoogleSignIn(true)}
                    className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-3.5 text-xs font-semibold text-white hover:bg-[#1E40AF] active:scale-[0.97] transition whitespace-nowrap cursor-pointer disabled:opacity-50"
                  >
                    <SignIn className="h-4 w-4 shrink-0" weight="bold" aria-hidden="true" />
                    <span>
                      {isSigningIn
                        ? 'Connecting...'
                        : authMode === 'firebase'
                        ? 'Switch to @umak.edu.ph'
                        : 'Sign in with UMak Google'}
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={openEditIdSheet}
                  className="flex-1 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-2xl bg-slate-100 dark:bg-white/10 px-3.5 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.97] transition whitespace-nowrap cursor-pointer"
                >
                  <PencilSimple className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>Edit Digital ID</span>
                </button>
              </div>
            </section>

            {/* Private Admin Console Card — rendered strictly for verified admin */}
            {isAdmin && onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="w-full rounded-3xl p-4 text-left text-white border border-amber-300/35 shadow-sm flex items-center justify-between gap-3 hover:brightness-105 active:scale-[0.985] transition cursor-pointer"
                style={{
                  background:
                    'radial-gradient(circle at 88% 20%, rgba(250, 204, 21, 0.28), transparent 45%), linear-gradient(135deg, #0B1F4B 0%, #17388A 60%, #1D4ED8 100%)',
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FACC15] text-[#0B1F4B]">
                    <ShieldCheck className="h-6 w-6" weight="fill" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#FEF08A]">
                      Private Operator Access
                    </p>
                    <p className="text-sm font-extrabold truncate">Open Admin Console</p>
                    <p className="text-[11px] text-blue-100/90 truncate">
                      Feedback inbox, live advisories &amp; user directory
                    </p>
                  </div>
                </div>
                <CaretRight className="h-5 w-5 shrink-0 text-[#FACC15]" weight="bold" aria-hidden="true" />
              </button>
            )}

            <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 space-y-3 shadow-xs">
              <InstallCard variant="row" onToast={onToast} />

              {onOpenWhatsNew && (
                <button
                  type="button"
                  onClick={onOpenWhatsNew}
                  className="flex w-full min-h-[48px] items-center justify-between gap-2.5 rounded-2xl bg-blue-50/90 dark:bg-blue-500/12 border border-blue-200/80 dark:border-blue-400/25 px-3.5 text-left hover:bg-blue-100/80 dark:hover:bg-blue-500/20 active:scale-[0.98] transition cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Sparkle className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="fill" aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        What&apos;s New in UMak One
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        Release {latestVersionLabel} · See recent updates &amp; fixes
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {hasUnseenUpdate && (
                      <span className="rounded-full bg-[#FACC15] px-2 py-0.5 text-[10px] font-extrabold text-[#0B1F4B]">
                        New
                      </span>
                    )}
                    <CaretRight className="h-4 w-4 text-slate-400" weight="bold" aria-hidden="true" />
                  </div>
                </button>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-100 dark:bg-white/8 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.97] transition cursor-pointer"
                >
                  <Question className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>{t.helpFeedback}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setAboutOpen(true)}
                  className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-100 dark:bg-white/8 px-3 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.97] transition cursor-pointer"
                >
                  <Info className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>{t.about}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLegalTab('terms')}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 px-2.5 text-[11.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-[0.97] transition cursor-pointer"
                >
                  <FileText className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span className="whitespace-nowrap">Terms &amp; Conditions</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLegalTab('privacy')}
                  className="flex min-h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 px-2.5 text-[11.5px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-[0.97] transition cursor-pointer"
                >
                  <LockKey className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span className="whitespace-nowrap">Privacy Policy</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (onSignOut) {
                    void onSignOut();
                  } else {
                    signOut();
                    onToast('Signed out of UMak One', 'info');
                  }
                }}
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-rose-200 dark:border-rose-500/30 bg-rose-50/70 dark:bg-rose-500/10 px-4 text-sm font-semibold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-500/20 active:scale-[0.97] transition cursor-pointer"
              >
                <SignOut className="h-4.5 w-4.5" weight="bold" aria-hidden="true" />
                <span>{t.signOut}</span>
              </button>
            </div>

            {/* Creator Attribution & Unofficial Disclaimer */}
            <div className="rounded-2xl bg-slate-100/90 dark:bg-white/5 px-4 py-3 text-center space-y-1">
              <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                Created by <span className="text-[#1D4ED8] dark:text-[#FACC15]">{APP_CREATOR.name}</span> · {APP_CREATOR.version}
              </p>
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t.disclaimer}
              </p>
            </div>
          </div>

          {/* RIGHT COLUMN: Appearance, Language, Notifications, Favorites Manager */}
          <div className="xl:col-span-7 space-y-5">
            {/* Appearance & Language */}
            <section className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-5">
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-3">
                  {t.appearance}
                </h2>
                <div
                  role="radiogroup"
                  aria-label="Appearance theme"
                  className="grid grid-cols-3 gap-2"
                >
                  {(
                    [
                      { key: 'system', label: 'System', icon: Monitor },
                      { key: 'light', label: 'Light', icon: Sun },
                      { key: 'dark', label: 'Dark', icon: Moon },
                    ] as Array<{
                      key: ThemeMode;
                      label: string;
                      icon: React.ComponentType<{ className?: string; weight?: 'duotone' | 'fill' }>;
                    }>
                  ).map(({ key, label, icon: Icon }) => {
                    const active = theme === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setTheme(key);
                          void onPreferencesChanged?.();
                          onToast(`Appearance set to ${label}`, 'info');
                        }}
                        className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border text-xs font-semibold transition active:scale-[0.97] cursor-pointer ${
                          active
                            ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white shadow-sm'
                            : 'bg-slate-50 dark:bg-white/5 border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:border-[#1D4ED8]/40'
                        }`}
                      >
                        <Icon className="h-4.5 w-4.5" weight={active ? 'fill' : 'duotone'} aria-hidden="true" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <GlobeHemisphereWest className="h-5 w-5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                    <span className="text-sm font-bold text-slate-900 dark:text-white">
                      {t.language}
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="App language"
                    className="flex items-center gap-1 rounded-2xl bg-slate-100 dark:bg-white/10 p-1"
                  >
                    {(
                      [
                        { code: 'en', label: 'English' },
                        { code: 'fil', label: 'Filipino' },
                      ] as Array<{ code: Language; label: string }>
                    ).map(({ code, label }) => {
                      const active = language === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setLanguage(code);
                            void onPreferencesChanged?.();
                            onToast(`Language switched to ${label}`, 'success');
                          }}
                          className={`min-h-[42px] rounded-xl px-3.5 text-xs font-semibold transition cursor-pointer ${
                            active
                              ? 'bg-white dark:bg-[#1D4ED8] text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Notification Toggles */}
            <section className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-3">
              <div className="flex items-center gap-2">
                <Bell className="h-5 w-5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t.notifications}
                </h2>
              </div>
              <div className="divide-y divide-slate-100 dark:divide-white/8">
                {notifItems.map((item) => {
                  const checked = notificationPrefs[item.key];
                  return (
                    <div
                      key={item.key}
                      className="flex items-center justify-between gap-4 py-3 first:pt-1 last:pb-0"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {item.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {item.desc}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={checked}
                        aria-label={`Toggle ${item.label}`}
                        onClick={() => {
                          toggleNotificationPref(item.key);
                          void onPreferencesChanged?.();
                        }}
                        className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                          checked ? 'bg-[#1D4ED8]' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                            checked ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Favorites Manager */}
            <section className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Star className="h-5 w-5 text-amber-500 dark:text-[#FACC15]" weight="fill" aria-hidden="true" />
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {t.favoritesManager} ({favoriteLinks.length})
                  </h2>
                </div>
              </div>

              {favoriteLinks.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                  No favorites saved yet. Tap the star icon on any service to pin it here.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-white/8">
                  {favoriteLinks.map((link) => (
                    <li
                      key={link.id}
                      className="flex items-center justify-between gap-2 py-2.5 first:pt-1 last:pb-0"
                    >
                      <button
                        type="button"
                        onClick={() => onSelectLink(link)}
                        className="flex flex-1 min-h-[44px] items-center gap-3 text-left min-w-0 cursor-pointer"
                      >
                        <ServiceIconTile name={link.icon} category={link.category} size="sm" />
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {link.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                            {link.category}
                          </p>
                        </div>
                        <CaretRight className="ml-auto h-4 w-4 text-slate-400 shrink-0" weight="bold" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          (onToggleFavorite ?? toggleFavorite)(link.id);
                          onToast(`Removed ${link.title} from favorites`, 'info');
                        }}
                        aria-label={`Remove ${link.title} from favorites`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 transition cursor-pointer"
                      >
                        <Trash className="h-4.5 w-4.5" weight="duotone" aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </main>

      {/* Edit Digital ID Sheet */}
      <BottomSheet
        open={editIdOpen}
        onClose={() => setEditIdOpen(false)}
        title="Edit Digital ID"
        subtitle={
          draftRole === 'teacher'
            ? 'Customize your UMak One faculty pass details'
            : 'Customize your UMak One student pass details'
        }
        footer={
          <button
            type="submit"
            form="edit-digital-id-form"
            disabled={isSavingId}
            className="w-full min-h-[48px] rounded-2xl bg-[#1D4ED8] text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
          >
            {isSavingId ? 'Saving...' : 'Save Digital ID'}
          </button>
        }
      >
        <form id="edit-digital-id-form" onSubmit={handleSaveDigitalId} className="space-y-4">
          <div
            role="radiogroup"
            aria-label="Digital ID account type"
            className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/8 p-1"
          >
            {(
              [
                { id: 'student', label: 'Student' },
                { id: 'teacher', label: 'Teacher / Faculty' },
              ] as const
            ).map((opt) => {
              const active = draftRole === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    setDraftRole(opt.id);
                    setIdError(null);
                    if (opt.id === 'teacher') {
                      if (!isTeacherRole(draftYear)) {
                        setDraftYear('Faculty / Teacher');
                      }
                      if (!draftProgram.trim() || draftProgram === 'BS Computer Science') {
                        setDraftProgram('Faculty & Instruction');
                      }
                    } else {
                      if (isTeacherRole(draftYear)) {
                        setDraftYear('1st Year');
                      }
                      if (!draftProgram.trim() || draftProgram === 'Faculty & Instruction') {
                        setDraftProgram('BS Computer Science');
                      }
                    }
                  }}
                  className={`min-h-[38px] rounded-xl text-xs font-bold transition cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#1D4ED8] text-[#0B1F4B] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="edit-student-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Full Name
              </label>
              <input
                id="edit-student-name"
                type="text"
                maxLength={80}
                required
                value={draftName}
                onChange={(e) => setDraftName(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="edit-student-number"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                {draftRole === 'teacher' ? 'Faculty / Employee ID' : 'Student Number'}
              </label>
              <input
                id="edit-student-number"
                type="text"
                maxLength={32}
                required
                value={draftNumber}
                onChange={(e) => {
                  setDraftNumber(e.target.value);
                  if (idError) setIdError(null);
                }}
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm font-mono text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
              {idError && (
                <p role="alert" className="mt-1 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {idError}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-college"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              College / School / Institute
            </label>
            <div className="flex items-center gap-2.5">
              {(() => {
                const selectedUnit = CAMPUS_UNITS.find((u) => u.name === draftCollege);
                return (
                  <CollegeLogoBadge
                    acronym={selectedUnit?.acronym ?? 'UMAK'}
                    name={selectedUnit?.name ?? (draftCollege || 'University of Makati')}
                    logoUrl={selectedUnit?.logoUrl}
                    size="sm"
                    className="h-[46px] w-[46px] rounded-2xl"
                  />
                );
              })()}
              <select
                id="edit-college"
                value={draftCollege}
                onChange={(e) => setDraftCollege(e.target.value)}
                className="min-w-0 flex-1 min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              >
                {!CAMPUS_UNITS.some((u) => u.name === draftCollege) && draftCollege && (
                  <option value={draftCollege}>{draftCollege}</option>
                )}
                {(['College', 'School', 'Institute', 'Senior High'] as const).map((group) => (
                  <optgroup
                    key={group}
                    label={
                      group === 'College'
                        ? 'Colleges'
                        : group === 'School'
                        ? 'Schools'
                        : group === 'Institute'
                        ? 'Institutes'
                        : 'Senior High School'
                    }
                  >
                    {CAMPUS_UNITS.filter((unit) => unit.type === group).map((unit) => (
                      <option key={unit.id} value={unit.name}>
                        {unit.acronym} — {unit.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="edit-program"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                {draftRole === 'teacher' ? 'Department / Teaching Area' : 'Degree Program / Strand'}
              </label>
              <input
                id="edit-program"
                type="text"
                maxLength={120}
                required
                value={draftProgram}
                onChange={(e) => setDraftProgram(e.target.value)}
                placeholder={
                  draftRole === 'teacher'
                    ? 'e.g. Faculty & Instruction'
                    : 'e.g. BS Computer Science'
                }
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              />
            </div>
            <div>
              <label
                htmlFor="edit-year"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                {draftRole === 'teacher' ? 'Faculty Role' : 'Year Level'}
              </label>
              <select
                id="edit-year"
                value={draftYear}
                onChange={(e) => setDraftYear(e.target.value)}
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-[#08132B] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
              >
                {(draftRole === 'teacher'
                  ? TEACHER_ROLE_OPTIONS
                  : STUDENT_YEAR_LEVEL_OPTIONS
                ).map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
          </div>

        </form>
      </BottomSheet>

      {/* Help & Feedback Sheet */}
      <BottomSheet
        open={helpOpen}
        onClose={() => setHelpOpen(false)}
        title="Help & Feedback"
        subtitle="Report a broken UMak portal link or suggest an improvement"
        footer={
          <button
            type="submit"
            form="feedback-form"
            disabled={isSendingFeedback}
            className="w-full min-h-[48px] rounded-2xl bg-[#1D4ED8] text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
          >
            {isSendingFeedback ? 'Sending...' : 'Send Feedback'}
          </button>
        }
      >
        <form id="feedback-form" onSubmit={handleFeedbackSubmit} className="space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-slate-50 dark:bg-white/5 p-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <HeronMascot
              pose="typing-laptop"
              decorative
              className="h-14 w-16 shrink-0"
            />
            <p className="min-w-0">
              For official UMak email or portal password resets, contact the Information Technology Center at{' '}
              <a
                href="mailto:itc_support@umak.edu.ph"
                className="font-semibold text-[#1D4ED8] dark:text-[#FACC15] underline"
              >
                itc_support@umak.edu.ph
              </a>
              .
            </p>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
              Category
            </p>
            <div className="flex flex-wrap gap-2">
              {FEEDBACK_CATEGORIES.map(({ key, label }) => {
                const active = feedbackCategory === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFeedbackCategory(key)}
                    className={`min-h-[38px] rounded-xl px-3 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'bg-[#1D4ED8] text-white'
                        : 'bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="feedback-textarea"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
            >
              Your message
            </label>
            <textarea
              id="feedback-textarea"
              rows={4}
              required
              minLength={3}
              maxLength={1000}
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Share feedback about UMak One or report a link that needs verification..."
              className="w-full rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 p-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
            />
          </div>
        </form>
      </BottomSheet>

      {/* About UMak One Sheet */}
      <BottomSheet
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        title="About UMak One"
        subtitle={`Aim High, UMak · ${APP_CREATOR.version}`}
      >
        <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3.5 min-w-0">
              <HeronBadgeSvg className="h-14 w-14 rounded-2xl shrink-0" />
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 dark:text-white">UMak One</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Progressive Web App · Firebase Cloud Sync &amp; Offline Ready
                </p>
              </div>
            </div>
            <HeronMascot
              pose="love-heart-hands"
              eager
              decorative
              className="h-16 w-14 shrink-0"
            />
          </div>

          {/* Interactive 24-Pose UMak Heron Mascot Pack */}
          <HeronMascotGallery />

          {/* Creator Spotlight Card: SHIRO */}
          <div
            className="rounded-2xl p-4 text-white border border-white/15 shadow-sm flex items-center gap-3.5"
            style={{
              background:
                'radial-gradient(circle at 90% 20%, rgba(250, 204, 21, 0.25), transparent 45%), linear-gradient(135deg, #0B1F4B 0%, #17388A 58%, #1D4ED8 100%)',
            }}
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FACC15] text-[#0B1F4B] font-extrabold text-lg shadow-inner">
              S
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[10.5px] font-bold uppercase tracking-widest text-[#FEF08A]">
                App Creator
              </p>
              <p className="text-base font-extrabold tracking-tight text-white">
                {APP_CREATOR.name}
              </p>
              <p className="text-xs text-blue-100/90">
                {APP_CREATOR.role} · {APP_CREATOR.tagline}
              </p>
            </div>
            <Code className="h-5 w-5 shrink-0 text-[#FACC15]/80" weight="duotone" aria-hidden="true" />
          </div>

          <p>
            UMak One brings together official University of Makati student and faculty portals, admission links, office contacts, colleges, downloadable PDF forms, UMak Google account helpers, and the offline Ask Heron guide in a fast installable interface.
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                setAboutOpen(false);
                setLegalTab('terms');
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/10 px-3 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/15 transition cursor-pointer"
            >
              <FileText className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
              <span>Terms &amp; Conditions</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setAboutOpen(false);
                setLegalTab('privacy');
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/10 px-3 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/15 transition cursor-pointer"
            >
              <LockKey className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
              <span>Privacy Policy</span>
            </button>
          </div>

          <p className="rounded-2xl bg-amber-50 dark:bg-amber-400/10 border border-amber-200 dark:border-amber-400/25 p-3.5 text-xs font-medium text-amber-950 dark:text-[#FEF08A]">
            UMak One is an unofficial student project created by {APP_CREATOR.name}. All external links open official University of Makati pages in a new browser tab.
          </p>
        </div>
      </BottomSheet>

      {/* Terms & Conditions / Privacy Policy Sheet */}
      <LegalSheet
        open={!!legalTab}
        initialTab={legalTab ?? 'terms'}
        onClose={() => setLegalTab(null)}
      />

      {/* Virtual School ID Upload / Camera Capture & QR Studio */}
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

export default ProfileScreen;
