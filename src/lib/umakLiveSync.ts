import { INITIAL_NEWS_ITEMS, type NewsCategory, type NewsItem } from '../data/news';

export type LiveSyncSourceKind = 'umak-wp' | 'umak-rss' | 'umak-live-index' | 'bundled-fallback';

export interface LiveUmakSyncResult {
  updatedAt: string;
  source: LiveSyncSourceKind;
  sourceLabel: string;
  liveCount: number;
  websiteStatus?: 'online' | 'maintenance' | 'degraded';
  items: NewsItem[];
}

const ALLOWED_EXTERNAL_HOSTS = new Set([
  'umak.edu.ph',
  'www.umak.edu.ph',
  'news.google.com',
]);

const WP_POSTS_URL =
  'https://www.umak.edu.ph/wp-json/wp/v2/posts?per_page=18&_embed=wp:term';

const DIRECT_UMAK_RSS_FEEDS: Array<{ url: string; defaultCategory: Exclude<NewsCategory, 'All'>; label: string }> = [
  {
    url: 'https://www.umak.edu.ph/category/announcements/feed/',
    defaultCategory: 'Announcements',
    label: 'UMak Announcements',
  },
  {
    url: 'https://www.umak.edu.ph/category/admissions-advisories/feed/',
    defaultCategory: 'Admissions',
    label: 'Admissions Advisories',
  },
  {
    url: 'https://www.umak.edu.ph/feed/',
    defaultCategory: 'Campus Life',
    label: 'UMak Official Website',
  },
];

const LIVE_UMAK_INDEX_RSS_URL =
  'https://news.google.com/rss/search?q=site:www.umak.edu.ph&hl=en-PH&gl=PH&ceid=PH:en';

const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const FORCE_COOLDOWN_MS = 25 * 1000; // 25s rate guard on manual force-refresh
let cachedResult: LiveUmakSyncResult | null = null;
let cachedAtMs = 0;

/**
 * Validates that an external link from a fetched feed is strictly http(s) on an
 * allowlisted UMak or verified index hostname — blocking javascript:/data:/SSRF hosts.
 */
export function isSafeUmakFeedUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 10 || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_EXTERNAL_HOSTS.has(host)) return true;
    if (host.endsWith('.umak.edu.ph') && !host.startsWith('.')) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Safely strips HTML/XML markup and decodes common entities into clean plain text.
 */
export function stripHtmlToPlainText(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');
  const decoded = withoutCdata
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&#39;|&apos;/gi, "'")
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#8216;|&#8217;/gi, "'")
    .replace(/&#8220;|&#8221;/gi, '"')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code >= 32 && code <= 126 ? String.fromCharCode(code) : ' ';
    });
  return decoded
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function cleanUmakHeadline(rawTitle: string): string {
  const plain = stripHtmlToPlainText(rawTitle)
    .replace(/\s*[-–|]\s*University of Makati(?:\s*[-–|]\s*PH)?\s*$/i, '')
    .replace(/\s*[-–|]\s*UMak\s*$/i, '')
    .trim();
  return plain.slice(0, 150);
}

export function classifyUmakNewsCategory(
  title: string,
  summary: string,
  hint?: string
): Exclude<NewsCategory, 'All'> {
  const text = `${hint ?? ''} ${title} ${summary}`.toLowerCase();
  if (
    /\b(admission|admissions|olca|applicant|freshmen|transferee|shs|hsu|entrance exam|scholarship|grant|tuition|fee|enrollment|enlistment)\b/.test(
      text
    )
  ) {
    return 'Admissions';
  }
  if (
    /\b(registrar|olrog|olf|olfp|oltra|curriculum|faculty|semester|graduation|graduate program|ched|copc|academic|calendar|grades|tbl hub|library|exam|internship)\b/.test(
      text
    )
  ) {
    return 'Academic';
  }
  if (
    /\b(advisory|announcement|memo|memorandum|schedule|suspension|holiday|notice|reminder|scan to pay|deadline|window|policy|guidelines)\b/.test(
      text
    )
  ) {
    return 'Announcements';
  }
  return 'Campus Life';
}

export function formatNewsDateLabel(dateInput: string | number | Date): { label: string; ts: number } {
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) {
    const now = new Date();
    return {
      label: now.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
      ts: 0,
    };
  }
  return {
    label: parsed.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }),
    ts: parsed.getTime(),
  };
}

function estimateReadTime(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const mins = Math.max(1, Math.min(6, Math.ceil(words / 45)));
  return `${mins} min read`;
}

