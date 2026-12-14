import { STUDENT_PORTALS_HUB_URL, type UmakLink } from '../data/links';

export type UmakSiteStatusKind = 'online' | 'maintenance' | 'degraded';

export interface UmakSiteHealthSnapshot {
  status: UmakSiteStatusKind;
  checkedAt: string;
  httpStatus: number | null;
  latencyMs: number | null;
  reason: string;
  websiteReachable: boolean;
  portalReachable: boolean;
}

export interface FallbackOfficeContact {
  office: string;
  email?: string;
  phone?: string;
}

export interface SmartFallbackPlan {
  hubUrl: string | null;
  facebookUrl: string;
  facebookLabel: string;
  offices: FallbackOfficeContact[];
  heronDraftPrompt: string;
  heronButtonLabel: string;
}

export const UMAK_OFFICIAL_FACEBOOK_URL = 'https://www.facebook.com/UMakPH';
export const UMAK_HEALTH_PROBE_PRIMARY_URL = 'https://www.umak.edu.ph/';
export const UMAK_HEALTH_PROBE_PORTAL_URL = STUDENT_PORTALS_HUB_URL;

const HEALTH_CACHE_TTL_MS = 45 * 1000;
const HEALTH_FORCE_COOLDOWN_MS = 10 * 1000;

let cachedHealth: {
  checkedAtMs: number;
  snapshot: UmakSiteHealthSnapshot;
} | null = null;

const MAINTENANCE_BODY_PATTERNS = [
  /under\s+maintenance/i,
  /scheduled\s+maintenance/i,
  /briefly\s+unavailable\s+for\s+scheduled\s+maintenance/i,
  /error\s+establishing\s+a\s+database\s+connection/i,
  /service\s+temporarily\s+unavailable/i,
  /503\s+service\s+unavailable/i,
  /502\s+bad\s+gateway/i,
  /504\s+gateway\s+time-?out/i,
  /website\s+is\s+currently\s+offline/i,
];

const CLOUDFLARE_CHALLENGE_PATTERNS = [
  /<title>\s*Just a moment/i,
  /challenges\.cloudflare\.com/i,
  /cf-browser-verification/i,
  /__cf_chl_/i,
];

/**
 * Returns true when a URL is hosted on umak.edu.ph (or a subdomain like tbl.umak.edu.ph),
 * and false for independently hosted Google Workspace / Drive / YouTube services.
 */
export function isUmakHostedUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl || typeof rawUrl !== 'string') return false;
  try {
    const host = new URL(rawUrl.trim()).hostname.toLowerCase();
    return host === 'umak.edu.ph' || host.endsWith('.umak.edu.ph');
  } catch {
    return false;
  }
}

export interface ProbeEvaluationInput {
  ok: boolean;
  status: number | null;
  htmlSnippet?: string;
  timedOut?: boolean;
  networkError?: boolean;
  cloudflareChallenge?: boolean;
}

/**
 * Pure classifier for a single HTTP probe against umak.edu.ph.
 * Carefully distinguishes true maintenance/outages (5xx, timeouts, maintenance HTML)
 * from Cloudflare bot challenges (403/429 challenge pages), preventing false alarms.
 */
