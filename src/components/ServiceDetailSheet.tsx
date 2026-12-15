import React from 'react';
import {
  ArrowSquareOut,
  Clock,
  CloudWarning,
  Copy,
  EnvelopeSimple,
  Globe,
  Key,
  PhoneCall,
  SealCheck,
  ShareNetwork,
  ShieldCheck,
  SignIn,
  Sparkle,
  Star,
  WarningCircle,
} from '@phosphor-icons/react';
import { COPY, type Language } from '../data/i18n';
import { STUDENT_PORTALS_HUB_URL, type UmakLink } from '../data/links';
import { useScanToPayStatus } from '../hooks/useScanToPayStatus';
import {
  appendGoogleAuthUser,
  buildSmartServiceUrl,
  getSignedInGoogleEmail,
  isGoogleHostedServiceUrl,
} from '../lib/googleAccountUrls';
import type { AuthMode } from '../lib/store';
import {
  getSmartFallbackPlan,
  isUmakHostedUrl,
  type UmakSiteStatusKind,
} from '../lib/umakSiteHealth';
import { BottomSheet } from './BottomSheet';
import { ServiceIconTile } from './ServiceIcon';

interface ServiceDetailSheetProps {
  link: UmakLink | null;
  onClose: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
  onToast: (message: string, tone?: 'default' | 'success' | 'info') => void;
  language: Language;
  authMode?: AuthMode;
  studentEmail?: string | null;
  studentNumber?: string | null;
  isUmakAccount?: boolean;
  onGoogleSignIn?: () => void;
  isSigningIn?: boolean;
  siteStatus?: UmakSiteStatusKind;
  onAskHeronDraft?: (prompt: string) => void;
}

