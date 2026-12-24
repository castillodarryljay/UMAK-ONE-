import React from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { HeronAvatar } from './HeronMascot';

interface FloatingHeronButtonProps {
  visible: boolean;
  onClick: () => void;
  label?: string;
}

export const FloatingHeronButton: React.FC<FloatingHeronButtonProps> = React.memo(
  ({ visible, onClick, label = 'Ask Heron' }) => {
    const prefersReducedMotion = useReducedMotion();

    return (
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ opacity: 0, scale: 0.85, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.88, y: 12, transition: { duration: 0.14, ease: 'easeOut' } }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="fixed right-3.5 bottom-[calc(5.15rem+env(safe-area-inset-bottom,0px))] lg:right-6 lg:bottom-6 z-40"
          >
            {/* Stationary hitbox keeps clicks/taps rock-steady while inner visual pill floats */}
            <motion.button
              type="button"
              onClick={onClick}
              data-testid="floating-ask-heron-btn"
              aria-label="Open Ask Heron AI assistant"
              whileTap={{ scale: 0.94 }}
              transition={{ type: 'spring', stiffness: 460, damping: 26 }}
              className="group relative block rounded-full focus:outline-none focus-visible:outline-none cursor-pointer"
            >
              <motion.span
                animate={prefersReducedMotion ? undefined : { y: [0, -3, 0] }}
                transition={
                  prefersReducedMotion
                    ? undefined
                    : {
                        duration: 3.2,
                        repeat: Infinity,
                        ease: 'easeInOut',
                      }
                }
                whileHover={prefersReducedMotion ? undefined : { scale: 1.04, y: -2 }}
                className="relative flex h-12 items-center gap-2 rounded-full border border-[#FACC15]/55 bg-gradient-to-br from-[#0B1F4B] via-[#17388A] to-[#1D4ED8] pl-[7px] pr-[15px] text-white shadow-[0_10px_24px_-4px_rgba(11,31,75,0.6),0_0_14px_-3px_rgba(250,204,21,0.28)] group-hover:brightness-110 group-focus-visible:ring-2 group-focus-visible:ring-[#FACC15] group-focus-visible:ring-offset-2 group-focus-visible:ring-offset-slate-50 dark:group-focus-visible:ring-offset-[#060E21] transition-[filter] duration-150 transform-gpu"
              >
                {/* Symmetrical 32x32 avatar container (7px+1px border = 8px top, bottom, left inside 48px pill) */}
                <span className="relative z-10 inline-flex h-8 w-8 shrink-0 items-center justify-center leading-none">
                  {/* True 1:1 circular pulse ring contained neatly within pill bounds */}
                  {!prefersReducedMotion && (
                    <motion.span
                      aria-hidden="true"
                      animate={{
                        scale: [1, 1.26],
                        opacity: [0.6, 0],
                      }}
                      transition={{
                        duration: 2.2,
                        repeat: Infinity,
                        ease: 'easeOut',
                      }}
                      className="pointer-events-none absolute inset-0 rounded-full border border-[#FACC15]/75 transform-gpu"
                    />
                  )}
                  <span className="inline-flex items-center justify-center transition-transform duration-200 group-hover:-rotate-6">
                    <HeronAvatar pose="wave-hello" size="sm" />
                  </span>
                </span>

                <span className="relative z-10 inline-flex items-center text-[13px] font-bold leading-none tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </motion.span>
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }
);

FloatingHeronButton.displayName = 'FloatingHeronButton';