export function classifyUmakProbeResult(input: ProbeEvaluationInput): {
  status: UmakSiteStatusKind;
  reachable: boolean;
  reason: string;
} {
  if (input.timedOut) {
    return {
      status: 'maintenance',
      reachable: false,
      reason: 'umak.edu.ph timed out while responding',
    };
  }

  if (input.networkError || input.status === null) {
    return {
      status: 'maintenance',
      reachable: false,
      reason: 'Unable to reach umak.edu.ph right now',
    };
  }

  const snippet = input.htmlSnippet ?? '';
  const isCfChallenge =
    Boolean(input.cloudflareChallenge) ||
    CLOUDFLARE_CHALLENGE_PATTERNS.some((rx) => rx.test(snippet));

  // Cloudflare bot challenge on 403/429 means the origin website is online behind WAF
  if (isCfChallenge && (input.status === 403 || input.status === 429 || input.status === 503)) {
    return {
      status: 'online',
      reachable: true,
      reason: 'umak.edu.ph is online (protected by Cloudflare)',
    };
  }

  // Maintenance HTML message even if HTTP returned 200 or 503
  if (MAINTENANCE_BODY_PATTERNS.some((rx) => rx.test(snippet))) {
    return {
      status: 'maintenance',
      reachable: false,
      reason: 'umak.edu.ph is displaying a maintenance notice',
    };
  }

  // Standard server outage / gateway error statuses (500–599)
  if (input.status >= 500) {
    return {
      status: 'maintenance',
      reachable: false,
      reason: `umak.edu.ph returned HTTP ${input.status}`,
    };
  }

  if (input.ok || (input.status >= 200 && input.status < 400)) {
    return {
      status: 'online',
      reachable: true,
      reason: 'umak.edu.ph is online',
    };
  }

  // 4xx other than Cloudflare challenge
  if (input.status === 403 || input.status === 429) {
    return {
      status: 'online',
      reachable: true,
      reason: 'umak.edu.ph is online',
    };
  }

  return {
    status: 'degraded',
    reachable: false,
    reason: `umak.edu.ph responded with HTTP ${input.status}`,
  };
}

/**
 * Infers website health from a /api/news response so news sync failures can trigger
 * maintenance mode immediately without waiting for a separate probe.
 */
export function inferMaintenanceFromNewsSync(
  payload: {
    source?: string;
    websiteStatus?: UmakSiteStatusKind;
    liveCount?: number;
  } | null,
  httpOk: boolean
): UmakSiteStatusKind | null {
  if (!httpOk || !payload) {
    return 'maintenance';
  }
  if (payload.websiteStatus === 'maintenance' || payload.websiteStatus === 'online') {
    return payload.websiteStatus;
  }
  if (payload.source === 'umak-wp' || payload.source === 'umak-rss') {
    return 'online';
  }
  if (payload.source === 'bundled-fallback' && (payload.liveCount ?? 0) === 0) {
    return 'maintenance';
  }
  // For umak-live-index (Google News RSS mirror), direct website availability is verified by /api/status
  return null;
}

/**
 * Pure state-transition detector for maintenance & auto-recovery notifications.
 */
export function computeSiteStatusTransition(
  prevStatus: UmakSiteStatusKind,
  nextStatus: UmakSiteStatusKind
): {
  didRecover: boolean;
  didEnterMaintenance: boolean;
} {
  return {
    didRecover: prevStatus === 'maintenance' && nextStatus === 'online',
    didEnterMaintenance: prevStatus !== 'maintenance' && nextStatus === 'maintenance',
  };
}

/**
 * Formats a saved ISO timestamp into a calm, readable label for the maintenance banner
 * (e.g. "2:15 PM", "Yesterday, 5:40 PM", or "Mar 12, 2:15 PM").
 */
export function formatLastSavedTime(
  iso: string | null | undefined,
  now: Date = new Date()
): string {
  if (!iso) return 'your last session';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'your last session';

  const sameDay =
    parsed.getFullYear() === now.getFullYear() &&
    parsed.getMonth() === now.getMonth() &&
    parsed.getDate() === now.getDate();

  const timePart = parsed.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });

  if (sameDay) {
    return timePart;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    parsed.getFullYear() === yesterday.getFullYear() &&
    parsed.getMonth() === yesterday.getMonth() &&
    parsed.getDate() === yesterday.getDate();

  if (isYesterday) {
    return `Yesterday, ${timePart}`;
  }

  const datePart = parsed.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
  return `${datePart}, ${timePart}`;
}

