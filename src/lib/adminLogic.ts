import { NEWS_SOURCES, type NewsCategory, type NewsItem } from '../data/news';

export type FeedbackCategory = 'broken-link' | 'suggestion' | 'bug' | 'other';
export type FeedbackStatus = 'open' | 'reviewed' | 'resolved';

export interface AdminFeedbackTicket {
  id: string;
  uid: string;
  senderName: string;
  senderEmail: string;
  studentNumber: string;
  category: FeedbackCategory;
  message: string;
  status: FeedbackStatus;
  adminNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AdminUserRecord {
  uid: string;
  email: string;
  isUmakAccount: boolean;
  displayName: string;
  photoURL: string;
  studentNumber: string;
  college: string;
  program: string;
  yearLevel: string;
  favoritesCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}

export type AnnouncementCategory = Exclude<NewsCategory, 'All'>;

export interface CampusAnnouncementRecord {
  id: string;
  title: string;
  summary: string;
  category: AnnouncementCategory;
  dateLabel: string;
  readTime: string;
  sourceLabel: string;
  url: string;
  featured: boolean;
  active: boolean;
  authorUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface AnnouncementDraftInput {
  title: string;
  summary: string;
  category: AnnouncementCategory;
  dateLabel?: string;
  readTime?: string;
  sourceLabel?: string;
  url?: string;
  featured: boolean;
  active: boolean;
}

export interface SanitizedAnnouncementPayload {
  title: string;
  summary: string;
  category: AnnouncementCategory;
  dateLabel: string;
  readTime: string;
  sourceLabel: string;
  url: string;
  featured: boolean;
  active: boolean;
}

export interface AdminUserCounts {
  totalUsers: number;
  umakVerifiedUsers: number;
  externalUsers: number;
}

export interface AdminKpiSummary {
  totalUsers: number;
  umakVerifiedUsers: number;
  externalUsers: number;
  totalFeedback: number;
  openFeedback: number;
  reviewedFeedback: number;
  resolvedFeedback: number;
  totalAnnouncements: number;
  activeAnnouncements: number;
  feedbackByCategory: Record<FeedbackCategory, number>;
}

const VALID_ANNOUNCEMENT_CATEGORIES: readonly AnnouncementCategory[] = [
  'Announcements',
  'Admissions',
  'Academic',
  'Campus Life',
];

/**
 * Strictly validates that a URL uses http:// or https:// so malicious
 * javascript:, data:, or vbscript: links can never be stored or rendered.
 */
export function isSafeHttpUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 8 || trimmed.length > 300) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      Boolean(parsed.hostname)
    );
  } catch {
    return false;
  }
}

export function formatShortDateLabel(date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  });
}

export function sanitizeAnnouncementDraft(
  draft: AnnouncementDraftInput,
  now = new Date()
): { valid: true; data: SanitizedAnnouncementPayload } | { valid: false; error: string } {
  const title = draft.title.trim().slice(0, 140);
  if (title.length < 3) {
    return { valid: false, error: 'Headline must be at least 3 characters.' };
  }

  const summary = draft.summary.trim().slice(0, 600);
  if (summary.length < 5) {
    return { valid: false, error: 'Summary must be at least 5 characters.' };
  }

  const category: AnnouncementCategory = VALID_ANNOUNCEMENT_CATEGORIES.includes(draft.category)
    ? draft.category
    : 'Announcements';

  const rawUrl = (draft.url ?? '').trim();
  const resolvedUrl = rawUrl.length === 0 ? NEWS_SOURCES.announcements : rawUrl;
  if (!isSafeHttpUrl(resolvedUrl)) {
    return {
      valid: false,
      error: 'Link URL must start with https:// or http:// and be under 300 characters.',
    };
  }

  const dateLabel = (draft.dateLabel?.trim() || formatShortDateLabel(now)).slice(0, 40);
  const readTime = (draft.readTime?.trim() || '2 min read').slice(0, 24);
  const sourceLabel = (draft.sourceLabel?.trim() || 'UMak One Advisory').slice(0, 60);

  return {
    valid: true,
    data: {
      title,
      summary,
      category,
      dateLabel: dateLabel.length >= 3 ? dateLabel : formatShortDateLabel(now),
      readTime: readTime.length >= 3 ? readTime : '2 min read',
      sourceLabel: sourceLabel.length >= 2 ? sourceLabel : 'UMak One Advisory',
      url: resolvedUrl,
      featured: Boolean(draft.featured),
      active: Boolean(draft.active),
    },
  };
}

