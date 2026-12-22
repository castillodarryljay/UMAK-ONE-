import type { ServiceCategory } from './links';
import type { NewsCategory } from './news';

export type HeronPose =
  | 'wave-hello'
  | 'holding-id-card'
  | 'scan-qr-phone'
  | 'searching-magnifying-glass'
  | 'announcement-megaphone'
  | 'checklist-clipboard'
  | 'lost-reading-map'
  | 'thinking'
  | 'reading-book-glasses'
  | 'cheering-wings-up'
  | 'thumbs-up'
  | 'love-heart-hands'
  | 'presenting-pointing'
  | 'graduation-diploma'
  | 'rainy-day-umbrella'
  | 'sleeping-at-desk'
  | 'surprised-shocked'
  | 'coffee-break'
  | 'drinking-boba-milk-tea'
  | 'basketball-spin'
  | 'listening-headphones-notes'
  | 'typing-laptop'
  | 'using-phone'
  | 'walking-backpack-schedule';

export type HeronPoseCategory = 'Campus' | 'Study & Tech' | 'Actions' | 'Moods';

export interface HeronMascotAsset {
  id: HeronPose;
  src: string;
  label: string;
  alt: string;
  category: HeronPoseCategory;
}

export const HERON_MASCOT_LIST: readonly HeronMascotAsset[] = [
  {
    id: 'wave-hello',
    src: '/mascot/wave-hello.png',
    label: 'Wave Hello',
    alt: 'UMak Heron mascot waving hello',
    category: 'Moods',
  },
  {
    id: 'holding-id-card',
    src: '/mascot/holding-id-card.png',
    label: 'UMak ID Pass',
    alt: 'UMak Heron mascot holding a UMak ID card',
    category: 'Campus',
  },
  {
    id: 'scan-qr-phone',
    src: '/mascot/scan-qr-phone.png',
    label: 'Scan QR',
    alt: 'UMak Heron mascot showing a QR code on a phone',
    category: 'Actions',
  },
  {
    id: 'searching-magnifying-glass',
    src: '/mascot/searching-magnifying-glass.png',
    label: 'Searching',
    alt: 'UMak Heron mascot searching with a magnifying glass',
    category: 'Actions',
  },
  {
    id: 'announcement-megaphone',
    src: '/mascot/announcement-megaphone.png',
    label: 'Announcement',
    alt: 'UMak Heron mascot announcing with a megaphone',
    category: 'Campus',
  },
  {
    id: 'checklist-clipboard',
    src: '/mascot/checklist-clipboard.png',
    label: 'Checklist & Forms',
    alt: 'UMak Heron mascot checking items off a clipboard',
    category: 'Actions',
  },
  {
    id: 'lost-reading-map',
    src: '/mascot/lost-reading-map.png',
    label: 'Campus Map',
    alt: 'UMak Heron mascot reading a campus map',
    category: 'Campus',
  },
  {
    id: 'thinking',
    src: '/mascot/thinking.png',
    label: 'Thinking',
    alt: 'UMak Heron mascot thinking thoughtfully',
    category: 'Moods',
  },
  {
    id: 'reading-book-glasses',
    src: '/mascot/reading-book-glasses.png',
    label: 'Study Mode',
    alt: 'UMak Heron mascot wearing glasses and reading a book',
    category: 'Study & Tech',
  },
  {
    id: 'cheering-wings-up',
    src: '/mascot/cheering-wings-up.png',
    label: 'Cheering',
    alt: 'UMak Heron mascot cheering with wings raised',
    category: 'Moods',
  },
  {
    id: 'thumbs-up',
    src: '/mascot/thumbs-up.png',
    label: 'Thumbs Up',
    alt: 'UMak Heron mascot giving a thumbs up',
    category: 'Moods',
  },
  {
    id: 'love-heart-hands',
    src: '/mascot/love-heart-hands.png',
    label: 'Heron Love',
    alt: 'UMak Heron mascot making a heart shape with wings',
    category: 'Moods',
  },
  {
    id: 'presenting-pointing',
    src: '/mascot/presenting-pointing.png',
    label: 'Presenting',
    alt: 'UMak Heron mascot presenting and pointing',
    category: 'Actions',
  },
  {
    id: 'graduation-diploma',
    src: '/mascot/graduation-diploma.png',
    label: 'Graduation',
    alt: 'UMak Heron mascot in graduation regalia holding a diploma',
    category: 'Campus',
  },
  {
    id: 'rainy-day-umbrella',
    src: '/mascot/rainy-day-umbrella.png',
    label: 'Rainy Day',
    alt: 'UMak Heron mascot holding a yellow umbrella in a raincoat',
    category: 'Moods',
  },
  {
    id: 'sleeping-at-desk',
    src: '/mascot/sleeping-at-desk.png',
    label: 'Rest Break',
    alt: 'UMak Heron mascot resting at a study desk',
    category: 'Study & Tech',
  },
  {
    id: 'surprised-shocked',
    src: '/mascot/surprised-shocked.png',
    label: 'Surprised',
    alt: 'UMak Heron mascot looking surprised',
    category: 'Moods',
  },
  {
    id: 'coffee-break',
    src: '/mascot/coffee-break.png',
    label: 'Coffee Break',
    alt: 'UMak Heron mascot enjoying a warm cup of coffee',
    category: 'Moods',
  },
  {
    id: 'drinking-boba-milk-tea',
    src: '/mascot/drinking-boba-milk-tea.png',
    label: 'Milk Tea Break',
    alt: 'UMak Heron mascot sipping boba milk tea',
    category: 'Moods',
  },
  {
    id: 'basketball-spin',
    src: '/mascot/basketball-spin.png',
    label: 'Herons Varsity',
    alt: 'UMak Heron mascot spinning a basketball',
    category: 'Campus',
  },
  {
    id: 'listening-headphones-notes',
    src: '/mascot/listening-headphones-notes.png',
    label: 'Study Beats',
    alt: 'UMak Heron mascot listening to headphones while taking notes',
    category: 'Study & Tech',
  },
  {
    id: 'typing-laptop',
    src: '/mascot/typing-laptop.png',
    label: 'Working on Laptop',
    alt: 'UMak Heron mascot typing on a laptop',
    category: 'Study & Tech',
  },
  {
    id: 'using-phone',
    src: '/mascot/using-phone.png',
    label: 'Mobile Companion',
    alt: 'UMak Heron mascot using a smartphone',
    category: 'Study & Tech',
  },
  {
    id: 'walking-backpack-schedule',
    src: '/mascot/walking-backpack-schedule.png',
    label: 'Off to Class',
    alt: 'UMak Heron mascot wearing a backpack with a class schedule',
    category: 'Campus',
  },
] as const;