export const ServiceDetailSheet: React.FC<ServiceDetailSheetProps> = ({
  link,
  onClose,
  isFavorite,
  onToggleFavorite,
  onToast,
  language,
  authMode,
  studentEmail,
  studentNumber,
  isUmakAccount = false,
  onGoogleSignIn,
  isSigningIn = false,
  siteStatus = 'online',
  onAskHeronDraft,
}) => {
  const t = COPY[language].services;
  const m = COPY[language].maintenance;
  const liveScanStatus = useScanToPayStatus();
  const scanStatus = link?.id === 'scantopay' ? liveScanStatus : null;
  const signedInGoogleEmail = getSignedInGoogleEmail(authMode, studentEmail);
  const isGoogleService = link ? isGoogleHostedServiceUrl(link.url) : false;
  const isAffectedByMaintenance = Boolean(
    link && siteStatus === 'maintenance' && isUmakHostedUrl(link.url)
  );
  const fallbackPlan = link ? getSmartFallbackPlan(link) : null;
  const hasRealUmakGoogle = Boolean(signedInGoogleEmail && isUmakAccount);
  const resolvedUrl = link ? buildSmartServiceUrl(link.url, signedInGoogleEmail) : '';

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      onToast(`${label} copied`, 'success');
    } catch {
      onToast(value, 'info');
    }
  };

  const handleShare = async () => {
    if (!link) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${link.title} — UMak One`,
          text: link.description,
          url: link.url,
        });
        return;
      } catch {
        // Fall through to copy on cancel/unsupported
      }
    }
    await copyText(link.url, 'Link');
  };

  return (
    <BottomSheet
      open={!!link}
      onClose={onClose}
      title={link?.title}
      subtitle={link ? `${link.category} · ${link.verified ? t.verified : t.verify}` : undefined}
      footer={
        link && (
          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={resolvedUrl}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="service-open-external-link"
              className="flex-1 min-w-[140px] inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-4 py-3 text-sm font-semibold text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition whitespace-nowrap"
            >
              <span>{t.openExternal}</span>
              <ArrowSquareOut className="h-4.5 w-4.5" weight="bold" aria-hidden="true" />
            </a>
            <button
              type="button"
              onClick={() => void copyText(link.url, 'Link')}
              aria-label={`Copy link for ${link.title}`}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/10 px-3.5 text-sm font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.97] transition cursor-pointer"
            >
              <Copy className="h-4.5 w-4.5" weight="duotone" aria-hidden="true" />
              <span className="hidden sm:inline">{t.copyLink}</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              aria-label={`Share ${link.title}`}
              className="inline-flex min-h-[48px] min-w-[48px] items-center justify-center gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/10 px-3.5 text-sm font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.97] transition cursor-pointer"
            >
              <ShareNetwork className="h-4.5 w-4.5" weight="duotone" aria-hidden="true" />
              <span className="hidden sm:inline">{t.share}</span>
            </button>
          </div>
        )
      }
    >
      {link && (
        <div className="space-y-4">
          {/* Top Summary Row */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-start gap-3.5 min-w-0">
              <ServiceIconTile name={link.icon} category={link.category} size="lg" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      link.verified
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-[#FACC15]'
                    }`}
                  >
                    {link.verified ? (
                      <SealCheck className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
                    ) : (
                      <WarningCircle className="h-3.5 w-3.5" weight="duotone" aria-hidden="true" />
                    )}
                    {link.verified ? t.verified : t.verify}
                  </span>
                  {isAffectedByMaintenance && (
                    <span
                      data-testid="service-detail-maintenance-badge"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-800 dark:text-[#FACC15]"
                    >
                      <CloudWarning className="h-3.5 w-3.5 shrink-0" weight="duotone" aria-hidden="true" />
                      <span>{m.portalStatusBadge}</span>
                    </span>
                  )}
                  {link.requiresUmakAccount && (
                    <span className="text-[11px] font-semibold text-[#1D4ED8] dark:text-blue-300">
                      · {link.authType === 'umak-google' ? 'UMak Google Account' : 'Student Account'}
                    </span>
                  )}
                </div>
                <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  {link.description}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onToggleFavorite(link.id);
                onToast(
                  isFavorite ? 'Removed from favorites' : 'Saved to favorites',
                  'success'
                );
              }}
              aria-label={
                isFavorite
                  ? `Remove ${link.title} from favorites`
                  : `Add ${link.title} to favorites`
              }
              className={`shrink-0 flex h-11 w-11 items-center justify-center rounded-2xl border transition active:scale-[0.95] cursor-pointer ${
                isFavorite
                  ? 'bg-amber-50 border-amber-300 text-amber-500 dark:bg-amber-400/20 dark:border-amber-400/40 dark:text-[#FACC15]'
                  : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-white/5 dark:border-white/10 dark:text-slate-400 hover:text-amber-500'
              }`}
            >
              <Star
                className="h-5 w-5"
                weight={isFavorite ? 'fill' : 'regular'}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Smart Fallback Alternatives Panel when umak.edu.ph is under maintenance */}
          {isAffectedByMaintenance && fallbackPlan && (
            <div
              data-testid="service-smart-fallback-panel"
              className="rounded-2xl bg-amber-50/95 dark:bg-amber-400/10 border border-amber-200/90 dark:border-amber-400/25 p-4 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <CloudWarning
                  className="h-5 w-5 shrink-0 text-amber-700 dark:text-[#FACC15] mt-0.5"
                  weight="duotone"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-amber-950 dark:text-[#FEF08A]">
                    {m.fallbackTitle}
                  </p>
                  <p className="mt-0.5 text-xs text-amber-900/90 dark:text-slate-300 leading-relaxed">
                    {m.fallbackBody}
                  </p>
                </div>
              </div>

              {/* Working Web Alternatives */}
              <div className="flex flex-wrap gap-2">
                {fallbackPlan.hubUrl && (
                  <a
                    href={fallbackPlan.hubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-amber-200/90 dark:border-white/15 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white hover:bg-amber-100/60 dark:hover:bg-white/15 transition whitespace-nowrap"
                  >
                    <Globe className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                    <span>{t.hubFallbackAction}</span>
                    <ArrowSquareOut className="h-3.5 w-3.5 opacity-75" weight="bold" aria-hidden="true" />
                  </a>
                )}
                <a
                  href={fallbackPlan.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-amber-200/90 dark:border-white/15 px-3 py-2 text-xs font-semibold text-slate-900 dark:text-white hover:bg-amber-100/60 dark:hover:bg-white/15 transition whitespace-nowrap"
                >
                  <span>{m.officialFacebook}</span>
                  <ArrowSquareOut className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
                </a>
              </div>

              {/* Direct Office Emails & Hotlines (Registrar, Accounting, ITC) */}
              {fallbackPlan.offices.length > 0 && (
                <div className="space-y-1.5 pt-1 border-t border-amber-200/70 dark:border-amber-400/15">
                  <p className="text-[11px] font-semibold text-amber-900/80 dark:text-amber-200/80">
                    {m.directOfficesHeading}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {fallbackPlan.offices.map((office) => (
                      <React.Fragment key={`${office.office}-${office.email || office.phone}`}>
                        {office.email && (
                          <a
                            href={`mailto:${office.email}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/90 dark:bg-white/8 border border-amber-200/80 dark:border-white/12 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-white/15 transition"
                          >
                            <EnvelopeSimple className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                            <span>{office.office}</span>
                            <span className="text-slate-500 dark:text-slate-400 font-normal hidden sm:inline">
                              · {office.email}
                            </span>
                          </a>
                        )}
                        {office.phone && (
                          <a
                            href={`tel:${office.phone}`}
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/90 dark:bg-white/8 border border-amber-200/80 dark:border-white/12 px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-white/15 transition tabular-nums"
                          >
                            <PhoneCall className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                            <span>{office.phone}</span>
                          </a>
                        )}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              )}

              {/* Ask Heron Follow-Up Email Drafter CTA */}
              {onAskHeronDraft && (
                <button
                  type="button"
                  data-testid="service-fallback-heron-btn"
                  onClick={() => onAskHeronDraft(fallbackPlan.heronDraftPrompt)}
                  className="w-full inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#0B1F4B] dark:bg-[#FACC15] px-3.5 py-2.5 text-xs font-bold text-white dark:text-[#0B1F4B] hover:brightness-110 active:scale-[0.98] transition cursor-pointer"
                >
                  <Sparkle className="h-4 w-4 shrink-0" weight="fill" aria-hidden="true" />
                  <span>{fallbackPlan.heronButtonLabel}</span>
                </button>
              )}
            </div>
          )}

          {/* UMak One Google Account Integration Card for Google & Account-Gated Services */}
          {(link.requiresUmakAccount || isGoogleService) && (
            <div
              data-testid="service-google-account-card"
              className={`rounded-2xl border p-4 space-y-3 ${
                signedInGoogleEmail
                  ? hasRealUmakGoogle
                    ? 'bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-400/25'
                    : 'bg-blue-50/80 dark:bg-blue-500/12 border-blue-200 dark:border-blue-400/25'
                  : 'bg-slate-50 dark:bg-white/5 border-slate-200/80 dark:border-white/12'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <ShieldCheck
                    className={`h-5 w-5 shrink-0 mt-0.5 ${
                      hasRealUmakGoogle
                        ? 'text-emerald-700 dark:text-emerald-300'
                        : 'text-[#1D4ED8] dark:text-[#FACC15]'
                    }`}
                    weight="duotone"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-900 dark:text-white">
                      {signedInGoogleEmail
                        ? 'Using your UMak One Google Account'
                        : 'Connect Your Google Account'}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {signedInGoogleEmail
                        ? isGoogleService
                          ? `Opening this service automatically routes to ${signedInGoogleEmail}.`
                          : `Signed in as ${signedInGoogleEmail}. Use this Google account for UMak SSO sign-in, or copy it below.`
                        : link.authHint ||
                          'Sign in with Google in UMak One so UMak Gmail, Google Sites, Drive forms, and portals automatically use your account.'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {signedInGoogleEmail && (
                  <button
                    type="button"
                    onClick={() => void copyText(signedInGoogleEmail, 'Google email')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/15 px-3 text-xs font-semibold text-slate-800 dark:text-white hover:bg-slate-50 active:scale-[0.97] transition cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                    <span className="truncate max-w-[200px]">{signedInGoogleEmail}</span>
                  </button>
                )}
                {studentNumber && (
                  <button
                    type="button"
                    onClick={() => void copyText(studentNumber, 'Student number')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/15 px-3 text-xs font-mono font-semibold text-slate-800 dark:text-white hover:bg-slate-50 active:scale-[0.97] transition cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                    <span>{studentNumber}</span>
                  </button>
                )}
                {onGoogleSignIn && (
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={onGoogleSignIn}
                    className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold active:scale-[0.97] transition cursor-pointer disabled:opacity-50 ${
                      signedInGoogleEmail
                        ? 'bg-white/80 dark:bg-white/10 border border-slate-200/80 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/15'
                        : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                    }`}
                  >
                    <SignIn className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                    <span>
                      {isSigningIn
                        ? 'Signing in...'
                        : signedInGoogleEmail
                        ? 'Switch Google Account'
                        : 'Sign in with Google'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Operating Hours / Live Scan to Pay status */}
          {(link.hours || scanStatus) && (
            <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  <Clock className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>{link.hours}</span>
                </div>
                {scanStatus && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      scanStatus.isOpen
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300'
                    }`}
                  >
                    {scanStatus.isOpen ? 'Open Now' : 'Closed'}
                  </span>
                )}
              </div>
              {scanStatus && (
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  {scanStatus.manilaTimeLabel} · {scanStatus.detailLabel}
                </p>
              )}
            </div>
          )}

          {/* Unverified Hub Fallback (shown when site is online; during maintenance the Smart Fallback panel above supersedes it) */}
          {!link.verified && !isAffectedByMaintenance && fallbackPlan && (
            <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-400/10 border border-amber-200 dark:border-amber-400/25 p-4 space-y-2.5">
              <div>
                <p className="text-xs font-semibold text-amber-900 dark:text-[#FEF08A]">
                  {t.hubFallbackTitle}
                </p>
                <p className="mt-1 text-xs text-amber-800/90 dark:text-slate-300 leading-relaxed">
                  This portal route may occasionally move or open only during active school periods. Use the official UMak Student Portals hub or UMak Facebook page as a fallback.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a
                  href={STUDENT_PORTALS_HUB_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-amber-500/15 dark:bg-[#FACC15]/20 px-3 py-2 text-xs font-semibold text-amber-950 dark:text-[#FACC15] hover:bg-amber-500/25 transition whitespace-nowrap"
                >
                  <span>{t.hubFallbackAction}</span>
                  <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                </a>
                <a
                  href={fallbackPlan.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/80 dark:bg-white/10 border border-amber-200/80 dark:border-white/10 px-3 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-white transition whitespace-nowrap"
                >
                  <span>{m.officialFacebook}</span>
                  <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                </a>
                {onAskHeronDraft && (
                  <button
                    type="button"
                    onClick={() => onAskHeronDraft(fallbackPlan.heronDraftPrompt)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/80 dark:bg-white/10 border border-amber-200/80 dark:border-white/10 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:bg-white transition cursor-pointer whitespace-nowrap"
                  >
                    <Sparkle className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
                    <span>Draft follow-up email</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Steps */}
          {link.steps && link.steps.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
                {t.stepsHeading}
              </h3>
              <ol className="mt-2.5 space-y-2.5">
                {link.steps.map((step, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-50 dark:bg-blue-500/20 text-xs font-bold text-[#1D4ED8] dark:text-blue-300 tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Login Help */}
          {link.loginHelp && (
            <div className="rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-400/20 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300">
                <Key className="h-4 w-4" weight="duotone" aria-hidden="true" />
                <span>{t.loginHelpHeading}</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                {link.loginHelp}
              </p>
            </div>
          )}

          {/* Direct Office Contacts */}
          {(link.contactEmail || link.contactPhone) && (
            <div className="flex flex-wrap gap-2">
              {link.contactPhone && (
                <a
                  href={`tel:${link.contactPhone}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-slate-100 dark:bg-white/10 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 transition"
                >
                  <PhoneCall className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span className="tabular-nums">{link.contactPhone}</span>
                </a>
              )}
              {link.contactEmail && (
                <a
                  href={`mailto:${link.contactEmail}`}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl bg-slate-100 dark:bg-white/10 px-4 py-2 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-white/15 transition"
                >
                  <EnvelopeSimple className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>{link.contactEmail}</span>
                </a>
              )}
            </div>
          )}

          {/* Extra Resource Links */}
          {link.extraLinks && link.extraLinks.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
                Helpful Guides
              </h3>
              <div className="flex flex-wrap gap-2">
                {link.extraLinks.map((extra) => (
                  <a
                    key={extra.url}
                    href={appendGoogleAuthUser(extra.url, signedInGoogleEmail)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-50 dark:hover:bg-white/10 transition"
                  >
                    <span>{extra.label}</span>
                    <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </div>
          )}

          {/* URL Display */}
          <p className="text-[11px] text-slate-400 dark:text-slate-500 font-mono break-all">
            {resolvedUrl}
          </p>
        </div>
      )}
    </BottomSheet>
  );
};