function makeStableId(prefix: string, seed: string): string {
  let hash = 5381;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) + hash + seed.charCodeAt(i)) >>> 0;
  }
  return `${prefix}-${hash.toString(36)}`;
}

interface ScoredNewsItem {
  item: NewsItem;
  ts: number;
}

function truncateCleanly(text: string, maxLen = 240): string {
  const clean = text.trim();
  if (clean.length <= maxLen) return clean;
  const sliced = clean.slice(0, maxLen);
  const lastSpace = sliced.lastIndexOf(' ');
  const base = (lastSpace > maxLen * 0.65 ? sliced.slice(0, lastSpace) : sliced).replace(/[,;:\-–—]+$/, '').trim();
  return `${base}…`;
}

/**
 * Parses official UMak WordPress REST API posts (`wp-json/wp/v2/posts`) into clean NewsItems.
 */
export function parseWordPressPostsToNews(rawJson: unknown): NewsItem[] {
  if (!Array.isArray(rawJson)) return [];
  const scored: ScoredNewsItem[] = [];

  for (const post of rawJson) {
    if (!post || typeof post !== 'object') continue;
    const p = post as {
      id?: number | string;
      date?: string;
      date_gmt?: string;
      link?: string;
      title?: { rendered?: string };
      excerpt?: { rendered?: string };
      _embedded?: { 'wp:term'?: Array<Array<{ name?: string }>> };
    };

    const url = typeof p.link === 'string' ? p.link.trim() : '';
    if (!isSafeUmakFeedUrl(url)) continue;

    const title = cleanUmakHeadline(p.title?.rendered ?? '');
    if (title.length < 4) continue;

    const termNames =
      p._embedded?.['wp:term']
        ?.flat()
        .map((t) => (typeof t?.name === 'string' ? t.name : ''))
        .filter(Boolean) ?? [];
    const termHint = termNames.join(' ');

    const rawSummary = stripHtmlToPlainText(p.excerpt?.rendered ?? '');
    const summary =
      rawSummary.length >= 15
        ? truncateCleanly(rawSummary, 240)
        : `Official update published on the University of Makati website (${title}).`;

    const { label: dateLabel, ts } = formatNewsDateLabel(p.date_gmt || p.date || '');
    const category = classifyUmakNewsCategory(title, summary, termHint);

    scored.push({
      ts,
      item: {
        id: `umak-wp-${String(p.id ?? makeStableId('wp', url))}`,
        title,
        summary,
        category,
        date: dateLabel,
        readTime: estimateReadTime(`${title} ${summary}`),
        sourceLabel: termNames[0] ? `UMak · ${stripHtmlToPlainText(termNames[0])}` : 'umak.edu.ph',
        url,
      },
    });
  }

  return finalizeLiveNewsList(scored);
}

function extractXmlTag(block: string, tag: string): string {
  const rx = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const match = block.match(rx);
  return match ? match[1].trim() : '';
}

function extractXmlAttr(block: string, tag: string, attr: string): string {
  const rx = new RegExp(`<${tag}[^>]*\\s${attr}=["']([^"']+)["'][^>]*>`, 'i');
  const match = block.match(rx);
  return match ? match[1].trim() : '';
}

/**
 * Parses standard RSS 2.0 XML (from direct `umak.edu.ph/feed/` OR `site:www.umak.edu.ph` live index)
 * into clean, deduplicated, safe NewsItems.
 */
