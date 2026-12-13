import React from 'react';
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
  ({ className = 'h-10 w-10 rounded-xl' }) => {
    return (
      <img
        src="/umak-logo.png"
        alt="UMak One logo"
        draggable={false}
        decoding="async"
        className={`bg-[#0D204A] object-cover select-none ring-1 ring-white/15 ${className}`}
      />
    );
  }
);

HeronBadgeSvg.displayName = 'HeronBadgeSvg';