export function computeAdminKpis(
  users: AdminUserRecord[],
  feedback: AdminFeedbackTicket[],
  announcements: CampusAnnouncementRecord[],
  userCountsOverride?: AdminUserCounts | null
): AdminKpiSummary {
  let loadedUmakUsers = 0;
  for (const u of users) {
    if (u.isUmakAccount) loadedUmakUsers += 1;
  }

  const totalUsers = userCountsOverride
    ? Math.max(userCountsOverride.totalUsers, users.length)
    : users.length;
  const umakVerifiedUsers = userCountsOverride
    ? Math.min(totalUsers, Math.max(userCountsOverride.umakVerifiedUsers, loadedUmakUsers))
    : loadedUmakUsers;
  const externalUsers = Math.max(0, totalUsers - umakVerifiedUsers);

  let openFeedback = 0;
  let reviewedFeedback = 0;
  let resolvedFeedback = 0;
  const feedbackByCategory: Record<FeedbackCategory, number> = {
    'broken-link': 0,
    suggestion: 0,
    bug: 0,
    other: 0,
  };

  for (const item of feedback) {
    if (item.status === 'open') openFeedback += 1;
    else if (item.status === 'reviewed') reviewedFeedback += 1;
    else if (item.status === 'resolved') resolvedFeedback += 1;

    if (item.category in feedbackByCategory) {
      feedbackByCategory[item.category] += 1;
    }
  }

  let activeAnnouncements = 0;
  for (const ann of announcements) {
    if (ann.active) activeAnnouncements += 1;
  }

  return {
    totalUsers,
    umakVerifiedUsers,
    externalUsers,
    totalFeedback: feedback.length,
    openFeedback,
    reviewedFeedback,
    resolvedFeedback,
    totalAnnouncements: announcements.length,
    activeAnnouncements,
    feedbackByCategory,
  };
}

/**
 * Merges a newly fetched page of admin user records into the existing list,
 * deduplicating by `uid` while keeping newest records fresh.
 */
export function mergeAdminUserPages(
  existing: AdminUserRecord[],
  incoming: AdminUserRecord[]
): AdminUserRecord[] {
  const byUid = new Map<string, AdminUserRecord>();
  for (const u of existing) {
    byUid.set(u.uid, u);
  }
  for (const u of incoming) {
    byUid.set(u.uid, u);
  }
  return Array.from(byUid.values());
}

export function filterFeedbackTickets(
  tickets: AdminFeedbackTicket[],
  options: {
    status: 'all' | FeedbackStatus;
    category: 'all' | FeedbackCategory;
    query: string;
  }
): AdminFeedbackTicket[] {
  const q = options.query.trim().toLowerCase();
  return tickets.filter((ticket) => {
    if (options.status !== 'all' && ticket.status !== options.status) return false;
    if (options.category !== 'all' && ticket.category !== options.category) return false;
    if (!q) return true;
    return (
      ticket.message.toLowerCase().includes(q) ||
      ticket.senderName.toLowerCase().includes(q) ||
      ticket.senderEmail.toLowerCase().includes(q) ||
      ticket.studentNumber.toLowerCase().includes(q) ||
      ticket.adminNote.toLowerCase().includes(q)
    );
  });
}