export const HERON_MASCOT_MAP: Record<HeronPose, HeronMascotAsset> = Object.fromEntries(
  HERON_MASCOT_LIST.map((asset) => [asset.id, asset])
) as Record<HeronPose, HeronMascotAsset>;

export function getHeronMascotAsset(pose: HeronPose): HeronMascotAsset {
  return HERON_MASCOT_MAP[pose] ?? HERON_MASCOT_MAP['wave-hello'];
}

export function getHeronPoseSrc(pose: HeronPose): string {
  return getHeronMascotAsset(pose).src;
}

/**
 * Picks a friendly time-of-day Heron mascot pose for dashboard and greeting moments.
 */
export function getGreetingMascotPose(hour: number): HeronPose {
  const normalized = ((Math.floor(hour) % 24) + 24) % 24;
  if (normalized >= 5 && normalized < 9) return 'coffee-break';
  if (normalized >= 9 && normalized < 13) return 'walking-backpack-schedule';
  if (normalized >= 13 && normalized < 17) return 'drinking-boba-milk-tea';
  if (normalized >= 17 && normalized < 22) return 'reading-book-glasses';
  return 'sleeping-at-desk';
}

/**
 * Picks a contextual Heron mascot pose for a Services category.
 */
export function getServiceCategoryMascotPose(category: ServiceCategory): HeronPose {
  switch (category) {
    case 'Student Portals':
      return 'using-phone';
    case 'Admissions':
      return 'graduation-diploma';
    case 'Offices':
      return 'presenting-pointing';
    case 'Learning':
      return 'reading-book-glasses';
    case 'Forms':
      return 'checklist-clipboard';
    default:
      return 'wave-hello';
  }
}

/**
 * Picks a contextual Heron mascot pose for a News category.
 */
export function getNewsCategoryMascotPose(category: NewsCategory): HeronPose {
  switch (category) {
    case 'Weather':
      return 'rainy-day-umbrella';
    case 'Admissions':
      return 'graduation-diploma';
    case 'Academic':
      return 'reading-book-glasses';
    case 'Campus Life':
      return 'basketball-spin';
    case 'Announcements':
    case 'All':
    default:
      return 'announcement-megaphone';
  }
}

/**
 * Picks a live reactive Heron pose inside Ask Heron based on conversation state and latest topic.
 */
export function getAskHeronMoodPose(options: {
  isStreaming: boolean;
  messageCount: number;
  lastText?: string;
}): HeronPose {
  if (options.isStreaming) return 'thinking';
  if (options.messageCount === 0) return 'wave-hello';

  const text = (options.lastText ?? '').toLowerCase();
  if (/\b(form|forms|clp|pdf|checklist|loa|clearance|medical|rvf|moa)\b/.test(text)) {
    return 'checklist-clipboard';
  }
  if (/\b(map|building|campus|west rembo|directions|floor|office|college|ccis|cbfs)\b/.test(text)) {
    return 'lost-reading-map';
  }
  if (/\b(scan to pay|scantopay|qr|payment|tuition|gcash|maya)\b/.test(text)) {
    return 'scan-qr-phone';
  }
  if (/\b(id|virtual id|digital id|student number)\b/.test(text)) {
    return 'holding-id-card';
  }
  if (/\b(gwa|grade|grades|olrog|handbook|study|exam|tbl)\b/.test(text)) {
    return 'reading-book-glasses';
  }
  if (/\b(email|draft|letter|itc|password|subject:)\b/.test(text)) {
    return 'typing-laptop';
  }
  if (/\b(congrat|graduat|latin honors|dean|award|admission)\b/.test(text)) {
    return 'graduation-diploma';
  }
  if (/\b(maintenance|offline|down|error|unable)\b/.test(text)) {
    return 'rainy-day-umbrella';
  }
  return 'presenting-pointing';
}
