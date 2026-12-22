import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowClockwise,
  ArrowSquareOut,
  Buildings,
  CaretDown,
  Check,
  CopySimple,
  DownloadSimple,
  EnvelopeSimple,
  FileArrowDown,
  FileDoc,
  FileImage,
  FilePdf,
  FileText,
  FlowArrow,
  Globe,
  Info,
  ListChecks,
  Phone,
  SealCheck,
  ShieldCheck,
  Sparkle,
  WarningCircle,
} from '@phosphor-icons/react';
import {
  CLP_OFFICE_INFO,
  FORM_GROUPS,
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_REGISTRAR_DOWNLOADS_URL,
  UMAK_STUDENT_FORMS_URL,
  type FormFileFormat,
  type FormGroupKey,
  type UmakDownloadableForm,
} from '../data/forms';
import { getSignedInGoogleEmail } from '../lib/googleAccountUrls';
import type { AuthMode } from '../lib/store';
import {
  buildFormDownloadActions,
  buildFormOpenUrl,
  buildOfflinePrintableChecklistHtml,
  buildSafeChecklistFilename,
  CUSTOM_FORM_LINKS_STORAGE_KEY,
  parseSafeCustomFormLinks,
  type LiveFormsSyncResponse,
  type StudentChecklistIdentity,
} from '../lib/umakFormsSync';
import type { UmakSiteStatusKind } from '../lib/umakSiteHealth';
import { FormDownloadSheet } from './FormDownloadSheet';
import { HeronMascot } from './HeronMascot';

const FORMS_CACHE_KEY = 'umak-one-forms-cache-v1';

interface FormsHubPanelProps {
  searchQuery: string;
  studentIdentity: StudentChecklistIdentity;
  authMode?: AuthMode;
  onGoogleSignIn?: () => void;
  onToast: (msg: string, tone?: 'default' | 'success' | 'info') => void;
  onResetSearch?: () => void;
  siteStatus?: UmakSiteStatusKind;
  formsRefreshVersion?: number;
}

function getFormatIcon(format: FormFileFormat) {
  switch (format) {
    case 'PDF':
      return <FilePdf className="h-4 w-4 text-rose-600 dark:text-rose-300" weight="duotone" aria-hidden="true" />;
    case 'PNG':
    case 'JPG':
      return <FileImage className="h-4 w-4 text-violet-600 dark:text-violet-300" weight="duotone" aria-hidden="true" />;
    case 'Doc / Template':
      return <FileDoc className="h-4 w-4 text-[#1D4ED8] dark:text-blue-300" weight="duotone" aria-hidden="true" />;
    case 'Google Form':
      return <ListChecks className="h-4 w-4 text-emerald-600 dark:text-emerald-300" weight="duotone" aria-hidden="true" />;
    case 'Flowchart':
      return <FlowArrow className="h-4 w-4 text-amber-700 dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />;
    default:
      return <FileText className="h-4 w-4 text-slate-600 dark:text-slate-300" weight="duotone" aria-hidden="true" />;
  }
}

function getFormatBadgeTone(format: FormFileFormat): string {
  switch (format) {
    case 'PDF':
      return 'bg-rose-50 text-rose-700 dark:bg-rose-500/18 dark:text-rose-300';
    case 'PNG':
    case 'JPG':
      return 'bg-violet-50 text-violet-700 dark:bg-violet-500/18 dark:text-violet-300';
    case 'Doc / Template':
      return 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-500/18 dark:text-blue-300';
    case 'Google Form':
      return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/18 dark:text-emerald-300';
    case 'Flowchart':
      return 'bg-amber-50 text-amber-800 dark:bg-amber-400/20 dark:text-[#FACC15]';
    default:
      return 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300';
  }
}

