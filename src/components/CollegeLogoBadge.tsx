import React, { useEffect, useState } from 'react';

interface CollegeLogoBadgeProps {
  acronym: string;
  name: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CollegeLogoBadgeProps['size']>, string> = {
  sm: 'h-9 w-9 rounded-xl',
  md: 'h-14 w-14 rounded-2xl',
  lg: 'h-16 w-16 rounded-2xl',
};

const PADDING_CLASSES: Record<NonNullable<CollegeLogoBadgeProps['size']>, string> = {
  sm: 'p-1',
  md: 'p-1.5',
  lg: 'p-1.5',
};

export const CollegeLogoBadge: React.FC<CollegeLogoBadgeProps> = ({
  acronym,
  name,
  logoUrl,
  size = 'md',
  className = '',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [logoUrl]);

  const showLogo = Boolean(logoUrl) && !hasError;

  if (showLogo) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden bg-white dark:bg-slate-100 ring-1 ring-slate-200/80 dark:ring-white/20 shadow-xs ${SIZE_CLASSES[size]} ${PADDING_CLASSES[size]} ${className}`}
      >
        <img
          src={logoUrl}
          alt={`${name} official logo`}
          className="h-full w-full rounded-lg object-contain select-none"
          loading="lazy"
          decoding="async"
          onError={() => setHasError(true)}
        />
      </div>
    );
  }

  const textSize =
    size === 'sm'
      ? acronym.length >= 5
        ? 'text-[9px]'
        : 'text-[10.5px]'
      : size === 'lg'
      ? acronym.length >= 5
        ? 'text-xs'
        : 'text-sm'
      : acronym.length >= 5
      ? 'text-[10.5px]'
      : 'text-xs';

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden bg-blue-100/90 dark:bg-blue-500/20 px-1 text-center font-extrabold text-[#1D4ED8] dark:text-[#FACC15] ${SIZE_CLASSES[size]} ${className}`}
    >
      <span className={`leading-none tracking-tight ${textSize}`}>{acronym}</span>
    </div>
  );
};

export default CollegeLogoBadge;
