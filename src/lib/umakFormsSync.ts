import {
  UMAK_CLP_FORMS_URL,
  UMAK_DOWNLOADABLE_FORMS,
  UMAK_STUDENT_FORMS_URL,
  type UmakDownloadableForm,
} from '../data/forms';
import { appendGoogleAuthUser } from './googleAccountUrls';

export interface LiveFormsSyncResponse {
  updatedAt: string;
  liveResolvedCount: number;
  totalForms: number;
  resolvedUrls: Record<string, string>;
  sourcePages: {
    studentForms: string;
    clpForms: string;
  };
}

const ALLOWED_FORM_HOSTS = [
  'umak.edu.ph',
  'drive.google.com',
  'docs.google.com',
  'forms.gle',
  'sites.google.com',
];

const FETCH_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'en-PH,en;q=0.9',
};

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const FORCE_COOLDOWN_MS = 30 * 1000;

let cachedFormsPayload: {
  fetchedAtMs: number;
  data: LiveFormsSyncResponse;
} | null = null;

/**
 * Validates that a resolved form resource URL strictly belongs to an official UMak
 * or Google Workspace / Google Drive / Google Forms domain over HTTP(S).
 */
export function isSafeFormResourceUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_FORM_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}

/**
 * Converts Google Drive / Docs / Sheets view links into instant direct-download URLs
 * when students tap the Download button, while preserving Google Forms and direct files.
 */
export function toDirectDownloadUrl(rawUrl: string): string {
  if (!isSafeFormResourceUrl(rawUrl)) return rawUrl;
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname;

    // Google Drive file view -> direct download
    const driveFileMatch = path.match(/^\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (host === 'drive.google.com' && driveFileMatch) {
      return `https://drive.google.com/uc?export=download&id=${driveFileMatch[1]}`;
    }

    // Google Docs -> docx download
    const docMatch = path.match(/^\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (host === 'docs.google.com' && docMatch) {
      return `https://docs.google.com/document/d/${docMatch[1]}/export?format=docx`;
    }

    // Google Sheets -> xlsx download
    const sheetMatch = path.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]+)/);
    if (host === 'docs.google.com' && sheetMatch) {
      return `https://docs.google.com/spreadsheets/d/${sheetMatch[1]}/export?format=xlsx`;
    }

    // Google Slides -> pdf download
    const slideMatch = path.match(/^\/presentation\/d\/([a-zA-Z0-9_-]+)/);
    if (host === 'docs.google.com' && slideMatch) {
      return `https://docs.google.com/presentation/d/${slideMatch[1]}/export/pdf`;
    }

    // Google Drawings -> pdf download
    const drawingMatch = path.match(/^\/drawings\/d\/([a-zA-Z0-9_-]+)/);
    if (host === 'docs.google.com' && drawingMatch) {
      return `https://docs.google.com/drawings/d/${drawingMatch[1]}/export/pdf`;
    }

    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export const CUSTOM_FORM_LINKS_STORAGE_KEY = 'umak-one-custom-form-links-v1';

const GOOGLE_WORKSPACE_HOSTS = [
  'drive.google.com',
  'docs.google.com',
  'forms.gle',
  'sites.google.com',
  'mail.google.com',
];

/**
 * Returns true when a safe URL points to a Google Workspace / Drive / Docs / Forms host
 * that natively supports Google's accounts.google.com/AccountChooser continue redirect.
 */
export function isGoogleWorkspaceUrl(rawUrl: string): boolean {
  if (!isSafeFormResourceUrl(rawUrl)) return false;
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    return GOOGLE_WORKSPACE_HOSTS.some(
      (allowed) => host === allowed || host.endsWith(`.${allowed}`)
    );
  } catch {
    return false;
  }
}

/**
 * Builds an official Google Account Chooser URL (accounts.google.com/AccountChooser)
 * so the user is prompted to select which Gmail / @umak.edu.ph account to use
 * before opening or downloading a form.
 *
 * Google only permits Google-owned domains in `continue=`. When `targetUrl` is a
 * Google Drive / Docs / Forms link, `continue` points straight to that exact file;
 * otherwise it opens Google Drive search pre-filled with the selected form code/title.
 */