export const FormsHubPanel: React.FC<FormsHubPanelProps> = ({
  searchQuery,
  studentIdentity,
  authMode,
  onGoogleSignIn,
  onToast,
  onResetSearch,
  siteStatus = 'online',
  formsRefreshVersion = 0,
}) => {
  const signedInGoogleEmail = getSignedInGoogleEmail(authMode, studentIdentity.email);
  const [selectedGroup, setSelectedGroup] = useState<FormGroupKey>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [activeDownloadForm, setActiveDownloadForm] = useState<UmakDownloadableForm | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [customDirectUrls, setCustomDirectUrls] = useState<Record<string, string>>(() => {
    try {
      return parseSafeCustomFormLinks(window.localStorage.getItem(CUSTOM_FORM_LINKS_STORAGE_KEY));
    } catch {
      return {};
    }
  });
  const bundledDirectUrls = useMemo(() => {
    const defaults: Record<string, string> = {};
    for (const form of UMAK_DOWNLOADABLE_FORMS) {
      if (form.directUrl) defaults[form.id] = form.directUrl;
    }
    return defaults;
  }, []);

  const [resolvedUrls, setResolvedUrls] = useState<Record<string, string>>(() => {
    const defaults: Record<string, string> = {};
    for (const form of UMAK_DOWNLOADABLE_FORMS) {
      if (form.directUrl) defaults[form.id] = form.directUrl;
    }
    try {
      const raw = window.localStorage.getItem(FORMS_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { resolvedUrls?: Record<string, string> };
        if (parsed && parsed.resolvedUrls && typeof parsed.resolvedUrls === 'object') {
          return { ...parsed.resolvedUrls, ...defaults };
        }
      }
    } catch {
      // ignore storage errors
    }
    return defaults;
  });

  const handleSaveCustomDirectUrl = useCallback((formId: string, url: string | null) => {
    setCustomDirectUrls((prev) => {
      const next = { ...prev };
      if (url) {
        next[formId] = url;
      } else {
        delete next[formId];
      }
      try {
        window.localStorage.setItem(CUSTOM_FORM_LINKS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  }, []);

  const syncLiveLinks = useCallback(
    async (force = false, silent = false) => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (force && !silent) {
          onToast('Offline — direct checklist downloads still work anytime', 'info');
        }
        return;
      }
      if (!silent) {
        setIsSyncing(true);
      }
      try {
        const res = await fetch(force ? '/api/forms?force=1' : '/api/forms', {
          cache: 'no-store',
        });
        if (!res.ok) {
          if (force && !silent) {
            onToast('Using verified official UMak forms directory', 'info');
          }
          return;
        }
        const payload = (await res.json()) as LiveFormsSyncResponse;
        if (payload?.resolvedUrls && typeof payload.resolvedUrls === 'object') {
          setResolvedUrls((prev) => {
            const next = { ...prev, ...payload.resolvedUrls, ...bundledDirectUrls };
            try {
              window.localStorage.setItem(
                FORMS_CACHE_KEY,
                JSON.stringify({ updatedAt: payload.updatedAt, resolvedUrls: next })
              );
            } catch {
              // ignore quota errors
            }
            return next;
          });
          if (force && !silent) {
            onToast('Checked latest UMak form links', 'success');
          }
        }
      } catch {
        if (force && !silent) {
          onToast('Using verified official UMak forms directory', 'info');
        }
      } finally {
        if (!silent) {
          setIsSyncing(false);
        }
      }
    },
    [bundledDirectUrls, onToast]
  );

  useEffect(() => {
    void syncLiveLinks(false, false);
  }, [syncLiveLinks]);

  // Auto-recovery sync: silently refresh forms catalog as soon as umak.edu.ph comes back online
  useEffect(() => {
    if (formsRefreshVersion > 0) {
      void syncLiveLinks(true, true);
    }
  }, [formsRefreshVersion, syncLiveLinks]);

  const queryMatchesForm = useCallback(
    (form: UmakDownloadableForm, q: string) => {
      if (!q) return true;
      const haystack = [
        form.code ?? '',
        form.title,
        form.groupLabel,
        form.format,
        form.note ?? '',
        form.importantNotice ?? '',
        form.office,
        ...form.matchKeywords,
      ]
        .join(' ')
        .toLowerCase();
      return q
        .split(/\s+/)
        .filter(Boolean)
        .every((token) => haystack.includes(token));
    },
    []
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const groupCounts = useMemo(() => {
    const counts: Record<FormGroupKey, number> = {
      all: 0,
      clinic: 0,
      registrar: 0,
      accounting: 0,
      'clp-flowcharts': 0,
      'clp-moa': 0,
      'clp-pre': 0,
      'clp-post': 0,
      'clp-other': 0,
    };
    for (const form of UMAK_DOWNLOADABLE_FORMS) {
      if (queryMatchesForm(form, normalizedQuery)) {
        counts.all += 1;
        counts[form.group] += 1;
      }
    }
    return counts;
  }, [normalizedQuery, queryMatchesForm]);

  const visibleForms = useMemo(() => {
    return UMAK_DOWNLOADABLE_FORMS.filter((form) => {
      if (selectedGroup !== 'all' && form.group !== selectedGroup) return false;
      return queryMatchesForm(form, normalizedQuery);
    });
  }, [selectedGroup, normalizedQuery, queryMatchesForm]);

  const handleDownloadChecklist = useCallback(
    (form: UmakDownloadableForm) => {
      try {
        const preferredUrl = customDirectUrls[form.id] || resolvedUrls[form.id];
        const openUrl = buildFormOpenUrl(form, preferredUrl, true);
        const html = buildOfflinePrintableChecklistHtml(form, studentIdentity, openUrl);
        const filename = buildSafeChecklistFilename(form);
        const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename;
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        onToast(`Saved offline guide for ${form.code || form.title}`, 'success');
      } catch {
        onToast('Unable to save offline checklist on this browser', 'info');
      }
    },
    [customDirectUrls, onToast, resolvedUrls, studentIdentity]
  );

  const handleCopyLink = useCallback(
    async (form: UmakDownloadableForm, overrideUrl?: string) => {
      const preferredUrl = customDirectUrls[form.id] || resolvedUrls[form.id];
      const openUrl = overrideUrl || buildFormOpenUrl(form, preferredUrl, false);
      try {
        await navigator.clipboard.writeText(openUrl);
        setCopiedId(form.id);
        onToast(`Copied link for ${form.code || form.title}`, 'success');
        window.setTimeout(() => {
          setCopiedId((current) => (current === form.id ? null : current));
        }, 1800);
      } catch {
        onToast('Copy unavailable on this browser', 'info');
      }
    },
    [customDirectUrls, onToast, resolvedUrls]
  );

  return (
    <div className="space-y-5" data-testid="forms-hub-panel">
      {/* Official UMak Forms Banner */}
      <section className="rounded-3xl bg-gradient-to-br from-[#0B1F4B] via-[#17388A] to-[#1D4ED8] text-white p-5 shadow-md border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <HeronMascot
              pose="checklist-clipboard"
              eager
              className="hidden sm:block h-24 w-20 shrink-0 drop-shadow-[0_10px_20px_rgba(6,14,33,0.42)]"
            />
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-[#FACC15]">
                <SealCheck className="h-3.5 w-3.5" weight="fill" aria-hidden="true" />
                <span>{UMAK_DOWNLOADABLE_FORMS.length} Official UMak Forms</span>
              </div>
              <h2 className="mt-2.5 text-lg sm:text-xl font-extrabold tracking-tight">
                UMak Downloadable Forms Hub
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-blue-100/90 leading-relaxed max-w-2xl">
                Complete Clinic, Registrar, Accounting, and Center for Linkages &amp; Placement (CLP)
                OJT / Internship forms directly synced with official umak.edu.ph pages.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void syncLiveLinks(true)}
            disabled={isSyncing}
            aria-label="Refresh live UMak form links"
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-white/14 hover:bg-white/22 border border-white/15 px-3.5 text-xs font-semibold text-white active:scale-[0.97] transition cursor-pointer disabled:opacity-60"
          >
            <ArrowClockwise
              className={`h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`}
              weight="bold"
              aria-hidden="true"
            />
            <span>{isSyncing ? 'Checking...' : 'Refresh Links'}</span>
          </button>
        </div>

        {/* Official Source Portals Row */}
        <div className="mt-4 flex flex-wrap gap-2">
          <a
            href={UMAK_STUDENT_FORMS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white text-[#0B1F4B] px-3 py-1.5 text-xs font-bold shadow-xs hover:bg-blue-50 active:scale-[0.98] transition"
          >
            <Globe className="h-3.5 w-3.5 text-[#1D4ED8]" weight="duotone" aria-hidden="true" />
            <span>Student Forms Page</span>
            <ArrowSquareOut className="h-3.5 w-3.5 text-slate-500" weight="bold" aria-hidden="true" />
          </a>
          <a
            href={UMAK_CLP_FORMS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#FACC15] text-[#0B1F4B] px-3 py-1.5 text-xs font-bold shadow-xs hover:brightness-105 active:scale-[0.98] transition"
          >
            <FileArrowDown className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            <span>CLP OJT / Internship Forms</span>
            <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
          </a>
          <a
            href={UMAK_REGISTRAR_DOWNLOADS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-white/14 hover:bg-white/22 border border-white/15 text-white px-3 py-1.5 text-xs font-semibold active:scale-[0.98] transition"
          >
            <span>Registrar Downloads</span>
            <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
          </a>
        </div>
      </section>

      {siteStatus === 'maintenance' && (
        <div
          role="status"
          className="rounded-2xl bg-emerald-50/90 dark:bg-emerald-500/12 border border-emerald-200/80 dark:border-emerald-400/25 px-4 py-3 text-xs text-emerald-950 dark:text-emerald-200 leading-relaxed"
        >
          <span className="font-bold">Direct form links still work:</span> Google Drive PDFs, CLP templates, and offline checklists stay downloadable even while umak.edu.ph is under maintenance.
        </div>
      )}

      {/* Official UMak Instructions & Printing Reminder */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-blue-50/90 dark:bg-blue-500/12 border border-blue-200/80 dark:border-blue-400/25 p-3.5 flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
            <ShieldCheck className="h-4.5 w-4.5" weight="duotone" aria-hidden="true" />
          </div>
          <div className="min-w-0 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <p className="font-bold text-slate-900 dark:text-white">
              {signedInGoogleEmail
                ? 'Auto-Linked to Your UMak One Google Account'
                : 'CLP Internship Templates (UMak Gmail)'}
            </p>
            <p className="mt-0.5">
              {signedInGoogleEmail ? (
                <>
                  Google Drive &amp; Docs forms automatically open with{' '}
                  <span className="font-semibold break-all">{signedInGoogleEmail}</span>. Click{' '}
                  <span className="font-semibold">FILE &gt; Make a copy or Download</span> to edit.
                </>
              ) : (
                <>
                  Sign in with your <span className="font-semibold">@umak.edu.ph</span> Gmail account to
                  access CLP files, then click <span className="font-semibold">FILE &gt; Make a copy or Download</span> to edit.
                </>
              )}
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-amber-50/90 dark:bg-amber-400/12 border border-amber-200/80 dark:border-amber-400/25 p-3.5 flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
            <Info className="h-4.5 w-4.5" weight="bold" aria-hidden="true" />
          </div>
          <div className="min-w-0 text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
            <p className="font-bold text-slate-900 dark:text-white">
              Clinic &amp; Offline Submission Tip
            </p>
            <p className="mt-0.5">
              Print the <span className="font-semibold">Medical &amp; Dental Form</span> back-to-back on{' '}
              <span className="font-semibold">long bond paper</span>. Tap{' '}
              <span className="font-semibold">Save Checklist</span> on any form for an offline guide.
            </p>
          </div>
        </div>
      </div>

      {/* Category Filter Strip */}
      <div
        role="tablist"
        aria-label="Downloadable form categories"
        className="flex items-center gap-2 overflow-x-auto md:flex-wrap md:overflow-visible no-scrollbar pb-1"
      >
        {FORM_GROUPS.map((group) => {
          const active = selectedGroup === group.key;
          const count = groupCounts[group.key];
          return (
            <button
              key={group.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedGroup(group.key)}
              className={`inline-flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                active
                  ? 'bg-[#0B1F4B] dark:bg-[#FACC15] text-white dark:text-[#0B1F4B] shadow-xs'
                  : 'bg-white dark:bg-[#0B1733] text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-white/10 hover:border-[#1D4ED8]/45'
              }`}
            >
              <span>{group.shortLabel}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${
                  active
                    ? 'bg-white/20 text-white dark:bg-[#0B1F4B]/15 dark:text-[#0B1F4B]'
                    : 'bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Results Summary Bar */}
      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
        <p>
          Showing{' '}
          <span className="font-bold text-slate-900 dark:text-white tabular-nums">
            {visibleForms.length}
          </span>{' '}
          of {UMAK_DOWNLOADABLE_FORMS.length} downloadable forms
        </p>
        {(selectedGroup !== 'all' || normalizedQuery) && (
          <button
            type="button"
            onClick={() => {
              setSelectedGroup('all');
              onResetSearch?.();
            }}
            className="font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
          >
            Show all forms
          </button>
        )}
      </div>

      {/* Forms Cards Grid */}
      {visibleForms.length === 0 ? (
        <div className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-10 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No matching UMak forms found
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Try searching by code (e.g. CLP-QF-06, UMak-UR-QF-16, LOA, ERAR, RVF) or category.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedGroup('all');
              onResetSearch?.();
            }}
            className="mt-3 min-h-[40px] rounded-xl bg-blue-50 dark:bg-blue-500/20 px-4 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 cursor-pointer"
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {visibleForms.map((form) => {
            const actions = buildFormDownloadActions(form, {
              resolvedLiveUrl: resolvedUrls[form.id],
              customDirectUrl: customDirectUrls[form.id],
              signedInGoogleEmail,
            });
            const isExpanded = expandedId === form.id;
            const isCopied = copiedId === form.id;
            const isDirectNonGoogleFile =
              actions.hasDirectFile && Boolean(actions.directDownloadUrl) && !actions.isGoogleHosted;

            return (
              <article
                key={form.id}
                data-testid={`form-card-${form.id}`}
                className="content-auto flex flex-col justify-between rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 shadow-xs hover:border-[#1D4ED8]/45 dark:hover:border-[#FACC15]/40 transition"
              >
                <div>
                  {/* Metadata Badges Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-slate-100 dark:bg-white/10">
                        {getFormatIcon(form.format)}
                      </span>
                      {form.code && (
                        <span className="rounded-lg bg-[#0B1F4B] dark:bg-[#1D4ED8] px-2 py-0.5 text-[11px] font-bold tracking-wide text-white">
                          {form.code}
                        </span>
                      )}
                      {form.isNew && (
                        <span className="inline-flex items-center gap-0.5 rounded-lg bg-[#FACC15] px-2 py-0.5 text-[10px] font-extrabold text-[#0B1F4B] uppercase">
                          <Sparkle className="h-3 w-3" weight="fill" aria-hidden="true" />
                          NEW
                        </span>
                      )}
                      <span
                        className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${getFormatBadgeTone(
                          form.format
                        )}`}
                      >
                        {form.format}
                      </span>
                    </div>

                    {form.requiresUmakGmail && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 dark:bg-blue-500/15 px-2 py-0.5 text-[10.5px] font-semibold text-[#1D4ED8] dark:text-blue-300">
                        <ShieldCheck className="h-3 w-3" weight="fill" aria-hidden="true" />
                        UMak Gmail
                      </span>
                    )}
                  </div>

                  {/* Form Title & Group */}
                  <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    {form.groupLabel}
                  </p>
                  <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white leading-snug">
                    {form.title}
                  </h3>

                  {form.note && (
                    <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {form.note}
                    </p>
                  )}

                  {/* Important Reminder Callout (e.g. CLP-QF-11 Paper-Based Form Notice) */}
                  {form.importantNotice && (
                    <div className="mt-2.5 rounded-2xl bg-amber-50 dark:bg-amber-400/15 border border-amber-200 dark:border-amber-400/30 p-2.5 flex items-start gap-2">
                      <WarningCircle
                        className="h-4 w-4 shrink-0 text-amber-700 dark:text-[#FACC15] mt-0.5"
                        weight="fill"
                        aria-hidden="true"
                      />
                      <p className="text-[11.5px] font-medium text-amber-950 dark:text-amber-100 leading-snug">
                        {form.importantNotice}
                      </p>
                    </div>
                  )}

                  {/* Expandable Filing Instructions */}
                  <div className="mt-3">
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId(isExpanded ? null : form.id)}
                      className="inline-flex min-h-[32px] items-center gap-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#FACC15] hover:underline cursor-pointer"
                    >
                      <span>{isExpanded ? 'Hide filing steps' : 'Filing steps & office'}</span>
                      <CaretDown
                        className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        weight="bold"
                        aria-hidden="true"
                      />
                    </button>

                    {isExpanded && (
                      <div className="mt-2 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/70 dark:border-white/10 p-3 space-y-2 text-xs text-slate-700 dark:text-slate-200">
                        <ol className="list-decimal pl-4 space-y-1 leading-relaxed">
                          {form.instructions.map((step, index) => (
                            <li key={index}>{step}</li>
                          ))}
                        </ol>
                        <div className="pt-2 border-t border-slate-200/70 dark:border-white/10 text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5">
                          <p className="font-semibold text-slate-700 dark:text-slate-200">
                            {form.office}
                          </p>
                          {form.contactEmail && <p>Email: {form.contactEmail}</p>}
                          {form.contactPhone && <p>Tel: {form.contactPhone}</p>}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Action Footer — Direct 1-tap link on Download click */}
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-white/8 flex items-center gap-2">
                  <a
                    href={
                      isDirectNonGoogleFile && actions.directDownloadUrl
                        ? actions.directDownloadUrl
                        : actions.directOpenUrl
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    download={isDirectNonGoogleFile ? true : undefined}
                    data-testid={`form-download-link-${form.id}`}
                    aria-label={`Download ${form.code ? `${form.code} ` : ''}${form.title}`}
                    title={
                      actions.isGoogleHosted && signedInGoogleEmail
                        ? `Opens directly with ${signedInGoogleEmail}`
                        : `Open ${form.title}`
                    }
                    className="flex-1 min-w-0 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#1D4ED8] hover:bg-[#1E40AF] px-2.5 text-xs font-bold text-white shadow-xs active:scale-[0.98] transition"
                  >
                    <DownloadSimple className="h-4 w-4 shrink-0" weight="bold" aria-hidden="true" />
                    <span className="truncate">
                      {form.format === 'Google Form'
                        ? 'Open Form'
                        : actions.hasDirectFile
                        ? `Download ${form.format}`
                        : 'Download'}
                    </span>
                    <ArrowSquareOut className="h-3.5 w-3.5 shrink-0 opacity-85" weight="bold" aria-hidden="true" />
                  </a>

                  <button
                    type="button"
                    onClick={() => setActiveDownloadForm(form)}
                    data-testid={`form-options-btn-${form.id}`}
                    aria-label={`More download and Gmail options for ${form.code ? `${form.code} ` : ''}${form.title}`}
                    className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1 rounded-xl bg-blue-50 hover:bg-blue-100 dark:bg-blue-500/18 dark:hover:bg-blue-500/28 px-2.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200 active:scale-[0.97] transition cursor-pointer"
                  >
                    <EnvelopeSimple className="h-4 w-4 shrink-0" weight="duotone" aria-hidden="true" />
                    <span>Options</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyLink(form)}
                    aria-label={`Copy official link for ${form.code ? `${form.code} ` : ''}${form.title}`}
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200/80 dark:bg-white/10 dark:hover:bg-white/15 text-slate-600 dark:text-slate-300 active:scale-[0.96] transition cursor-pointer"
                  >
                    {isCopied ? (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" weight="bold" aria-hidden="true" />
                    ) : (
                      <CopySimple className="h-4 w-4" weight="bold" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Official CLP Office Contact Footer Card (matches umak.edu.ph/centers/clp/ojt-forms/) */}
      <section
        aria-labelledby="clp-office-contact-heading"
        className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 dark:bg-blue-500/20 text-[#1D4ED8] dark:text-[#FACC15]">
              <Buildings className="h-5.5 w-5.5" weight="duotone" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3
                id="clp-office-contact-heading"
                className="text-sm font-bold text-slate-900 dark:text-white"
              >
                {CLP_OFFICE_INFO.name}
              </h3>
              <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {CLP_OFFICE_INFO.address}
              </p>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                UMak Student Forms ({CLP_OFFICE_INFO.studentFormsUpdatedLabel}) · CLP Forms ({CLP_OFFICE_INFO.clpUpdatedLabel})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href={`mailto:${CLP_OFFICE_INFO.email}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-blue-50 dark:hover:bg-blue-500/20 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              <EnvelopeSimple className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
              <span>{CLP_OFFICE_INFO.email}</span>
            </a>
            <a
              href={`tel:${CLP_OFFICE_INFO.telephone.replace(/[^+\d]/g, '')}`}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-blue-50 dark:hover:bg-blue-500/20 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              <Phone className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
              <span>{CLP_OFFICE_INFO.telephone}</span>
            </a>
            <a
              href={CLP_OFFICE_INFO.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/20 px-3 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:brightness-95 transition"
            >
              <span>{CLP_OFFICE_INFO.facebookLabel}</span>
              <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <FormDownloadSheet
        form={activeDownloadForm}
        resolvedLiveUrl={activeDownloadForm ? resolvedUrls[activeDownloadForm.id] : null}
        customDirectUrl={activeDownloadForm ? customDirectUrls[activeDownloadForm.id] : null}
        signedInGoogleEmail={signedInGoogleEmail}
        onGoogleSignIn={onGoogleSignIn}
        onClose={() => setActiveDownloadForm(null)}
        onSaveOfflineChecklist={handleDownloadChecklist}
        onCopyLink={(form, url) => void handleCopyLink(form, url)}
        onSaveCustomDirectUrl={handleSaveCustomDirectUrl}
        onToast={onToast}
      />
    </div>
  );
};

export default FormsHubPanel;
