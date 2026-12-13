import React, { useId } from 'react';
import {
  ArrowsClockwise,
  ArrowsLeftRight,
  Bank,
  BookBookmark,
  BookOpenText,
  Buildings,
  Calculator,
  CalendarCheck,
  CheckCircle,
  ClipboardText,
  Compass,
  Cpu,
  EnvelopeSimple,
  FileText,
  GraduationCap,
  Heartbeat,
  House,
  IdentificationCard,
  ListChecks,
  MapPin,
  Medal,
  Path,
  PenNib,
  Printer,
  QrCode,
  Question,
  Scroll,
  SealCheck,
  Shield,
  ShieldCheck,
  Sparkle,
  Stack,
  Student,
  Ticket,
  Tray,
  Trophy,
  UserPlus,
  type IconProps,
} from '@phosphor-icons/react';
import type { ServiceCategory } from '../data/links';

const ICON_MAP: Record<string, React.ComponentType<IconProps>> = {
  GraduationCap,
  QrCode,
  ArrowLeftRight: ArrowsLeftRight,
  FileCheck2: SealCheck,
  UserPlus,
  BookOpen: BookOpenText,
  Award: Trophy,
  ClipboardCheck: ClipboardText,
  Ticket,
  Layers: Stack,
  FileSpreadsheet: FileText,
  IdCard: IdentificationCard,
  Printer,
  PenTool: PenNib,
  Compass,
  ListChecks,
  Sparkles: Sparkle,
  Repeat: ArrowsClockwise,
  School: Student,
  Home: House,
  CheckCircle2: CheckCircle,
  HelpCircle: Question,
  Route: Path,
  Medal,
  ShieldCheck,
  FileText,
  Calculator,
  Building2: Buildings,
  BadgeCheck: SealCheck,
  Cpu,
  Landmark: Bank,
  MapPin,
  Shield,
  Mail: EnvelopeSimple,
  BookMarked: BookBookmark,
  CalendarDays: CalendarCheck,
  Inbox: Tray,
  HeartPulse: Heartbeat,
  ScrollText: Scroll,
};

const CATEGORY_TILE_STYLES: Record<ServiceCategory, string> = {
  'Student Portals':
    'bg-gradient-to-br from-blue-100 to-blue-50 text-[#1D4ED8] ring-1 ring-inset ring-blue-200/70 dark:from-blue-500/25 dark:to-blue-600/10 dark:text-blue-300 dark:ring-blue-400/25',
  Admissions:
    'bg-gradient-to-br from-amber-100 to-yellow-50 text-amber-800 ring-1 ring-inset ring-amber-200/80 dark:from-amber-400/25 dark:to-amber-500/10 dark:text-[#FACC15] dark:ring-amber-300/25',
  Offices:
    'bg-gradient-to-br from-indigo-100 to-indigo-50 text-indigo-700 ring-1 ring-inset ring-indigo-200/70 dark:from-indigo-500/25 dark:to-indigo-600/10 dark:text-indigo-300 dark:ring-indigo-400/25',
  Learning:
    'bg-gradient-to-br from-emerald-100 to-teal-50 text-emerald-700 ring-1 ring-inset ring-emerald-200/70 dark:from-emerald-500/25 dark:to-teal-500/10 dark:text-emerald-300 dark:ring-emerald-400/25',
  Forms:
    'bg-gradient-to-br from-sky-100 to-cyan-50 text-sky-700 ring-1 ring-inset ring-sky-200/70 dark:from-sky-500/25 dark:to-cyan-500/10 dark:text-sky-300 dark:ring-sky-400/25',
};

interface ServiceIconTileProps {
  name: string;
  category: ServiceCategory;
  size?: 'sm' | 'md' | 'lg';
}

export const ServiceIconTile: React.FC<ServiceIconTileProps> = React.memo(
  ({ name, category, size = 'md' }) => {
    const Icon = ICON_MAP[name] ?? GraduationCap;
    const tileSize =
      size === 'sm'
        ? 'h-10 w-10 rounded-xl'
        : size === 'lg'
        ? 'h-14 w-14 rounded-2xl'
        : 'h-12 w-12 rounded-2xl';
    const iconSize =
      size === 'sm' ? 21 : size === 'lg' ? 28 : 24;

    return (
      <div
        className={`shrink-0 flex items-center justify-center ${tileSize} ${CATEGORY_TILE_STYLES[category]}`}
        aria-hidden="true"
      >
        <Icon size={iconSize} weight="duotone" />
      </div>
    );
  }
);