export function buildGoogleAccountChooserUrl(
  targetUrl: string,
  options?: {
    emailHint?: string | null;
    fallbackQuery?: string;
  }
): string {
  const safeContinue = isGoogleWorkspaceUrl(targetUrl)
    ? targetUrl
    : `https://drive.google.com/drive/search?q=${encodeURIComponent(
        (options?.fallbackQuery || 'UMak form').trim()
      )}`;

  const params = new URLSearchParams();
  params.set('service', 'wise');
  params.set('continue', safeContinue);

  const hint = options?.emailHint?.trim();
  if (hint && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hint)) {
    params.set('Email', hint);
  }

  return `https://accounts.google.com/AccountChooser?${params.toString()}`;
}

export interface FormDownloadActions {
  hasDirectFile: boolean;
  isGoogleHosted: boolean;
  directDownloadUrl: string | null;
  directOpenUrl: string;
  /** Primary Google link: uses signed-in UMak One Google account directly via authuser when logged in, otherwise AccountChooser */
  gmailPrimaryOpenUrl: string;
  /** Primary Google download link: uses signed-in UMak One Google account directly via authuser when logged in, otherwise AccountChooser */
  gmailPrimaryDownloadUrl: string;
  /** Explicit AccountChooser link for switching to a different Gmail account */
  gmailChooserOpenUrl: string;
  gmailChooserDownloadUrl: string;
  /** Real signed-in Google email (from Firebase Google auth), null in guest/offline mode */
  signedInGoogleEmail: string | null;
}

/**
 * Computes all working download and Google-account links for a given UMak form.
 * When `signedInGoogleEmail` is provided (from a real Firebase Google login in UMak One),
 * Google Drive / Docs / Forms links automatically bind to that exact logged-in Google account.
 */
export function buildFormDownloadActions(
  form: UmakDownloadableForm,
  options?: {
    resolvedLiveUrl?: string | null;
    customDirectUrl?: string | null;
    signedInGoogleEmail?: string | null;
  }
): FormDownloadActions {
  const directCandidate =
    options?.customDirectUrl && isSafeFormResourceUrl(options.customDirectUrl)
      ? options.customDirectUrl
      : options?.resolvedLiveUrl && isSafeFormResourceUrl(options.resolvedLiveUrl)
      ? options.resolvedLiveUrl
      : form.directUrl && isSafeFormResourceUrl(form.directUrl)
      ? form.directUrl
      : null;

  const signedInGoogleEmail =
    options?.signedInGoogleEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(options.signedInGoogleEmail.trim())
      ? options.signedInGoogleEmail.trim()
      : null;

  const hasDirectFile = Boolean(directCandidate);
  const isGoogleHosted = Boolean(directCandidate && isGoogleWorkspaceUrl(directCandidate));
  const rawDirectDownloadUrl = directCandidate ? toDirectDownloadUrl(directCandidate) : null;
  const directDownloadUrl =
    rawDirectDownloadUrl && isGoogleHosted && signedInGoogleEmail
      ? appendGoogleAuthUser(rawDirectDownloadUrl, signedInGoogleEmail)
      : rawDirectDownloadUrl;

  const rawDirectOpenUrl = buildFormOpenUrl(form, directCandidate, false);
  const directOpenUrl =
    isGoogleHosted && signedInGoogleEmail
      ? appendGoogleAuthUser(rawDirectOpenUrl, signedInGoogleEmail)
      : rawDirectOpenUrl;

  const fallbackQuery = form.code ? `${form.code} ${form.title}` : form.title;
  const driveSearchUrl = `https://drive.google.com/drive/search?q=${encodeURIComponent(fallbackQuery)}`;

  const googleOpenTarget =
    directCandidate && isGoogleWorkspaceUrl(directCandidate) ? directCandidate : driveSearchUrl;
  const googleDownloadTarget =
    rawDirectDownloadUrl && isGoogleWorkspaceUrl(rawDirectDownloadUrl)
      ? rawDirectDownloadUrl
      : googleOpenTarget;

  const gmailChooserOpenUrl = buildGoogleAccountChooserUrl(googleOpenTarget, {
    fallbackQuery,
  });
  const gmailChooserDownloadUrl = buildGoogleAccountChooserUrl(googleDownloadTarget, {
    fallbackQuery,
  });

  // When logged into UMak One with Google, automatically use THAT Google account (?authuser=<email>)
  const gmailPrimaryOpenUrl = signedInGoogleEmail
    ? appendGoogleAuthUser(googleOpenTarget, signedInGoogleEmail)
    : gmailChooserOpenUrl;
  const gmailPrimaryDownloadUrl = signedInGoogleEmail
    ? appendGoogleAuthUser(googleDownloadTarget, signedInGoogleEmail)
    : gmailChooserDownloadUrl;

  return {
    hasDirectFile,
    isGoogleHosted,
    directDownloadUrl,
    directOpenUrl,
    gmailPrimaryOpenUrl,
    gmailPrimaryDownloadUrl,
    gmailChooserOpenUrl,
    gmailChooserDownloadUrl,
    signedInGoogleEmail,
  };
}

