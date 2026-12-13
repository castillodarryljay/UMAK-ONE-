import React, { useEffect, useRef, useState } from 'react';

interface CollapsingHeaderProps {
  title: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
}

export const CollapsingHeader: React.FC<CollapsingHeaderProps> = React.memo(
  ({ title, subtitle, rightAction }) => {
    const [scrolled, setScrolled] = useState(false);
    const lastScrolledRef = useRef(false);

    useEffect(() => {
      const onScroll = () => {
        const next = window.scrollY > 28;
        if (next !== lastScrolledRef.current) {
          lastScrolledRef.current = next;
          setScrolled(next);
        }
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      return () => window.removeEventListener('scroll', onScroll);
    }, []);

    return (
      <>
        {/* Compact Sticky Blurred Bar */}
        <header
          className={`sticky top-0 z-30 pt-safe transition-colors duration-150 transform-gpu ${
            scrolled
              ? 'bg-white/92 dark:bg-[#060E21]/92 backdrop-blur-md border-b border-slate-200/75 dark:border-white/10 shadow-xs'
              : 'bg-transparent border-b border-transparent'
          }`}
        >
          <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
            <div className="min-w-0 flex-1">
              <span
                className={`block text-base font-bold tracking-tight text-slate-900 dark:text-white truncate transition-opacity duration-150 ${
                  scrolled ? 'opacity-100' : 'opacity-0'
                }`}
                aria-hidden={!scrolled}
              >
                {title}
              </span>
            </div>
            {rightAction && <div className="flex items-center gap-2 shrink-0">{rightAction}</div>}
          </div>
        </header>

        {/* Large Collapsing Title Block */}
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-1 pb-4">
          <h1
            className={`text-2xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white transition-opacity duration-150 ${
              scrolled ? 'opacity-40' : 'opacity-100'
            }`}
          >
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {subtitle}
            </p>
          )}
        </div>
      </>
    );
  }
);

CollapsingHeader.displayName = 'CollapsingHeader';