ServiceIconTile.displayName = 'ServiceIconTile';

export const HeronBadgeSvg: React.FC<{ className?: string }> = React.memo(
  ({ className = 'h-10 w-10' }) => {
    const uid = useId().replace(/:/g, '');
    const bgId = `heron-bg-${uid}`;
    const glowId = `heron-glow-${uid}`;
    const goldId = `heron-gold-${uid}`;

    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgId} x1="4" y1="2" x2="60" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#08163A" />
            <stop offset="0.52" stopColor="#173E9B" />
            <stop offset="1" stopColor="#2563EB" />
          </linearGradient>
          <radialGradient id={glowId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(49 14) rotate(130) scale(36)">
            <stop offset="0" stopColor="#FACC15" stopOpacity="0.42" />
            <stop offset="1" stopColor="#FACC15" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={goldId} x1="18" y1="15" x2="46" y2="48" gradientUnits="userSpaceOnUse">
            <stop offset="0" stopColor="#FEF08A" />
            <stop offset="0.5" stopColor="#FACC15" />
            <stop offset="1" stopColor="#EAB308" />
          </linearGradient>
        </defs>

        {/* Rounded Crest Container */}
        <rect width="64" height="64" rx="16" fill={`url(#${bgId})`} />
        <rect width="64" height="64" rx="16" fill={`url(#${glowId})`} />
        <rect x="1.25" y="1.25" width="61.5" height="61.5" rx="14.75" stroke="#FFFFFF" strokeOpacity="0.18" strokeWidth="1.5" />

        {/* Heraldic UMak Shield */}
        <path
          d="M32 8.5L51 15.2V31.4C51 43.4 42.8 52.1 32 56.2C21.2 52.1 13 43.4 13 31.4V15.2L32 8.5Z"
          fill="#071535"
          fillOpacity="0.62"
          stroke={`url(#${goldId})`}
          strokeWidth="2.1"
          strokeLinejoin="round"
        />

        {/* Inner Shield Hairline */}
        <path
          d="M32 12.2L47.5 17.7V31.1C47.5 41.1 40.9 48.5 32 52.1C23.1 48.5 16.5 41.1 16.5 31.1V17.7L32 12.2Z"
          stroke="#FFFFFF"
          strokeOpacity="0.14"
          strokeWidth="1"
          strokeLinejoin="round"
        />

        {/* Sculpted Golden Heron Wings */}
        <path
          d="M20.2 37.8C22.4 29.2 28.4 22.8 36.8 19.2C34.4 22.8 33.4 25.8 34.2 28.4C37.4 25 41.6 23.2 45.6 22.9C42.1 26.8 39.8 30.8 39.5 34.8C36.4 33.4 33.1 33.9 30.2 35.9C34.2 36.1 37.8 37.4 40.6 39.8C35.2 42 27.2 41.8 20.2 37.8Z"
          fill={`url(#${goldId})`}
        />

        {/* Ivory Heron Head & Beak */}
        <path
          d="M28.4 20.8C29.5 17.3 32.5 15.4 36.1 15.7C37.6 15.8 39.6 16.5 41.6 16.1C39.4 17.8 37.3 18.8 35.1 19C33.1 19.2 31.9 20.6 31.1 22.6C29.8 22.1 28.9 21.6 28.4 20.8Z"
          fill="#FFFFFF"
        />

        {/* Crown Star Accent */}
        <path
          d="M32 43.2L33.2 46L36.2 46.3L33.9 48.2L34.6 51.1L32 49.5L29.4 51.1L30.1 48.2L27.8 46.3L30.8 46L32 43.2Z"
          fill="#FEF08A"
          fillOpacity="0.95"
        />
      </svg>
    );
  }
);

HeronBadgeSvg.displayName = 'HeronBadgeSvg';