/**
 * Safely parses user-pinned direct form links from localStorage, dropping any
 * malformed or non-allowlisted URLs.
 */
export function parseSafeCustomFormLinks(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof value === 'string' && isSafeFormResourceUrl(value.trim())) {
        out[key] = value.trim();
      }
    }
    return out;
  } catch {
    return {};
  }
}

/**
 * Builds the primary working URL for any UMak downloadable form:
 * 1) Uses a verified direct URL (live-resolved from umak.edu.ph or bundled direct PDF)
 * 2) Otherwise opens the official UMak forms page with a browser #:~:text= fragment
 *    that automatically scrolls straight to and highlights that exact form row.
 */
export function buildFormOpenUrl(
  form: UmakDownloadableForm,
  resolvedLiveUrl?: string | null,
  preferDirectDownload = false
): string {
  const candidate =
    resolvedLiveUrl && isSafeFormResourceUrl(resolvedLiveUrl)
      ? resolvedLiveUrl
      : form.directUrl && isSafeFormResourceUrl(form.directUrl)
      ? form.directUrl
      : null;

  if (candidate) {
    return preferDirectDownload ? toDirectDownloadUrl(candidate) : candidate;
  }

  const base = form.officialPageUrl.split('#')[0];
  const fragment = form.highlightText.trim();
  if (!fragment) return base;
  return `${base}#:~:text=${encodeURIComponent(fragment)}`;
}

