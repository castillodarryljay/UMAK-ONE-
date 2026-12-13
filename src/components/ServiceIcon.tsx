import React from 'react';
import {
  ArrowLeftRight,
  Award,
  BadgeCheck,
  BookMarked,
  BookOpen,
  Building2,
  Calculator,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  Cpu,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  HeartPulse,
  HelpCircle,
  Home,
  IdCard,
  Inbox,
  Landmark,
  Layers,
  ListChecks,
  Mail,
  MapPin,
  Medal,
  PenTool,
  Printer,
  QrCode,
  Repeat,
  Route,
  School,
  ScrollText,
  Shield,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserPlus,
  type LucideProps,
} from 'lucide-react';
import type { ServiceCategory } from '../data/links';

const ICON_MAP: Record<string, React.ComponentType<LucideProps>> = {
  GraduationCap,
  QrCode,
  ArrowLeftRight,
  FileCheck2,
  UserPlus,
  BookOpen,
  Award,
  ClipboardCheck,
  Ticket,
  Layers,
  FileSpreadsheet,
  IdCard,
  Printer,
  PenTool,
  Compass,
  ListChecks,
  Sparkles,
  Repeat,
  School,
  Home,
  CheckCircle2,
  HelpCircle,
  Route,
  Medal,
  ShieldCheck,
  FileText,
  Calculator,
  Building2,
  BadgeCheck,
  Cpu,
  Landmark,
  MapPin,
  Shield,
  Mail,
  BookMarked,
  CalendarDays,
  Inbox,
  HeartPulse,
  ScrollText,
};

const CATEGORY_TILE_STYLES: Record<ServiceCategory, string> = {
  'Student Portals':
    'bg-blue-100/90 text-[#1D4ED8] dark:bg-blue-500/20 dark:text-blue-300',
  Admissions:
    'bg-amber-100/90 text-amber-800 dark:bg-amber-400/20 dark:text-[#FACC15]',
  Offices:
    'bg-indigo-100/90 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  Learning:
    'bg-emerald-100/90 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300',
  Forms:
    'bg-sky-100/90 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300',
};

interface ServiceIconTileProps {
  name: string;
  category: ServiceCategory;
  size?: 'sm' | 'md' | 'lg';
}

export const ServiceIconTile: React.FC<ServiceIconTileProps> = ({
  name,
  category,
  size = 'md',
}) => {
  const Icon = ICON_MAP[name] ?? GraduationCap;
  const tileSize =
    size === 'sm'
      ? 'h-10 w-10 rounded-xl'
      : size === 'lg'
      ? 'h-14 w-14 rounded-2xl'
      : 'h-12 w-12 rounded-2xl';
  const iconSize =
    size === 'sm' ? 'h-5 w-5' : size === 'lg' ? 'h-7 w-7' : 'h-5.5 w-5.5';

  return (
    <div
      className={`shrink-0 flex items-center justify-center ${tileSize} ${CATEGORY_TILE_STYLES[category]}`}
      aria-hidden="true"
    >
      <Icon className={iconSize} strokeWidth={2} />
    </div>
  );
};

export const HeronBadgeSvg: React.FC<{ className?: string }> = ({
  className = 'h-10 w-10',
}) => (
  <svg
    viewBox="0 0 64 64"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <rect width="64" height="64" rx="16" fill="url(#heron-grad)" />
    <path
      d="M32 9L50 15.5V31.5C50 43.2 42.1 51.8 32 56C21.9 51.8 14 43.2 14 31.5V15.5L32 9Z"
      fill="#0B1F4B"
      fillOpacity="0.58"
      stroke="#FACC15"
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path
      d="M21 37C23.5 29 29 23 36.8 19.5C34.5 23 33.2 25.8 33.8 28.5C36.8 25.3 41 23.5 44.8 23.2C41.5 26.8 39.5 30.5 39.2 34.3C36.2 33 33 33.5 30.2 35.5C34 35.8 37.5 37 40.2 39.2C34.8 40.8 27.5 40.8 21 37Z"
      fill="#FACC15"
    />
    <path
      d="M28.8 20.8C29.8 17.5 32.5 15.8 35.8 16C37.2 16.1 39 16.8 40.8 16.5C38.8 18 36.8 18.8 34.8 19C33 19.2 32 20.5 31.2 22.5C30 22 29.2 21.5 28.8 20.8Z"
      fill="#FFFFFF"
    />
    <defs>
      <linearGradient id="heron-grad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
        <stop stopColor="#0B1F4B" />
        <stop offset="0.6" stopColor="#1D4ED8" />
        <stop offset="1" stopColor="#1E3A8A" />
      </linearGradient>
    </defs>
  </svg>
);