export function parseRssXmlToNews(
  xml: string,
  options: {
    defaultCategory?: Exclude<NewsCategory, 'All'>;
    defaultSourceLabel?: string;
    requireUmakSource?: boolean;
  } = {}
): NewsItem[] {
  if (!xml || typeof xml !== 'string' || !/<item[\s>]/i.test(xml)) return [];

  const itemBlocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  const scored: ScoredNewsItem[] = [];

  for (const block of itemBlocks) {
    const rawTitle = extractXmlTag(block, 'title');
    const rawLink = stripHtmlToPlainText(extractXmlTag(block, 'link'));
    const rawPubDate = extractXmlTag(block, 'pubDate');
    const rawDesc = extractXmlTag(block, 'description');
    const sourceUrl = extractXmlAttr(block, 'source', 'url');
    const sourceName = stripHtmlToPlainText(extractXmlTag(block, 'source'));

    // Skip non-UMak or internal draft document entries (e.g. .docx drafts)
    if (options.requireUmakSource && sourceUrl) {
      if (!/^https?:\/\/([a-z0-9-]+\.)?umak\.edu\.ph(\/|$)/i.test(sourceUrl)) {
        continue;
      }
      // Exclude academic journal PDFs from main student bulletin feed
      if (/^https?:\/\/journals\.umak\.edu\.ph/i.test(sourceUrl)) {
        continue;
      }
    }

    if (!isSafeUmakFeedUrl(rawLink)) continue;

    const title = cleanUmakHeadline(rawTitle);
    if (title.length < 4) continue;
    if (/\.(docx|xlsx|pptx)\b/i.test(title) || /^\(draft\)/i.test(title)) continue;

    const categoryTags = Array.from(
      block.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi),
      (m) => stripHtmlToPlainText(m[1])
    ).filter(Boolean);

    let summary = stripHtmlToPlainText(rawDesc);
    // Google News RSS descriptions often repeat just the title + "University of Makati"
    const normalizedDesc = summary.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (
      summary.length < 28 ||
      normalizedDesc === normalizedTitle ||
      normalizedDesc.startsWith(normalizedTitle)
    ) {
      summary = buildHelpfulUmakSummary(title, categoryTags.join(' '));
    } else {
      summary = truncateCleanly(summary, 240);
    }

    const { label: dateLabel, ts } = formatNewsDateLabel(rawPubDate);
    const category =
      options.defaultCategory && categoryTags.length === 0
        ? classifyUmakNewsCategory(title, summary, options.defaultCategory)
        : classifyUmakNewsCategory(title, summary, categoryTags.join(' '));

    scored.push({
      ts,
      item: {
        id: makeStableId('umak-rss', `${title}|${dateLabel}`),
        title,
        summary,
        category,
        date: dateLabel,
        readTime: estimateReadTime(`${title} ${summary}`),
        sourceLabel:
          options.defaultSourceLabel ||
          (sourceName && /umak|makati/i.test(sourceName) ? 'umak.edu.ph' : 'UMak Official Website'),
        url: rawLink,
      },
    });
  }

  return finalizeLiveNewsList(scored);
}

function buildHelpfulUmakSummary(title: string, hint: string): string {
  const cat = classifyUmakNewsCategory(title, hint);
  if (cat === 'Admissions') {
    return `Live official update from umak.edu.ph covering ${title}. Tap to view requirements, deadlines, and complete guidelines on the UMak portal.`;
  }
  if (cat === 'Academic') {
    return `Official academic notice from the University of Makati regarding ${title}. Tap to read full student details on umak.edu.ph.`;
  }
  if (cat === 'Announcements') {
    return `Latest official advisory from umak.edu.ph: ${title}. Open the official UMak page for complete details and announcements.`;
  }
  return `Official University of Makati update on ${title}. Tap to read the complete post directly on umak.edu.ph.`;
}

function finalizeLiveNewsList(scored: ScoredNewsItem[]): NewsItem[] {
  // Sort newest first
  scored.sort((a, b) => b.ts - a.ts);

  // Deduplicate by normalized title
  const seen = new Set<string>();
  const unique: NewsItem[] = [];
  for (const entry of scored) {
    const key = entry.item.title.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(entry.item);
    if (unique.length >= 16) break;
  }

  if (unique.length > 0) {
    unique[0] = { ...unique[0], featured: true };
  }
  return unique;
}

async function fetchTextWithTimeout(url: string, accept: string, timeoutMs = 6000): Promise<string | null> {
  if (!isSafeUmakFeedUrl(url)) return null;
  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Accept: accept,
        'User-Agent':
          'Mozilla/5.0 (compatible; UMakOneCompanion/2.0; +https://umakone.vercel.app)',
      },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const text = await res.text();
    // Reject Cloudflare challenge interstitials immediately
    if (/<title>\s*Just a moment/i.test(text) || /challenges\.cloudflare\.com/i.test(text)) {
      return null;
    }
    return text;
  } catch {
    return null;
  }
}

/**
 * Fetches live University of Makati announcements, admissions advisories, and campus news:
 *  1) Direct official UMak WordPress REST API (`www.umak.edu.ph/wp-json/wp/v2/posts`)
 *  2) Direct official UMak RSS feeds (`announcements/feed`, `admissions-advisories/feed`, `feed`)
 *  3) Cloudflare-resilient live `site:www.umak.edu.ph` index feed
 *  4) Bundled offline fallback (`INITIAL_NEWS_ITEMS`)
 *
 * Uses a 5-minute in-memory server cache so both Express (`server.ts`) and Vercel (`api/news.ts`)
 * stay super fast without hammering upstream servers.
 */