function decodeBasicEntities(text: string): string {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripTags(html: string): string {
  return decodeBasicEntities(html.replace(/<[^>]*>/g, ' '));
}

/**
 * Parses HTML tables/rows from umak.edu.ph/student/forms/ and umak.edu.ph/centers/clp/ojt-forms/
 * to match real direct file / Google Drive / Google Form URLs to our official form catalog.
 */
export function extractFormLinksFromHtml(
  html: string,
  baseUrl: string,
  forms: UmakDownloadableForm[] = UMAK_DOWNLOADABLE_FORMS
): Record<string, string> {
  const resolved: Record<string, string> = {};
  if (!html || html.length < 100) return resolved;

  const candidates: Array<{ context: string; url: string }> = [];

  // 1. Parse table rows (<tr>...</tr>) where form title is in column 1 and link is in column 2
  const rowRegex = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;
  while ((rowMatch = rowRegex.exec(html)) !== null) {
    const rowHtml = rowMatch[1];
    const rowText = stripTags(rowHtml).toLowerCase();
    const hrefRegex = /href=["']([^"']+)["']/gi;
    let hrefMatch: RegExpExecArray | null;
    while ((hrefMatch = hrefRegex.exec(rowHtml)) !== null) {
      const rawHref = decodeBasicEntities(hrefMatch[1]);
      try {
        const absolute = new URL(rawHref, baseUrl).toString();
        if (isSafeFormResourceUrl(absolute)) {
          candidates.push({ context: `${rowText} ${absolute.toLowerCase()}`, url: absolute });
        }
      } catch {
        // skip malformed href
      }
    }
  }

  // 2. Also scan standalone anchor tags with descriptive link text or direct PDF/Drive URLs
  const anchorRegex = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let anchorMatch: RegExpExecArray | null;
  while ((anchorMatch = anchorRegex.exec(html)) !== null) {
    const rawHref = decodeBasicEntities(anchorMatch[1]);
    const labelText = stripTags(anchorMatch[2]).toLowerCase();
    try {
      const absolute = new URL(rawHref, baseUrl).toString();
      if (
        isSafeFormResourceUrl(absolute) &&
        /\.(pdf|png|jpe?g|docx?|xlsx?)(\?|$)|drive\.google\.com|docs\.google\.com|forms\.gle/i.test(
          absolute
        )
      ) {
        candidates.push({ context: `${labelText} ${absolute.toLowerCase()}`, url: absolute });
      }
    } catch {
      // skip malformed href
    }
  }

  for (const form of forms) {
    const needles = [
      ...(form.code ? [form.code.toLowerCase()] : []),
      ...form.matchKeywords.map((k) => k.toLowerCase()),
    ];
    for (const candidate of candidates) {
      if (needles.some((needle) => needle.length >= 3 && candidate.context.includes(needle))) {
        resolved[form.id] = candidate.url;
        break;
      }
    }
  }

  return resolved;
}

async function fetchHtmlWithTimeout(url: string, timeoutMs = 4500): Promise<string | null> {
  if (!isSafeFormResourceUrl(url)) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      headers: FETCH_HEADERS,
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const text = await res.text();
    // Skip Cloudflare interstitial challenge pages
    if (text.includes('Just a moment...') || text.includes('cf-browser-verification')) {
      return null;
    }
    return text;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches live direct form URLs from official UMak Student Forms & CLP Internship Forms pages,
 * merging with verified bundled direct PDFs and caching for 30 minutes.
 */
export async function fetchLiveUmakFormsCatalog(options?: {
  force?: boolean;
}): Promise<LiveFormsSyncResponse> {
  const now = Date.now();
  const force = Boolean(options?.force);

  if (cachedFormsPayload) {
    const age = now - cachedFormsPayload.fetchedAtMs;
    if (!force && age < CACHE_TTL_MS) {
      return cachedFormsPayload.data;
    }
    if (force && age < FORCE_COOLDOWN_MS) {
      return cachedFormsPayload.data;
    }
  }

  const resolvedUrls: Record<string, string> = {};
  for (const form of UMAK_DOWNLOADABLE_FORMS) {
    if (form.directUrl && isSafeFormResourceUrl(form.directUrl)) {
      resolvedUrls[form.id] = form.directUrl;
    }
  }

  const [studentHtml, clpHtml] = await Promise.all([
    fetchHtmlWithTimeout(UMAK_STUDENT_FORMS_URL, 4500),
    fetchHtmlWithTimeout(UMAK_CLP_FORMS_URL, 4500),
  ]);

  if (studentHtml) {
    const liveStudentLinks = extractFormLinksFromHtml(
      studentHtml,
      UMAK_STUDENT_FORMS_URL,
      UMAK_DOWNLOADABLE_FORMS.filter((f) => f.officialPageUrl === UMAK_STUDENT_FORMS_URL)
    );
    for (const [formId, url] of Object.entries(liveStudentLinks)) {
      if (!resolvedUrls[formId]) {
        resolvedUrls[formId] = url;
      }
    }
  }

  if (clpHtml) {
    const liveClpLinks = extractFormLinksFromHtml(
      clpHtml,
      UMAK_CLP_FORMS_URL,
      UMAK_DOWNLOADABLE_FORMS.filter((f) => f.officialPageUrl === UMAK_CLP_FORMS_URL)
    );
    for (const [formId, url] of Object.entries(liveClpLinks)) {
      if (!resolvedUrls[formId]) {
        resolvedUrls[formId] = url;
      }
    }
  }

  const data: LiveFormsSyncResponse = {
    updatedAt: new Date().toISOString(),
    liveResolvedCount: Object.keys(resolvedUrls).length,
    totalForms: UMAK_DOWNLOADABLE_FORMS.length,
    resolvedUrls,
    sourcePages: {
      studentForms: UMAK_STUDENT_FORMS_URL,
      clpForms: UMAK_CLP_FORMS_URL,
    },
  };

  cachedFormsPayload = { fetchedAtMs: now, data };
  return data;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface StudentChecklistIdentity {
  studentName: string;
  studentNumber: string;
  college: string;
  program: string;
  email?: string | null;
}

/**
 * Generates an offline-ready printable Form Checklist & Submission Guide (HTML)
 * pre-filled with the student's UMak details so every form can be saved offline cleanly.
 */
export function buildOfflinePrintableChecklistHtml(
  form: UmakDownloadableForm,
  student: StudentChecklistIdentity,
  downloadUrl: string
): string {
  const safeUrl = isSafeFormResourceUrl(downloadUrl) ? downloadUrl : form.officialPageUrl;
  const stepsHtml = form.instructions
    .map((step) => `<li>${escapeHtml(step)}</li>`)
    .join('\n          ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(form.code ? `${form.code} — ${form.title}` : form.title)} | UMak One</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; max-width: 720px; margin: 32px auto; padding: 0 20px; line-height: 1.55; }
    .header { background: #0B1F4B; color: #fff; padding: 20px 24px; border-radius: 14px; border-bottom: 4px solid #FACC15; }
    .header h1 { margin: 4px 0 0; font-size: 20px; }
    .badge { display: inline-block; background: #FACC15; color: #0B1F4B; font-weight: 700; font-size: 11px; padding: 3px 9px; border-radius: 999px; letter-spacing: 0.04em; text-transform: uppercase; }
    .card { border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px 20px; margin-top: 16px; }
    .card h2 { margin: 0 0 10px; font-size: 14px; color: #1D4ED8; text-transform: uppercase; letter-spacing: 0.05em; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px 18px; font-size: 13px; }
    .label { color: #64748b; font-size: 11px; text-transform: uppercase; font-weight: 700; }
    .val { font-weight: 600; color: #0f172a; }
    .notice { background: #fef9c3; border: 1px solid #facc15; padding: 12px 16px; border-radius: 10px; margin-top: 16px; font-size: 13px; }
    ol { margin: 0; padding-left: 20px; font-size: 13.5px; }
    li { margin-bottom: 6px; }
    a { color: #1D4ED8; word-break: break-all; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <span class="badge">${escapeHtml(form.code ? `${form.code} · ${form.format}` : form.format)}</span>
    <h1>${escapeHtml(form.title)}</h1>
    <div style="font-size:12px;opacity:.85;margin-top:4px;">University of Makati · ${escapeHtml(form.groupLabel)}</div>
  </div>

  <div class="card">
    <h2>Student Reference Details</h2>
    <div class="grid">
      <div><div class="label">Full Name</div><div class="val">${escapeHtml(student.studentName || 'UMak Student')}</div></div>
      <div><div class="label">Student Number</div><div class="val">${escapeHtml(student.studentNumber || '—')}</div></div>
      <div><div class="label">College / Institute</div><div class="val">${escapeHtml(student.college || '—')}</div></div>
      <div><div class="label">Program</div><div class="val">${escapeHtml(student.program || '—')}</div></div>
    </div>
  </div>

  ${
    form.note || form.importantNotice
      ? `<div class="notice"><strong>Reminder:</strong> ${escapeHtml(
          [form.note, form.importantNotice].filter(Boolean).join(' ')
        )}</div>`
      : ''
  }

  <div class="card">
    <h2>Filing &amp; Download Checklist</h2>
    <ol>
          ${stepsHtml}
    </ol>
  </div>

  <div class="card">
    <h2>Official UMak Source &amp; Office</h2>
    <div style="font-size:13px;">
      <div><strong>Office:</strong> ${escapeHtml(form.office)}</div>
      ${form.contactEmail ? `<div><strong>Email:</strong> ${escapeHtml(form.contactEmail)}</div>` : ''}
      ${form.contactPhone ? `<div><strong>Telephone:</strong> ${escapeHtml(form.contactPhone)}</div>` : ''}
      <div style="margin-top:8px;"><strong>Official Download Link:</strong> <a href="${escapeHtml(safeUrl)}">${escapeHtml(safeUrl)}</a></div>
    </div>
  </div>
</body>
</html>`;
}

export function buildSafeChecklistFilename(form: UmakDownloadableForm): string {
  const base = (form.code || form.id)
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `umak-${base || 'form'}-checklist.html`;
}
