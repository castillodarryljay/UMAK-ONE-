import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookBookmark,
  CircleNotch,
  CloudCheck,
  IdentificationCard,
  ShieldCheck,
  WarningCircle,
  WifiSlash,
  X,
} from '@phosphor-icons/react';
import { HeronMascot } from '../components/HeronMascot';
import { LegalSheet } from '../components/LegalSheet';
import { HeronBadgeSvg } from '../components/ServiceIcon';
import { APP_CREATOR, type LegalDocTab } from '../data/legal';
import { validateStudentNumber, type AccountRole } from '../lib/umakLogic';

interface LoginScreenProps {
  onLogin: (studentNumber: string, studentName?: string, role?: AccountRole) => void;
  onGoogleSignIn: (preferUmakDomain?: boolean) => Promise<boolean>;
  isSigningIn: boolean;
  isOnline?: boolean;
  authError?: string | null;
  onClearAuthError?: () => void;
}

const GoogleMark: React.FC = () => (
  <svg className="h-4.5 w-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.4v3.09A12 12 0 0 0 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.39 14.33a7.2 7.2 0 0 1 0-4.66V6.58H1.4a12 12 0 0 0 0 10.84l3.99-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.4 6.58l3.99 3.09A7.17 7.17 0 0 1 12 4.75z"
    />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onLogin,
  onGoogleSignIn,
  isSigningIn,
  isOnline = true,
  authError = null,
  onClearAuthError,
}) => {
  const [role, setRole] = useState<AccountRole>('student');
  const [studentNumber, setStudentNumber] = useState('');
  const [studentName, setStudentName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [activeProvider, setActiveProvider] = useState<'umak' | 'other' | null>(null);
  const [legalTab, setLegalTab] = useState<LegalDocTab | null>(null);

  const handleGoogleClick = async (preferUmakDomain: boolean) => {
    setActiveProvider(preferUmakDomain ? 'umak' : 'other');
    try {
      await onGoogleSignIn(preferUmakDomain);
    } finally {
      setActiveProvider(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateStudentNumber(studentNumber, role);
    if (!validation.valid) {
      setError(
        validation.error ??
          (role === 'teacher'
            ? 'Please enter your faculty or employee ID.'
            : 'Please enter your student number.')
      );
      return;
    }
    setError(null);
    onClearAuthError?.();
    onLogin(validation.normalized, studentName.trim() || undefined, role);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:grid lg:grid-cols-12 bg-slate-50 dark:bg-[#060E21] pb-safe">
      {/* Compact Brand Header on Mobile/Tablet, Full Split Hero Panel on Desktop (lg+) */}
      <header
        className="relative overflow-hidden lg:col-span-6 flex flex-col justify-between px-5 pt-[calc(1.25rem+env(safe-area-inset-top,0px))] pb-6 sm:px-8 sm:pt-7 sm:pb-7 lg:px-14 lg:py-12 text-white rounded-b-[28px] lg:rounded-b-none lg:rounded-r-[40px] shrink-0"
        style={{
          background:
            'radial-gradient(circle at 86% 18%, rgba(250, 204, 21, 0.28), transparent 44%), linear-gradient(150deg, #0B1F4B 0%, #163787 52%, #1D4ED8 100%)',
        }}
      >
        <div className="mx-auto lg:mx-0 w-full max-w-md lg:max-w-lg">
          {/* Compact Mobile & Desktop Brand Bar */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <HeronBadgeSvg className="h-10 w-10 sm:h-11 sm:w-11 lg:h-14 lg:w-14 shrink-0 rounded-xl lg:rounded-2xl shadow-md" />
              <div className="min-w-0">
                <p className="text-[10.5px] lg:text-xs font-semibold tracking-widest text-[#FEF08A] uppercase leading-none">
                  Aim High, UMak
                </p>
                <p className="mt-0.5 text-lg lg:text-xl font-extrabold tracking-tight leading-tight">
                  UMak One
                </p>
              </div>
            </div>
            <HeronMascot
              pose="wave-hello"
              eager
              className="h-16 w-16 sm:h-20 sm:w-20 shrink-0 lg:hidden drop-shadow-[0_10px_18px_rgba(6,14,33,0.45)]"
            />
          </div>

          {/* Mobile/Tablet concise subline (keeps header sleek and compact) */}
          <p className="mt-2.5 text-xs sm:text-sm text-blue-100/90 leading-relaxed lg:hidden">
            Connect your <strong className="text-[#FEF08A]">@umak.edu.ph</strong> Google account for TBL Hub, UMak Email, and cloud-synced portals.
          </p>

          {/* Desktop Rich Hero Copy & Highlights */}
          <div className="hidden lg:block">
            <div className="mt-7 flex items-center justify-between gap-4">
              <div className="min-w-0 flex-1">
                <h2 className="text-3xl xl:text-4xl font-extrabold tracking-tight leading-tight text-balance">
                  Your University of Makati companion, synced everywhere
                </h2>
                <p className="mt-3 text-sm xl:text-base text-blue-100/90 leading-relaxed">
                  Sign in with your <strong className="text-[#FEF08A]">@umak.edu.ph</strong> Google Workspace account to connect TBL Hub, UMak Email, cloud-synced favorites, and your offline QR Digital ID.
                </p>
              </div>
              <HeronMascot
                pose="wave-hello"
                eager
                className="h-36 w-32 xl:h-44 xl:w-36 shrink-0 drop-shadow-[0_14px_26px_rgba(6,14,33,0.45)]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 mt-8">
              {[
                {
                  icon: BookBookmark,
                  title: 'Ready for TBL Hub & UMak Gmail',
                  desc: 'Connect your @umak.edu.ph Google account for 1-tap inbox routing and portal helpers.',
                },
                {
                  icon: CloudCheck,
                  title: 'Cloud Synced via Firebase',
                  desc: 'Your Digital ID details, pinned portals, and preferences sync seamlessly across phone and laptop.',
                },
                {
                  icon: IdentificationCard,
                  title: 'Offline-First Digital Pass',
                  desc: 'Keep your QR ID, campus directory, and saved links accessible even without Wi-Fi.',
                },
              ].map(({ icon: Icon, title, desc }) => (
                <div
                  key={title}
                  className="flex items-start gap-3.5 rounded-2xl bg-white/8 border border-white/12 p-3.5 backdrop-blur-md"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FACC15] text-[#0B1F4B]">
                    <Icon className="h-5 w-5" weight="duotone" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-white">{title}</p>
                    <p className="mt-0.5 text-xs text-blue-100/85 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <p className="hidden lg:block text-xs text-blue-100/75 pt-6">
          Created by <strong className="text-[#FEF08A] font-bold">{APP_CREATOR.name}</strong> · UMak One is an unofficial companion built for University of Makati students and faculty.
        </p>
      </header>

      {/* Auth Panel — Clean spacing, zero overlap with header, always scrollable */}
      <main className="relative z-10 lg:col-span-6 flex flex-1 items-start lg:items-center justify-center px-4 sm:px-6 pt-5 pb-10 lg:py-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24 }}
          className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 sm:p-7 shadow-lg space-y-5"
        >
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Sign in to UMak One
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Recommended for TBL Hub, UMak Gmail, and cross-device cloud sync.
            </p>
          </div>

          {!isOnline && (
            <div
              role="status"
              className="flex items-start gap-2.5 rounded-2xl bg-amber-50 dark:bg-amber-400/10 border border-amber-200 dark:border-amber-400/25 p-3 text-xs text-amber-900 dark:text-[#FEF08A] leading-relaxed"
            >
              <WifiSlash className="h-4.5 w-4.5 shrink-0 mt-0.5" weight="bold" aria-hidden="true" />
              <span>
                You&apos;re offline. Google Sign-In needs internet, or enter your Student Number or Faculty ID below for instant offline access.
              </span>
            </div>
          )}

          {/* Primary Firebase UMak Google Sign-In */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleGoogleClick(true)}
              className="flex w-full min-h-[50px] items-center justify-center gap-3 rounded-2xl bg-[#1D4ED8] px-4 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:bg-[#1E40AF] active:scale-[0.97] transition whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-[#1D4ED8]">
                {isSigningIn && activeProvider !== 'other' ? (
                  <CircleNotch className="h-4.5 w-4.5 animate-spin" weight="bold" aria-hidden="true" />
                ) : (
                  <GoogleMark />
                )}
              </span>
              <span>
                {isSigningIn && activeProvider !== 'other'
                  ? 'Opening Google Sign-In...'
                  : 'Sign in with UMak Google'}
              </span>
            </button>

            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void handleGoogleClick(false)}
              className="flex w-full min-h-[46px] items-center justify-center gap-2.5 rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-[0.98] transition whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              {isSigningIn && activeProvider === 'other' ? (
                <CircleNotch className="h-4 w-4 animate-spin text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
              ) : (
                <GoogleMark />
              )}
              <span>
                {isSigningIn && activeProvider === 'other'
                  ? 'Opening Google Sign-In...'
                  : 'Use another Google account'}
              </span>
            </button>

            {authError && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-2xl bg-rose-50 dark:bg-rose-500/12 border border-rose-200 dark:border-rose-400/25 p-3 text-xs text-rose-800 dark:text-rose-200 leading-relaxed"
              >
                <WarningCircle className="h-4.5 w-4.5 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" weight="duotone" aria-hidden="true" />
                <span className="flex-1">{authError}</span>
                {onClearAuthError && (
                  <button
                    type="button"
                    onClick={onClearAuthError}
                    aria-label="Dismiss sign-in message"
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full hover:bg-rose-200/60 dark:hover:bg-white/10 transition cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Divider */}
          <div className="relative flex items-center py-0.5">
            <div className="flex-1 border-t border-slate-200 dark:border-white/10" />
            <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Or continue offline
            </span>
            <div className="flex-1 border-t border-slate-200 dark:border-white/10" />
          </div>

          {/* Offline Student Number / Faculty ID Login */}
          <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
            <div
              role="radiogroup"
              aria-label="Account role"
              className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/8 p-1"
            >
              {(
                [
                  { id: 'student', label: 'Student' },
                  { id: 'teacher', label: 'Teacher / Faculty' },
                ] as const
              ).map((option) => {
                const active = role === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setRole(option.id);
                      if (error) setError(null);
                    }}
                    className={`min-h-[38px] rounded-xl text-xs font-bold transition cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#1D4ED8] text-[#0B1F4B] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div>
              <label
                htmlFor="student-number-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                {role === 'teacher' ? 'Faculty / Employee ID' : 'Student Number'}{' '}
                <span className="text-rose-500">*</span>
              </label>
              <input
                id="student-number-input"
                type="text"
                autoComplete="username"
                value={studentNumber}
                onChange={(e) => {
                  setStudentNumber(e.target.value);
                  if (error) setError(null);
                  if (authError) onClearAuthError?.();
                }}
                placeholder={role === 'teacher' ? 'e.g. F-2026-0142' : 'e.g. K12345678'}
                aria-invalid={!!error}
                aria-describedby={error ? 'student-number-error' : 'student-number-hint'}
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-4 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
              {error ? (
                <p
                  id="student-number-error"
                  role="alert"
                  className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                >
                  {error}
                </p>
              ) : (
                <p
                  id="student-number-hint"
                  className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400"
                >
                  {role === 'teacher'
                    ? 'Quick device-only access for UMak teachers and faculty.'
                    : 'Quick device-only access without Google sign-in.'}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="student-name-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Display Name <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <input
                id="student-name-input"
                type="text"
                autoComplete="name"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder={role === 'teacher' ? 'e.g. Prof. Maria Santos' : 'e.g. Juan Dela Cruz'}
                className="w-full min-h-[46px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-900 dark:bg-[#FACC15] px-5 text-sm font-bold text-white dark:text-[#0B1F4B] hover:opacity-90 active:scale-[0.97] transition cursor-pointer"
            >
              <span>Enter UMak One</span>
              <ArrowRight className="h-4 w-4" weight="bold" aria-hidden="true" />
            </button>
          </form>

          {/* Terms & Privacy Agreement */}
          <p className="text-center text-[11.5px] text-slate-500 dark:text-slate-400 leading-relaxed">
            By continuing, you agree to UMak One&apos;s{' '}
            <button
              type="button"
              onClick={() => setLegalTab('terms')}
              className="font-semibold text-[#1D4ED8] dark:text-[#FACC15] underline underline-offset-2 hover:opacity-80 cursor-pointer"
            >
              Terms &amp; Conditions
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => setLegalTab('privacy')}
              className="font-semibold text-[#1D4ED8] dark:text-[#FACC15] underline underline-offset-2 hover:opacity-80 cursor-pointer"
            >
              Privacy Policy
            </button>
            .
          </p>

          <div className="flex items-start gap-2.5 rounded-2xl bg-slate-50 dark:bg-white/5 p-3 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <ShieldCheck className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15] mt-0.5" weight="duotone" aria-hidden="true" />
            <span>
              UMak One is an unofficial student project created by{' '}
              <strong className="text-slate-900 dark:text-white">{APP_CREATOR.name}</strong>. Sign-in uses Firebase Google Authentication and never stores your OLROG or OLEA password.
            </span>
          </div>
        </motion.div>
      </main>

      <LegalSheet
        open={!!legalTab}
        initialTab={legalTab ?? 'terms'}
        onClose={() => setLegalTab(null)}
      />
    </div>
  );
};
