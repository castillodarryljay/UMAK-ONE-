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
              className="group relative block rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 dark:focus-visible:ring-offset-[#060E21] cursor-pointer"
            >
              <motion.span
                animate={prefersReducedMotion ? undefined : { y: [0, -4, 0] }}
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
                className="relative flex h-12 items-center gap-2 rounded-full bg-gradient-to-br from-[#0B1F4B] via-[#17388A] to-[#1D4ED8] pl-2 pr-4 text-white shadow-[0_12px_28px_-6px_rgba(11,31,75,0.55)] ring-1 ring-inset ring-[#FACC15]/55 group-hover:brightness-110 transition-[filter] duration-150 transform-gpu"
              >
                {/* Uniform un-scaled breathing glow (equal clearance on all 4 sides) */}
                {!prefersReducedMotion && (
                  <motion.span
                    aria-hidden="true"
                    animate={{ opacity: [0.22, 0.55, 0.22] }}
                    transition={{
                      duration: 2.8,
                      repeat: Infinity,
                      ease: 'easeInOut',
                    }}
                    className="pointer-events-none -inset-[3px] absolute -z-10 rounded-full bg-[#FACC15]/30 blur-[6px] transform-gpu"
                  />
                )}

                {/* Symmetrical 32x32 avatar container (8px top, 8px bottom, 8px left inside 48px pill) */}
                <span className="relative z-10 inline-flex h-8 w-8 shrink-0 items-center justify-center leading-none">
                  {/* True 1:1 circular pulse ring around the avatar circle (no oval distortion) */}
                  {!prefersReducedMotion && (
                    <motion.span
                      aria-hidden="true"
                      animate={{
                        scale: [1, 1.32],
                        opacity: [0.65, 0],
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
