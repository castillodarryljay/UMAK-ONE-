import { appendGoogleAuthUser, isGoogleHostedServiceUrl } from './googleAccountUrls';

export type HeronInlineToken =
  | { type: 'text'; value: string }
  | { type: 'bold'; value: string }
  | { type: 'italic'; value: string }
  | { type: 'code'; value: string }
  | {
      type: 'link';
      label: string;
      href: string;
      isGoogle: boolean;
      isDownload: boolean;
    };

/**
 * Generates a short, human-friendly button label when a response contains a bare URL
 * so Ask Heron never dumps long raw URLs in the chat bubble.
 */
export function getFriendlyUrlLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const path = parsed.pathname.toLowerCase();

    if (host === 'drive.google.com') return 'Open in Google Drive';
    if (host === 'docs.google.com') {
      if (path.includes('/forms/')) return 'Open Google Form';
      if (path.includes('/drawings/')) return 'View Flowchart';
      return 'Open Google Doc';
    }
    if (host === 'sites.google.com') return 'Open UMak Site';
    if (host === 'mail.google.com') return 'Open UMak Gmail';
    if (path.endsWith('.pdf')) return 'Download PDF';
    if (host.endsWith('umak.edu.ph')) {
      const seg = parsed.pathname.split('/').filter(Boolean)[0];
      if (seg) return `Open UMak ${seg.toUpperCase()}`;
      return 'Open umak.edu.ph';
    }
    return `Open ${host.replace(/^www\./, '')}`;
  } catch {
    return 'Open Link';
  }
}

function isDownloadButtonLabel(label: string, href: string): boolean {
  const lower = label.toLowerCase();
  return (
    /\b(download|pdf|png|jpg|doc|template)\b/.test(lower) ||
    /\.pdf(\?|#|$)/i.test(href) ||
    /drive\.google\.com\/file\/d\//i.test(href)
  );
}

/**
 * Tokenizes one line of Ask Heron markdown safely into structured React-ready tokens.
 * Handles bold-wrapped links (**[Label](url)**), standard links ([Label](url)),
 * bare URLs (converted to clean button labels), bold, italic, and inline code.
 * Automatically binds Google links to the user's logged-in UMak One Google account.
 */
export function tokenizeHeronInline(
  content: string,
  signedInGoogleEmail?: string | null
): HeronInlineToken[] {
  // Priority order: bold-wrapped link -> standard link -> bold -> italic -> inline code -> bare URL
  const tokenRegex =
    /\*\*\[([^\]]+)\]\((https?:\/\/(?:[^\s()]+|\([^\s()]*\))+)\)\*\*|\[([^\]]+)\]\((https?:\/\/(?:[^\s()]+|\([^\s()]*\))+)\)|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*|`([^`\n]+)`|(https?:\/\/(?:[^\s()]+|\([^\s()]*\))+)/g;

  const tokens: HeronInlineToken[] = [];
  let lastIndex = 0;

  for (const match of content.matchAll(tokenRegex)) {
    const matchIndex = match.index ?? 0;
    if (matchIndex > lastIndex) {
      tokens.push({ type: 'text', value: content.slice(lastIndex, matchIndex) });
    }

    if (match[1] && match[2]) {
      // Bold-wrapped markdown link: **[Label](url)**
      const href = appendGoogleAuthUser(match[2], signedInGoogleEmail);
      const label = match[1].trim();
      tokens.push({
        type: 'link',
        label,
        href,
        isGoogle: isGoogleHostedServiceUrl(href),
        isDownload: isDownloadButtonLabel(label, href),
      });
    } else if (match[3] && match[4]) {
      // Standard markdown link: [Label](url)
      const href = appendGoogleAuthUser(match[4], signedInGoogleEmail);
      const label = match[3].trim();
      tokens.push({
        type: 'link',
        label,
        href,
        isGoogle: isGoogleHostedServiceUrl(href),
        isDownload: isDownloadButtonLabel(label, href),
      });
    } else if (match[5]) {
      tokens.push({ type: 'bold', value: match[5] });
    } else if (match[6]) {
      tokens.push({ type: 'italic', value: match[6] });
    } else if (match[7]) {
      tokens.push({ type: 'code', value: match[7] });
    } else if (match[8]) {
      // Bare URL — strip trailing sentence punctuation so link stays valid
      const raw = match[8];
      const trailingMatch = raw.match(/[.,;!?]+$/);
      const cleanUrl = trailingMatch ? raw.slice(0, -trailingMatch[0].length) : raw;
      const href = appendGoogleAuthUser(cleanUrl, signedInGoogleEmail);
      const label = getFriendlyUrlLabel(cleanUrl);
      tokens.push({
        type: 'link',
        label,
        href,
        isGoogle: isGoogleHostedServiceUrl(href),
        isDownload: isDownloadButtonLabel(label, href),
      });
      if (trailingMatch) {
        tokens.push({ type: 'text', value: trailingMatch[0] });
      }
    }

    lastIndex = matchIndex + match[0].length;
  }

  if (lastIndex < content.length) {
    tokens.push({ type: 'text', value: content.slice(lastIndex) });
  }

  return tokens;
}

/**
 * Splits a full Heron reply into reveal chunks without ever splitting inside a
 * Markdown link, bold span, or code span (prevents raw `[Label](url)` flicker while streaming).
 */
export function splitHeronRevealUnits(text: string): string[] {
  const atomicRegex =
    /(\*\*\[[^\]]+\]\(https?:\/\/(?:[^\s()]+|\([^\s()]*\))+\)\*\*|\[[^\]]+\]\(https?:\/\/(?:[^\s()]+|\([^\s()]*\))+\)|\*\*[^*\n]+\*\*|`[^`\n]+`|\s+)/g;
  return text.split(atomicRegex).filter((part) => part.length > 0);
}
