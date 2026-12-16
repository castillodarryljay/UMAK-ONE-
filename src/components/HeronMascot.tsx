import React, { useState } from 'react';
import {
  getHeronMascotAsset,
  HERON_MASCOT_LIST,
  type HeronPose,
  type HeronPoseCategory,
} from '../data/mascot';

interface HeronMascotProps {
  pose: HeronPose;
  className?: string;
  decorative?: boolean;
  eager?: boolean;
  alt?: string;
}

/**
 * Renders a transparent UMak Heron mascot PNG with crisp framing and subtle depth shadow
 * so it stands out cleanly on both light and dark surfaces without cropping wings or feet.
 */
export const HeronMascot: React.FC<HeronMascotProps> = React.memo(
  ({ pose, className = 'h-24 w-24', decorative = false, eager = false, alt }) => {
    const asset = getHeronMascotAsset(pose);
    return (
      <img
        src={asset.src}
        alt={decorative ? '' : alt ?? asset.alt}
        aria-hidden={decorative ? true : undefined}
        draggable={false}
        loading={eager ? 'eager' : 'lazy'}
        decoding="async"
        data-mascot-pose={asset.id}
        className={`object-contain select-none pointer-events-none drop-shadow-[0_6px_14px_rgba(11,31,75,0.22)] ${className}`}
      />
    );
  }
);

HeronMascot.displayName = 'HeronMascot';

interface HeronAvatarProps {
  pose?: HeronPose;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  decorative?: boolean;
}

/**
 * Compact circular mascot badge framed around the Heron's head & upper feathers
 * (ideal for Ask Heron buttons, chat headers, and status pills).
 */
export const HeronAvatar: React.FC<HeronAvatarProps> = React.memo(
  ({ pose = 'wave-hello', size = 'sm', className = '', decorative = true }) => {
    const asset = getHeronMascotAsset(pose);
    const sizeClass =
      size === 'xs'
        ? 'h-7 w-7'
        : size === 'md'
        ? 'h-11 w-11'
        : size === 'lg'
        ? 'h-14 w-14'
        : 'h-8 w-8';

    return (
      <span
        aria-hidden={decorative ? true : undefined}
        className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#EAB308] ring-2 ring-white/40 shadow-inner ${sizeClass} ${className}`}
      >
        <img
          src={asset.src}
          alt={decorative ? '' : asset.alt}
          draggable={false}
          decoding="async"
          data-mascot-pose={asset.id}
          className="h-[132%] w-[132%] max-w-none object-contain object-top translate-y-[10%] select-none pointer-events-none"
        />
      </span>
    );
  }
);

HeronAvatar.displayName = 'HeronAvatar';

const GALLERY_FILTERS: Array<'All' | HeronPoseCategory> = [
  'All',
  'Campus',
  'Actions',
  'Study & Tech',
  'Moods',
];

/**
 * Interactive 24-pose UMak Heron Mascot Pack viewer displayed inside About UMak One
 * so students can explore every pose in the uploaded mascot set.
 */
export const HeronMascotGallery: React.FC = () => {
  const [filter, setFilter] = useState<'All' | HeronPoseCategory>('All');
  const [selectedPose, setSelectedPose] = useState<HeronPose>('wave-hello');

  const visibleAssets =
    filter === 'All'
      ? HERON_MASCOT_LIST
      : HERON_MASCOT_LIST.filter((item) => item.category === filter);

  const activeAsset = getHeronMascotAsset(selectedPose);

  return (
    <div
      data-testid="heron-mascot-gallery"
      className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3.5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-slate-900 dark:text-white">
            UMak Heron Mascot Pack
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {HERON_MASCOT_LIST.length} expressive Heron poses across UMak One
          </p>
        </div>
        <span className="rounded-full bg-blue-100 dark:bg-blue-500/20 px-2.5 py-0.5 text-[10.5px] font-bold text-[#1D4ED8] dark:text-[#FACC15]">
          {activeAsset.label}
        </span>
      </div>

      {/* Selected Pose Spotlight */}
      <div className="flex items-center gap-3.5 rounded-2xl bg-gradient-to-br from-[#0B1F4B] via-[#17388A] to-[#1D4ED8] p-3.5 text-white border border-white/10">
        <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-white/12 p-1.5">
          <HeronMascot pose={activeAsset.id} className="h-full w-full" eager />
        </div>
        <div className="min-w-0">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#FEF08A]">
            {activeAsset.category}
          </p>
          <p className="text-sm font-extrabold leading-snug">{activeAsset.label}</p>
          <p className="mt-1 text-xs text-blue-100/90 leading-relaxed">
            {activeAsset.alt}
          </p>
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {GALLERY_FILTERS.map((cat) => {
          const isActive = filter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`min-h-[32px] shrink-0 rounded-xl px-2.5 text-[11px] font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-[#1D4ED8] text-white'
                  : 'bg-white dark:bg-white/8 text-slate-600 dark:text-slate-300 border border-slate-200/80 dark:border-white/10'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Responsive Thumbnail Grid */}
      <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
        {visibleAssets.map((item) => {
          const isSelected = item.id === selectedPose;
          return (
            <button
              key={item.id}
              type="button"
              data-pose-id={item.id}
              onClick={() => setSelectedPose(item.id)}
              aria-label={`Preview Heron mascot pose: ${item.label}`}
              aria-pressed={isSelected}
              className={`flex flex-col items-center gap-1 rounded-xl p-1.5 transition cursor-pointer ${
                isSelected
                  ? 'bg-blue-100/90 dark:bg-blue-500/25 ring-2 ring-[#1D4ED8] dark:ring-[#FACC15]'
                  : 'bg-white dark:bg-white/6 border border-slate-200/70 dark:border-white/10 hover:border-[#1D4ED8]/40'
              }`}
            >
              <HeronMascot pose={item.id} className="h-11 w-11" decorative />
              <span className="w-full truncate text-center text-[9.5px] font-semibold text-slate-700 dark:text-slate-200">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