const CORE_FALLBACK_OFFICES: Record<'registrar' | 'accounting' | 'itc' | 'cas', FallbackOfficeContact> = {
  registrar: {
    office: 'University Registrar',
    email: 'registrar@umak.edu.ph',
  },
  accounting: {
    office: 'Accounting Office',
    email: 'accounting@umak.edu.ph',
    phone: '8882-0684',
  },
  itc: {
    office: 'ITC Support',
    email: 'itc_support@umak.edu.ph',
  },
  cas: {
    office: 'Admissions (CAS)',
    email: 'cas@umak.edu.ph',
  },
};

/**
 * Builds tailored working alternatives and an Ask Heron email-draft prompt for any portal/service
 * when umak.edu.ph is under maintenance or temporarily unreachable.
 */
export function getSmartFallbackPlan(link: UmakLink): SmartFallbackPlan {
  const id = link.id.toLowerCase();
  const offices: FallbackOfficeContact[] = [];
  const seenEmails = new Set<string>();

  const pushOffice = (contact: FallbackOfficeContact) => {
    const key = (contact.email || contact.office).toLowerCase();
    if (seenEmails.has(key)) return;
    seenEmails.add(key);
    offices.push(contact);
  };

  // Prioritize the portal's own verified contact first if defined
  if (link.contactEmail || link.contactPhone) {
    pushOffice({
      office: link.category === 'Offices' ? link.title : `${link.title} Contact`,
      email: link.contactEmail,
      phone: link.contactPhone,
    });
  }

  let primaryOfficeLabel = 'the UMak Office';
  let heronDraftPrompt = `Draft a polite follow-up email to UMak Registrar about ${link.title} while the UMak website is under maintenance`;

  if (id.includes('scantopay') || id.includes('accounting') || id.includes('promissory') || id.includes('rvf')) {
    pushOffice(CORE_FALLBACK_OFFICES.accounting);
    pushOffice(CORE_FALLBACK_OFFICES.registrar);
    pushOffice(CORE_FALLBACK_OFFICES.itc);
    primaryOfficeLabel = 'Accounting Office';
    heronDraftPrompt = `Draft an email to Accounting Office about ${link.title} while umak.edu.ph is under maintenance`;
  } else if (id.includes('tbl') || id.includes('email') || id.includes('itc') || id.includes('virtual-id') || id.includes('handbook')) {
    pushOffice(CORE_FALLBACK_OFFICES.itc);
    pushOffice(CORE_FALLBACK_OFFICES.registrar);
    pushOffice(CORE_FALLBACK_OFFICES.accounting);
    primaryOfficeLabel = 'ITC Support';
    heronDraftPrompt = `Draft an email to ITC Support about accessing ${link.title} while umak.edu.ph is under maintenance`;
  } else if (id.includes('olca') || id.includes('admission') || id.includes('scholarship') || id.includes('cas')) {
    pushOffice(CORE_FALLBACK_OFFICES.cas);
    pushOffice(CORE_FALLBACK_OFFICES.registrar);
    pushOffice(CORE_FALLBACK_OFFICES.itc);
    primaryOfficeLabel = 'Admissions (CAS)';
    heronDraftPrompt = `Draft an email to UMak Admissions about ${link.title} while umak.edu.ph is under maintenance`;
  } else {
    // Enrollment (OLEA), OLROG, OLTRA, OLCMAT, OLF, OLFP, general portals
    pushOffice(CORE_FALLBACK_OFFICES.registrar);
    pushOffice(CORE_FALLBACK_OFFICES.accounting);
    pushOffice(CORE_FALLBACK_OFFICES.itc);
    primaryOfficeLabel = 'Registrar';
    heronDraftPrompt = `Draft an email to Registrar about ${link.title} while umak.edu.ph is under maintenance`;
  }

  const normalizedUrl = link.url.replace(/\/+$/, '').toLowerCase();
  const normalizedHub = STUDENT_PORTALS_HUB_URL.replace(/\/+$/, '').toLowerCase();

  return {
    hubUrl: normalizedUrl === normalizedHub ? null : STUDENT_PORTALS_HUB_URL,
    facebookUrl: UMAK_OFFICIAL_FACEBOOK_URL,
    facebookLabel: 'UMak Official Facebook',
    offices: offices.slice(0, 3),
    heronDraftPrompt,
    heronButtonLabel: `Ask Heron to draft ${primaryOfficeLabel} follow-up email`,
  };
}

