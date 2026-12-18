import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowSquareOut,
  CaretDown,
  Check,
  CopySimple,
  DownloadSimple,
  EnvelopeSimple,
  FileArrowDown,
  LinkSimple,
  ShieldCheck,
  SignIn,
  Trash,
  WarningCircle,
  X,
} from '@phosphor-icons/react';
import type { UmakDownloadableForm } from '../data/forms';
import {
  buildFormDownloadActions,
  isSafeFormResourceUrl,
} from '../lib/umakFormsSync';

interface FormDownloadSheetProps {
  form: UmakDownloadableForm | null;
  resolvedLiveUrl?: string | null;
  customDirectUrl?: string | null;
  signedInGoogleEmail?: string | null;
  onGoogleSignIn?: () => void;
  onClose: () => void;
  onSaveOfflineChecklist: (form: UmakDownloadableForm) => void;
  onCopyLink: (form: UmakDownloadableForm, url: string) => void;
  onSaveCustomDirectUrl: (formId: string, url: string | null) => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
}

export const FormDownloadSheet: React.FC<FormDownloadSheetProps> = ({
  form,
  resolvedLiveUrl,
  customDirectUrl,
  signedInGoogleEmail,
  onGoogleSignIn,
  onClose,
  onSaveOfflineChecklist,
  onCopyLink,
  onSaveCustomDirectUrl,
  onToast,
}) => {
  const [showPinEditor, setShowPinEditor] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!form) return;
    setShowPinEditor(false);
    setPinInput(customDirectUrl || '');
    setPinError(null);
    setCopied(false);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
      copyTimerRef.current = null;
    }
  }, [form, customDirectUrl]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!form) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [form, onClose]);

  if (typeof document === 'undefined') return null;

  const actions = form
    ? buildFormDownloadActions(form, {
        resolvedLiveUrl,
        customDirectUrl,
        signedInGoogleEmail,
      })
    : null;

  const handleSavePinnedUrl = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const trimmed = pinInput.trim();
    if (!trimmed) {
      onSaveCustomDirectUrl(form.id, null);
      setPinError(null);
      setShowPinEditor(false);
      onToast('Cleared custom direct form link', 'info');
      return;
    }
    if (!isSafeFormResourceUrl(trimmed)) {
      setPinError(
        'Please paste an official umak.edu.ph, drive.google.com, docs.google.com, or forms.gle link.'
      );
      return;
    }
    onSaveCustomDirectUrl(form.id, trimmed);
    setPinError(null);
    setShowPinEditor(false);
    onToast(`Saved direct download link for ${form.code || form.title}`, 'success');
  };

  const sheetContent = (
    <AnimatePresence>
      {form && actions && (
        <div
          className="fixed inset-0 z-[110] flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="form-download-sheet-title"
          data-testid="form-download-sheet"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#060E21]/70"
          />

          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.985 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.985 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 flex w-full max-w-lg max-h-[88dvh] flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/12 shadow-2xl transform-gpu"
          >
            {/* Mobile Drag Handle */}
            <div className="flex justify-center pt-2.5 pb-1 sm:hidden">
              <div className="h-1.5 w-11 rounded-full bg-slate-300 dark:bg-white/20" />
            </div>

            {/* Header */}
            <div className="flex items-start justify-between gap-3 px-5 pt-3 pb-4 border-b border-slate-100 dark:border-white/10">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  {form.code && (
                    <span className="rounded-lg bg-[#0B1F4B] dark:bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-bold text-white">
                      {form.code}
                    </span>
                  )}
                  <span className="rounded-lg bg-blue-50 dark:bg-blue-500/18 px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300">
                    {form.format}
                  </span>
                  {form.requiresUmakGmail && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-500/18 px-2 py-0.5 text-[10.5px] font-semibold text-emerald-700 dark:text-emerald-300">
                      <ShieldCheck className="h-3 w-3" weight="fill" aria-hidden="true" />
                      UMak Gmail
                    </span>
                  )}
                </div>
                <h2
                  id="form-download-sheet-title"
                  className="mt-2 text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug"
                >
                  {form.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {form.groupLabel} · {form.office}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close download options"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/15 cursor-pointer"
              >
                <X className="h-4.5 w-4.5" weight="bold" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4 space-y-3.5 pb-[calc(1.25rem+env(safe-area-inset-bottom,0px))]">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Choose how to download or open this form
              </p>

              {/* 1. Direct Download (when a verified direct PDF or Drive/Docs export link exists) */}
              {actions.hasDirectFile && actions.directDownloadUrl && !actions.isGoogleHosted && (
                <a
                  href={actions.directDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download
                  className="flex w-full min-h-[58px] items-center justify-between gap-3 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-3 text-white shadow-sm active:scale-[0.985] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/18">
                      <DownloadSimple className="h-5 w-5" weight="bold" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-tight">
                        Download {form.format} Directly
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-blue-100 truncate">
                        Instant direct download from official umak.edu.ph
                      </p>
                    </div>
                  </div>
                  <ArrowSquareOut className="h-4.5 w-4.5 shrink-0" weight="bold" aria-hidden="true" />
                </a>
              )}

              {/* 1b. Primary Official UMak Page CTA when form lives directly on umak.edu.ph without a direct file URL */}
              {!actions.hasDirectFile && !actions.isGoogleHosted && (
                <a
                  href={actions.directOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="official-umak-form-link"
                  className="flex w-full min-h-[58px] items-center justify-between gap-3 rounded-2xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-4 py-3 text-white shadow-sm active:scale-[0.985] transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/18 text-white">
                      <DownloadSimple className="h-5 w-5" weight="bold" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-tight">
                        Open Official UMak File ({form.actionLabel})
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-blue-100 truncate">
                        Jumps straight to {form.code || form.title} on umak.edu.ph
                      </p>
                    </div>
                  </div>
                  <ArrowSquareOut className="h-4.5 w-4.5 shrink-0" weight="bold" aria-hidden="true" />
                </a>
              )}

              {/* 2. Google Account Open / Download (auto-uses logged-in UMak One Google account) */}
              <div className="space-y-2">
                <a
                  href={
                    actions.isGoogleHosted
                      ? actions.gmailPrimaryDownloadUrl
                      : actions.gmailPrimaryOpenUrl
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="select-gmail-download-link"
                  className={`flex w-full min-h-[58px] items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-sm active:scale-[0.985] transition ${
                    form.requiresUmakGmail || actions.isGoogleHosted
                      ? 'bg-gradient-to-r from-[#0B1F4B] to-[#1D4ED8] text-white hover:brightness-110'
                      : actions.hasDirectFile
                      ? 'bg-blue-50/90 dark:bg-blue-500/15 border border-blue-200 dark:border-blue-400/30 text-slate-900 dark:text-white hover:bg-blue-100/80 dark:hover:bg-blue-500/22'
                      : 'bg-white dark:bg-white/6 border border-slate-200 dark:border-white/12 text-slate-900 dark:text-white hover:border-[#1D4ED8]/50'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        form.requiresUmakGmail || actions.isGoogleHosted
                          ? 'bg-[#FACC15] text-[#0B1F4B]'
                          : actions.hasDirectFile
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-blue-50 dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#FACC15]'
                      }`}
                    >
                      <EnvelopeSimple className="h-5 w-5" weight="duotone" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-tight truncate">
                        {actions.signedInGoogleEmail
                          ? actions.isGoogleHosted
                            ? `Download with ${actions.signedInGoogleEmail}`
                            : actions.hasDirectFile
                            ? `Open / Download with ${actions.signedInGoogleEmail}`
                            : `Search Drive with ${actions.signedInGoogleEmail}`
                          : actions.isGoogleHosted
                          ? 'Select Gmail Account & Download'
                          : actions.hasDirectFile
                          ? 'Select Gmail Account to Open / Download'
                          : 'Search Google Drive for a Copy'}
                      </p>
                      <p
                        className={`mt-0.5 text-[11.5px] leading-snug ${
                          form.requiresUmakGmail || actions.isGoogleHosted
                            ? 'text-blue-100'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {actions.signedInGoogleEmail
                          ? actions.hasDirectFile
                            ? 'Automatically uses the Google account logged into UMak One'
                            : 'Search your signed-in UMak / Gmail Google Drive for this form'
                          : actions.hasDirectFile
                          ? 'Pick your Gmail or @umak.edu.ph account via Google Account Chooser'
                          : 'Pick your Gmail or @umak.edu.ph account to search Drive for this form'}
                      </p>
                    </div>
                  </div>
                  <ArrowSquareOut className="h-4.5 w-4.5 shrink-0" weight="bold" aria-hidden="true" />
                </a>

                {/* When Google-hosted, also allow opening/viewing in Google Docs/Drive with the same Google account */}
                {actions.isGoogleHosted && (
                  <a
                    href={actions.gmailPrimaryOpenUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex w-full min-h-[44px] items-center justify-between gap-2 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200/75 dark:hover:bg-white/15 px-3.5 py-2 text-xs font-semibold text-slate-800 dark:text-slate-200 transition"
                  >
                    <span className="truncate">
                      {actions.signedInGoogleEmail
                        ? `View / Make a Copy in Drive (${actions.signedInGoogleEmail})`
                        : 'Select Gmail & View / Make a Copy in Drive'}
                    </span>
                    <ArrowSquareOut className="h-4 w-4 shrink-0" weight="bold" aria-hidden="true" />
                  </a>
                )}

                {/* Logged-in users get a subtle option to pick another Gmail account if needed */}
                {actions.signedInGoogleEmail ? (
                  <a
                    href={
                      actions.isGoogleHosted
                        ? actions.gmailChooserDownloadUrl
                        : actions.gmailChooserOpenUrl
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="switch-gmail-account-link"
                    className="flex w-full min-h-[40px] items-center justify-between gap-2 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10 px-3.5 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 transition"
                  >
                    <span>Use a different Gmail account</span>
                    <ArrowSquareOut className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
                  </a>
                ) : (
                  onGoogleSignIn && (
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="flex w-full min-h-[42px] items-center justify-center gap-2 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-400/30 px-3.5 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-200 hover:brightness-95 transition cursor-pointer"
                    >
                      <SignIn className="h-4 w-4 shrink-0" weight="bold" aria-hidden="true" />
                      <span>Sign in with Google in UMak One to auto-use your account</span>
                    </button>
                  )
                )}
              </div>

              {/* 3. Open Official UMak Form File / Viewer Link for Google-hosted files */}
              {actions.isGoogleHosted && (
                <a
                  href={actions.directOpenUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="official-umak-form-link"
                  className="flex w-full min-h-[58px] items-center justify-between gap-3 rounded-2xl px-4 py-3 active:scale-[0.985] transition bg-white dark:bg-white/6 border border-slate-200 dark:border-white/12 text-slate-900 dark:text-white hover:border-[#1D4ED8]/50"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#FACC15]">
                      <DownloadSimple className="h-5 w-5" weight="bold" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-tight">
                        Open {form.format} Directly
                      </p>
                      <p className="mt-0.5 text-[11.5px] leading-snug text-slate-500 dark:text-slate-400">
                        Opens {form.code || form.title} directly in your browser
                      </p>
                    </div>
                  </div>
                  <ArrowSquareOut className="h-4.5 w-4.5 shrink-0" weight="bold" aria-hidden="true" />
                </a>
              )}

              {/* 4. Instant Offline Downloadable Checklist + Copy Link Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSaveOfflineChecklist(form)}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-white/10 dark:hover:bg-white/15 px-3.5 text-xs font-bold text-slate-800 dark:text-slate-100 active:scale-[0.98] transition cursor-pointer"
                >
                  <FileArrowDown className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>Save Offline Checklist</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCopyLink(form, actions.directDownloadUrl || actions.directOpenUrl);
                    setCopied(true);
                    if (copyTimerRef.current !== null) {
                      window.clearTimeout(copyTimerRef.current);
                    }
                    copyTimerRef.current = window.setTimeout(() => {
                      setCopied(false);
                      copyTimerRef.current = null;
                    }, 1800);
                  }}
                  className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-slate-100 hover:bg-slate-200/80 dark:bg-white/10 dark:hover:bg-white/15 px-3.5 text-xs font-bold text-slate-800 dark:text-slate-100 active:scale-[0.98] transition cursor-pointer"
                >
                  {copied ? (
                    <Check className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" weight="bold" aria-hidden="true" />
                  ) : (
                    <CopySimple className="h-4.5 w-4.5 text-slate-600 dark:text-slate-300" weight="bold" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Link Copied' : 'Copy Official Link'}</span>
                </button>
              </div>

              {/* Important Notice (e.g., CLP-QF-11 paper-based reminder) */}
              {form.importantNotice && (
                <div className="rounded-2xl bg-amber-50 dark:bg-amber-400/15 border border-amber-200 dark:border-amber-400/30 p-3 flex items-start gap-2.5">
                  <WarningCircle
                    className="h-4.5 w-4.5 shrink-0 text-amber-700 dark:text-[#FACC15] mt-0.5"
                    weight="fill"
                    aria-hidden="true"
                  />
                  <p className="text-xs font-medium text-amber-950 dark:text-amber-100 leading-relaxed">
                    {form.importantNotice}
                  </p>
                </div>
              )}

              {/* Filing Instructions */}
              <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/75 dark:border-white/10 p-3.5 space-y-2">
                <p className="text-xs font-bold text-slate-900 dark:text-white">
                  Quick Steps &amp; Office Notes
                </p>
                {form.note && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {form.note}
                  </p>
                )}
                <ol className="list-decimal pl-4 space-y-1 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                  {form.instructions.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
                {(form.contactEmail || form.contactPhone) && (
                  <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 flex flex-wrap gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                    {form.contactEmail && <span>Email: {form.contactEmail}</span>}
                    {form.contactPhone && <span>Tel: {form.contactPhone}</span>}
                  </div>
                )}
              </div>

              {/* Optional Pin Direct Drive / PDF URL for 1-Tap Direct Download */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 p-3">
                <button
                  type="button"
                  aria-expanded={showPinEditor}
                  onClick={() => setShowPinEditor((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <LinkSimple className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
                    <span>
                      {customDirectUrl
                        ? 'Direct Drive / PDF link saved on this device'
                        : 'Have the direct Drive / PDF link? Pin it for 1-tap download'}
                    </span>
                  </span>
                  <CaretDown
                    className={`h-3.5 w-3.5 transition-transform ${showPinEditor ? 'rotate-180' : ''}`}
                    weight="bold"
                    aria-hidden="true"
                  />
                </button>

                {showPinEditor && (
                  <form onSubmit={handleSavePinnedUrl} className="mt-3 space-y-2">
                    <label htmlFor="pin-direct-form-url" className="sr-only">
                      Direct Google Drive or UMak PDF URL
                    </label>
                    <input
                      id="pin-direct-form-url"
                      type="url"
                      value={pinInput}
                      onChange={(e) => {
                        setPinInput(e.target.value);
                        setPinError(null);
                      }}
                      placeholder="https://drive.google.com/file/d/... or https://www.umak.edu.ph/..."
                      className="w-full min-h-[42px] rounded-xl bg-slate-50 dark:bg-[#060E21] border border-slate-200 dark:border-white/12 px-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#1D4ED8] dark:focus:border-[#FACC15] focus:outline-none"
                    />
                    {pinError && (
                      <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                        {pinError}
                      </p>
                    )}
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        className="flex-1 min-h-[38px] rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-3 text-xs font-bold text-white cursor-pointer"
                      >
                        Save Direct Link
                      </button>
                      {customDirectUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            onSaveCustomDirectUrl(form.id, null);
                            setPinInput('');
                            setShowPinEditor(false);
                            onToast('Removed saved direct link', 'info');
                          }}
                          aria-label="Remove saved direct link"
                          className="inline-flex h-[38px] items-center justify-center gap-1 rounded-xl bg-rose-50 dark:bg-rose-500/15 px-3 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                        >
                          <Trash className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  return createPortal(sheetContent, document.body);
};

export default FormDownloadSheet;
