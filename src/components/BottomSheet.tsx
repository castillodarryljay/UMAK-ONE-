import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, type PanInfo } from 'motion/react';
import { X } from '@phosphor-icons/react';

// Reference-counted body scroll lock prevents overlapping sheets from leaving body stuck hidden
let activeScrollLocks = 0;

function lockBodyScroll() {
  activeScrollLocks += 1;
  document.body.style.overflow = 'hidden';
}

function unlockBodyScroll() {
  activeScrollLocks = Math.max(0, activeScrollLocks - 1);
  if (activeScrollLocks === 0) {
    document.body.style.overflow = '';
  }
}

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'md:max-w-xl',
}) => {
  const dragControls = useDragControls();

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    lockBodyScroll();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      unlockBodyScroll();
    };
  }, [open, onClose]);

  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.y > 100 || info.velocity.y > 500) {
      onClose();
    }
  };

  const sheetContent = (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-end md:items-center justify-center md:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={title || 'Details sheet'}
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#060E21]/60 backdrop-blur-[2px]"
          />

          {/* Sheet panel — portaled to document.body so it always anchors to the live viewport */}
          <motion.div
            initial={{ y: '100%', opacity: 0.96 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: '100%', opacity: 0.96 }}
            transition={{ type: 'spring', damping: 34, stiffness: 420 }}
            drag="y"
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.45 }}
            onDragEnd={handleDragEnd}
            className={`relative z-10 flex w-full ${maxWidthClass} max-h-[86dvh] flex-col rounded-t-3xl md:rounded-3xl bg-white/98 dark:bg-[#0B1733]/98 backdrop-blur-md border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden transform-gpu`}
          >
            {/* Drag Handle (only handle initiates swipe-down dismiss so body always scrolls smoothly) */}
            <div
              onPointerDown={(e) => dragControls.start(e)}
              className="flex justify-center pt-3 pb-1.5 cursor-grab active:cursor-grabbing touch-none shrink-0"
              aria-hidden="true"
            >
              <div className="h-1.5 w-11 rounded-full bg-slate-300 dark:bg-slate-600" />
            </div>

            {/* Header */}
            {(title || subtitle) && (
              <div className="flex items-start justify-between gap-4 px-5 pt-1.5 pb-3 border-b border-slate-100 dark:border-white/10 shrink-0">
                <div className="min-w-0">
                  {title && (
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white leading-snug">
                      {title}
                    </h2>
                  )}
                  {subtitle && (
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {subtitle}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close sheet"
                  className="shrink-0 flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-white/15 active:scale-[0.95] transition-transform cursor-pointer"
                >
                  <X size={20} weight="bold" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Scrollable Body */}
            <div
              className={`flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 pt-4 ${
                footer ? 'pb-4' : 'pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))]'
              }`}
            >
              {children}
            </div>

            {/* Pinned Footer */}
            {footer && (
              <div className="shrink-0 border-t border-slate-100 dark:border-white/10 bg-white/95 dark:bg-[#0B1733]/98 px-5 py-3.5 pb-[calc(0.95rem+env(safe-area-inset-bottom,0px))]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') {
    return null;
  }

  return createPortal(sheetContent, document.body);
};