export function filterUserDirectory(
  users: AdminUserRecord[],
  options: {
    filter: 'all' | 'umak' | 'external';
    query: string;
  }
): AdminUserRecord[] {
  const q = options.query.trim().toLowerCase();
  return users.filter((u) => {
    if (options.filter === 'umak' && !u.isUmakAccount) return false;
    if (options.filter === 'external' && u.isUmakAccount) return false;
    if (!q) return true;
    return (
      u.displayName.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      u.studentNumber.toLowerCase().includes(q) ||
      u.college.toLowerCase().includes(q) ||
      u.program.toLowerCase().includes(q)
    );
  });
}

/**
 * Converts active live Firestore announcements into NewsItems and merges them
 * ahead of bundled defaults, keeping featured items first and filtering unsafe URLs.
 */
export function mergeLiveAnnouncementsWithNews(
  liveAnnouncements: CampusAnnouncementRecord[],
  fallbackNews: NewsItem[]
): NewsItem[] {
  const liveItems: NewsItem[] = liveAnnouncements
    .filter((ann) => ann.active && isSafeHttpUrl(ann.url))
    .sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return b.createdAtMs - a.createdAtMs;
    })
    .map((ann) => ({
      id: `live-${ann.id}`,
      title: ann.title,
      summary: ann.summary,
      category: ann.category,
      date: ann.dateLabel,
      readTime: ann.readTime,
      sourceLabel: ann.sourceLabel,
      url: ann.url,
      featured: ann.featured,
    }));

  const seen = new Set(liveItems.map((i) => i.id));
  const mergedFallback = fallbackNews.filter((item) => !seen.has(item.id));
  return [...liveItems, ...mergedFallback];
}

export function formatRelativeTimestamp(ms: number, nowMs = Date.now()): string {
  if (!ms || Number.isNaN(ms)) return 'Just now';
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(ms).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export interface AppUpdateDraftInput {
  version: string;
  title: string;
  summary: string;
  highlights: string[];
  dateLabel?: string;
  active: boolean;
}

export interface SanitizedAppUpdatePayload {
  version: string;
  title: string;
  summary: string;
  highlights: string[];
  dateLabel: string;
  active: boolean;
}

export interface AdminAppUpdateRecord extends SanitizedAppUpdatePayload {
  id: string;
  authorUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export function sanitizeAppUpdateDraft(
  draft: AppUpdateDraftInput,
  now = new Date()
): { valid: true; data: SanitizedAppUpdatePayload } | { valid: false; error: string } {
  const version = draft.version.trim().slice(0, 24);
  if (version.length < 2) {
    return { valid: false, error: 'Version label must be at least 2 characters (e.g. v2.5).' };
  }

  const title = draft.title.trim().slice(0, 140);
  if (title.length < 3) {
    return { valid: false, error: 'Update title must be at least 3 characters.' };
  }

  const summary = draft.summary.trim().slice(0, 600);
  if (summary.length < 5) {
    return { valid: false, error: 'Summary must be at least 5 characters.' };
  }

  const highlights = (Array.isArray(draft.highlights) ? draft.highlights : [])
    .map((h) => String(h).trim().slice(0, 180))
    .filter((h) => h.length > 0)
    .slice(0, 8);

  const rawDate = (draft.dateLabel?.trim() || formatShortDateLabel(now)).slice(0, 40);
  const dateLabel = rawDate.length >= 3 ? rawDate : formatShortDateLabel(now);

  return {
    valid: true,
    data: {
      version,
      title,
      summary,
      highlights,
      dateLabel,
      active: Boolean(draft.active),
    },
  };
}

export function mergeLiveAppUpdatesWithDefaults<
  T extends {
    id: string;
    version: string;
    title: string;
    summary: string;
    highlights: string[];
    dateLabel: string;
    active: boolean;
    createdAtMs: number;
  },
>(liveUpdates: T[], builtInUpdates: T[]): T[] {
  const liveActive = liveUpdates
    .filter((u) => u.active)
    .sort((a, b) => b.createdAtMs - a.createdAtMs);
  const seen = new Set(liveActive.map((u) => u.id));
  const fallback = builtInUpdates.filter((u) => u.active && !seen.has(u.id));
  return [...liveActive, ...fallback];
}