async function probeUrl(url: string, timeoutMs = 5500): Promise<{
  status: UmakSiteStatusKind;
  reachable: boolean;
  httpStatus: number | null;
  latencyMs: number;
  reason: string;
}> {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: {
        Accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'User-Agent':
          'Mozilla/5.0 (compatible; UMakOneHealthCheck/2.5; +https://umakone.vercel.app)',
      },
      signal: controller.signal,
    });

    const latencyMs = Date.now() - started;
    const cfMitigated = res.headers.get('cf-mitigated') === 'challenge';
    let snippet = '';
    try {
      const text = await res.text();
      snippet = text.slice(0, 3000);
    } catch {
      snippet = '';
    }

    const evaluated = classifyUmakProbeResult({
      ok: res.ok,
      status: res.status,
      htmlSnippet: snippet,
      cloudflareChallenge: cfMitigated,
    });

    return {
      status: evaluated.status,
      reachable: evaluated.reachable,
      httpStatus: res.status,
      latencyMs,
      reason: evaluated.reason,
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    const isAbort =
      err instanceof Error &&
      (err.name === 'AbortError' || err.name === 'TimeoutError' || /timeout|aborted/i.test(err.message));

    const evaluated = classifyUmakProbeResult({
      ok: false,
      status: null,
      timedOut: isAbort,
      networkError: !isAbort,
    });

    return {
      status: evaluated.status,
      reachable: false,
      httpStatus: null,
      latencyMs,
      reason: evaluated.reason,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Live server-side check against umak.edu.ph and the Student Portals Hub with short caching
 * so both Express (`server.ts`) and Vercel (`api/status.ts`) detect maintenance fast and safely.
 */
export async function checkUmakWebsiteHealth(options?: {
  force?: boolean;
}): Promise<UmakSiteHealthSnapshot> {
  const now = Date.now();
  const force = Boolean(options?.force);

  if (cachedHealth) {
    const age = now - cachedHealth.checkedAtMs;
    if (!force && age < HEALTH_CACHE_TTL_MS) {
      return cachedHealth.snapshot;
    }
    if (force && age < HEALTH_FORCE_COOLDOWN_MS) {
      return cachedHealth.snapshot;
    }
  }

  const primary = await probeUrl(UMAK_HEALTH_PROBE_PRIMARY_URL, 5500);
  if (primary.reachable) {
    const snapshot: UmakSiteHealthSnapshot = {
      status: 'online',
      checkedAt: new Date().toISOString(),
      httpStatus: primary.httpStatus,
      latencyMs: primary.latencyMs,
      reason: primary.reason,
      websiteReachable: true,
      portalReachable: true,
    };
    cachedHealth = { checkedAtMs: now, snapshot };
    return snapshot;
  }

  // Secondary check against Student Portals Hub before declaring full maintenance
  const portal = await probeUrl(UMAK_HEALTH_PROBE_PORTAL_URL, 4500);
  const overallStatus: UmakSiteStatusKind = portal.reachable ? 'online' : 'maintenance';
  const snapshot: UmakSiteHealthSnapshot = {
    status: overallStatus,
    checkedAt: new Date().toISOString(),
    httpStatus: portal.reachable ? portal.httpStatus : primary.httpStatus,
    latencyMs: portal.reachable ? portal.latencyMs : primary.latencyMs,
    reason: portal.reachable ? portal.reason : primary.reason,
    websiteReachable: primary.reachable,
    portalReachable: portal.reachable,
  };

  cachedHealth = { checkedAtMs: now, snapshot };
  return snapshot;
}
