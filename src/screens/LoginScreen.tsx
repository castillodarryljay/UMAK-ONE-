import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookMarked,
  Cloud,
  IdCard,
  ShieldCheck,
} from 'lucide-react';
import { HeronBadgeSvg } from '../components/ServiceIcon';
import { validateStudentNumber } from '../lib/umakLogic';

interface LoginScreenProps {
  onLogin: (studentNumber: string, studentName?: string) => void;
  onGoogleSignIn: (preferUmakDomain?: boolean) => Promise<boolean>;
  isSigningIn: boolean;
}

const GoogleMark: React.FC = () => (
  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
}) => {
  const [studentNumber, setStudentNumber] = useState('');
  const [studentName, setStudentName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateStudentNumber(studentNumber);
    if (!validation.valid) {
      setError(validation.error ?? 'Please enter your student number.');
      return;
    }
    setError(null);
    onLogin(validation.normalized, studentName.trim() || undefined);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:grid lg:grid-cols-12 bg-slate-50 dark:bg-[#060E21] pt-safe pb-safe">
      {/* Hero Brand Panel (Top banner on mobile, left full-height panel on desktop) */}
      <div
        className="relative overflow-hidden lg:col-span-6 xl:col-span-6 flex flex-col justify-between px-6 py-10 sm:px-10 lg:px-14 lg:py-14 text-white rounded-b-[36px] lg:rounded-b-none lg:rounded-r-[44px]"
        style={{
          background:
            'radial-gradient(circle at 84% 18%, rgba(250, 204, 21, 0.28), transparent 44%), linear-gradient(150deg, #0B1F4B 0%, #163787 52%, #1D4ED8 100%)',
        }}
      >
        <div className="mx-auto lg:mx-0 w-full max-w-md lg:max-w-lg">
          <div className="flex items-center gap-3">
            <HeronBadgeSvg className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl shadow-lg" />
            <div>
              <p className="text-xs font-semibold tracking-widest text-[#FEF08A] uppercase">
                Aim High, UMak
              </p>
              <p className="text-lg font-extrabold tracking-tight">UMak One</p>
            </div>
          </div>

          <h1 className="mt-6 lg:mt-10 text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight text-balance">
            Your University of Makati companion, synced everywhere
          </h1>
          <p className="mt-3 text-sm sm:text-base text-blue-100/90 leading-relaxed">
            Sign in with your <strong className="text-[#FEF08A]">@umak.edu.ph</strong> Google Workspace account to connect TBL Hub, UMak Email, cloud-synced favorites, and your offline QR Digital ID.
          </p>

          {/* Desktop Feature Highlights */}
          <div className="hidden lg:grid grid-cols-1 gap-3.5 mt-10">
            {[
              {
                icon: BookMarked,
                title: 'Ready for TBL Hub & UMak Gmail',
                desc: 'Connect your @umak.edu.ph Google account for 1-tap inbox routing and portal helpers.',
              },
              {
                icon: Cloud,
                title: 'Cloud Synced via Firebase',
                desc: 'Your Digital ID details, pinned portals, and preferences sync seamlessly across phone and laptop.',
              },
              {
                icon: IdCard,
                title: 'Offline-First Digital Pass',
                desc: 'Keep your QR ID, campus directory, and saved links accessible even without Wi-Fi.',
              },
            ].map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="flex items-start gap-3.5 rounded-2xl bg-white/8 border border-white/12 p-4 backdrop-blur-md"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FACC15] text-[#0B1F4B]">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">{title}</p>
                  <p className="mt-0.5 text-xs text-blue-100/85 leading-relaxed">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="hidden lg:block text-xs text-blue-100/70 pt-8">
          UMak One is an unofficial student project built for University of Makati Herons.
        </p>
      </div>

      {/* Auth Panel (Centered on desktop, stacked seamlessly on mobile) */}
      <main className="lg:col-span-6 xl:col-span-6 flex flex-1 items-center justify-center px-4 sm:px-6 -mt-7 lg:mt-0 pb-10 lg:py-12">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-6 sm:p-7 shadow-xl space-y-5"
        >
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              Sign in to UMak One
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Recommended for TBL Hub, UMak Gmail, and cross-device cloud sync.
            </p>
          </div>

          {/* Primary Firebase UMak Google Sign-In */}
          <div className="space-y-2.5">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void onGoogleSignIn(true)}
              className="flex w-full min-h-[52px] items-center justify-center gap-3 rounded-2xl bg-[#1D4ED8] px-5 text-sm font-bold text-white shadow-lg shadow-blue-600/25 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white">
                <GoogleMark />
              </span>
              <span>
                {isSigningIn ? 'Opening Google Sign-In...' : 'Sign in with UMak Google'}
              </span>
            </button>

            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void onGoogleSignIn(false)}
              className="flex w-full min-h-[46px] items-center justify-center gap-2.5 rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 active:scale-[0.98] transition cursor-pointer disabled:opacity-60"
            >
              <GoogleMark />
              <span>Use another Google account (Applicants / Alumni)</span>
            </button>
          </div>

          {/* Divider */}
          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-slate-200 dark:border-white/10" />
            <span className="px-3 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Or continue offline
            </span>
            <div className="flex-1 border-t border-slate-200 dark:border-white/10" />
          </div>

          {/* Offline Student Number Login */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="student-number-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
              >
                Student Number <span className="text-rose-500">*</span>
              </label>
              <input
                id="student-number-input"
                type="text"
                autoComplete="username"
                value={studentNumber}
                onChange={(e) => {
                  setStudentNumber(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="e.g. K12345678"
                aria-invalid={!!error}
                aria-describedby={error ? 'student-number-error' : 'student-number-hint'}
                className="w-full min-h-[48px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-4 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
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
                  Quick device-only access without Google sign-in.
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
                placeholder="e.g. Juan Dela Cruz"
                className="w-full min-h-[48px] rounded-2xl border border-slate-200 dark:border-white/15 bg-slate-50 dark:bg-white/5 px-4 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
              />
            </div>

            <button
              type="submit"
              className="w-full inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-900 dark:bg-[#FACC15] px-5 text-sm font-bold text-white dark:text-[#0B1F4B] hover:opacity-90 active:scale-[0.97] transition cursor-pointer"
            >
              <span>Enter UMak One</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          <div className="flex items-start gap-2.5 rounded-2xl bg-slate-50 dark:bg-white/5 p-3 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#FACC15] mt-0.5" aria-hidden="true" />
            <span>
              UMak One is an unofficial student project. Sign-in uses Firebase Google Authentication and never stores your OLROG or OLEA password.
            </span>
          </div>
        </motion.div>
      </main>
    </div>
  );
};