export async function fetchLiveUmakWebsiteNews(options?: { force?: boolean }): Promise<LiveUmakSyncResult> {
  const now = Date.now();
  const force = Boolean(options?.force);

  if (cachedResult) {
    const age = now - cachedAtMs;
    if (!force && age < CACHE_TTL_MS) {
      return cachedResult;
    }
    if (force && age < FORCE_COOLDOWN_MS) {
      return cachedResult;
    }
  }

  // Tier 1: Direct official UMak WordPress REST API
  const wpText = await fetchTextWithTimeout(WP_POSTS_URL, 'application/json, text/plain', 5000);
  if (wpText) {
    try {
      const json = JSON.parse(wpText) as unknown;
      const wpItems = parseWordPressPostsToNews(json);
      if (wpItems.length > 0) {
        const result: LiveUmakSyncResult = {
          updatedAt: new Date().toISOString(),
          source: 'umak-wp',
          sourceLabel: 'Live · umak.edu.ph',
          liveCount: wpItems.length,
          websiteStatus: 'online',
          items: wpItems,
        };
        cachedResult = result;
        cachedAtMs = now;
        return result;
      }
    } catch {
      // Fall through to RSS
    }
  }

  // Tier 2: Direct official UMak WordPress RSS feeds (announcements + admissions + main)
  const rssTexts = await Promise.all(
    DIRECT_UMAK_RSS_FEEDS.map((feed) =>
      fetchTextWithTimeout(feed.url, 'application/rss+xml, application/xml, text/xml', 4500).then(
        (xml) => ({ feed, xml })
      )
    )
  );
  const directRssScored: ScoredNewsItem[] = [];
  for (const { feed, xml } of rssTexts) {
    if (!xml) continue;
    const parsed = parseRssXmlToNews(xml, {
      defaultCategory: feed.defaultCategory,
      defaultSourceLabel: feed.label,
    });
    for (const item of parsed) {
      directRssScored.push({ item, ts: new Date(item.date).getTime() || 0 });
    }
  }
  const directRssItems = finalizeLiveNewsList(directRssScored);
  if (directRssItems.length > 0) {
    const result: LiveUmakSyncResult = {
      updatedAt: new Date().toISOString(),
      source: 'umak-rss',
      sourceLabel: 'Live · umak.edu.ph',
      liveCount: directRssItems.length,
      websiteStatus: 'online',
      items: directRssItems,
    };
    cachedResult = result;
    cachedAtMs = now;
    return result;
  }

  // Tier 3: Cloudflare-resilient live `site:www.umak.edu.ph` RSS index
  const indexXml = await fetchTextWithTimeout(
    LIVE_UMAK_INDEX_RSS_URL,
    'application/rss+xml, application/xml, text/xml',
    6500
  );
  if (indexXml) {
    const indexedItems = parseRssXmlToNews(indexXml, {
      defaultSourceLabel: 'umak.edu.ph',
      requireUmakSource: true,
    });
    if (indexedItems.length > 0) {
      // Blend fresh live umak.edu.ph posts first, followed by core evergreen student portal advisories
      // (deduplicated so students always have both live website updates and key OLEA/Scan-to-Pay guides)
      const combined: NewsItem[] = [...indexedItems];
      const seenTitles = new Set(
        combined.map((i) => i.title.toLowerCase().replace(/[^a-z0-9]+/g, ''))
      );
      for (const fallback of INITIAL_NEWS_ITEMS) {
        const key = fallback.title.toLowerCase().replace(/[^a-z0-9]+/g, '');
        if (!seenTitles.has(key)) {
          seenTitles.add(key);
          combined.push({ ...fallback, featured: false });
        }
      }
      const result: LiveUmakSyncResult = {
        updatedAt: new Date().toISOString(),
        source: 'umak-live-index',
        sourceLabel: 'Live · umak.edu.ph',
        liveCount: indexedItems.length,
        items: combined.slice(0, 18),
      };
      cachedResult = result;
      cachedAtMs = now;
      return result;
    }
  }

  // Tier 4: Offline/unreachable fallback (retain previous live cache if available)
  if (cachedResult) {
    return cachedResult;
  }

  return {
    updatedAt: new Date().toISOString(),
    source: 'bundled-fallback',
    sourceLabel: 'Cached UMak Advisories',
    liveCount: 0,
    websiteStatus: 'maintenance',
    items: INITIAL_NEWS_ITEMS,
  };
}
