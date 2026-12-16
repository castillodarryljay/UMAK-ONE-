import React, { useState } from 'react';
import { DeviceMobile, DownloadSimple, Export, PlusSquare } from '@phosphor-icons/react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { BottomSheet } from './BottomSheet';
import { HeronMascot } from './HeronMascot';
import { HeronBadgeSvg } from './ServiceIcon';

interface InstallCardProps {
  variant?: 'banner' | 'row';
  onToast?: (msg: string, tone?: 'default' | 'success' | 'info') => void;
}

export const InstallCard: React.FC<InstallCardProps> = ({
  variant = 'banner',
  onToast,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    if (variant === 'row') {
      return (
        <div className="flex items-center justify-between gap-3 py-1">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300">
              <DeviceMobile className="h-5 w-5" weight="duotone" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                UMak One Installed
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Running in standalone native app mode
              </p>
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  // On Home banner, only display when beforeinstallprompt fired or on iOS Safari
  if (variant === 'banner' && !isInstallable && !isIOS) {
    return null;
  }

  const handleAction = async () => {
    if (isInstallable) {
      const result = await install();
      if (result === 'accepted') {
        onToast?.('UMak One installed to your home screen', 'success');
      }
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'banner' ? (
        <div className="rounded-3xl bg-gradient-to-r from-[#0B1F4B] to-[#1D4ED8] p-4 text-white shadow-lg border border-white/10">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <HeronBadgeSvg className="h-11 w-11 shrink-0 rounded-xl shadow" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">Install UMak One</p>
                <p className="text-xs text-blue-100/90 leading-snug">
                  Add to home screen for instant offline ID & portals
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleAction}
              className="shrink-0 inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl bg-[#FACC15] px-4 py-2 text-xs font-bold text-[#0B1F4B] shadow hover:bg-[#FEF08A] active:scale-[0.97] transition whitespace-nowrap cursor-pointer"
            >
              <DownloadSimple className="h-4 w-4" weight="bold" aria-hidden="true" />
              <span>Install</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleAction}
          className="flex w-full min-h-[56px] items-center justify-between gap-3 rounded-2xl bg-blue-50/80 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-400/20 px-4 py-3 text-left hover:bg-blue-100/70 dark:hover:bg-blue-500/20 active:scale-[0.98] transition cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1D4ED8] text-white">
              <DownloadSimple className="h-5 w-5" weight="duotone" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Install UMak One
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                {isInstallable
                  ? 'Install directly to your home screen'
                  : isIOS
                  ? 'Tap Share, then Add to Home Screen'
                  : 'View iOS & Android install instructions'}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-xl bg-[#1D4ED8] px-3 py-1.5 text-xs font-semibold text-white">
            {isInstallable ? 'Install' : 'Guide'}
          </span>
        </button>
      )}

      <BottomSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install UMak One"
        subtitle={
          isIOS
            ? 'Add UMak One to your iPhone or iPad Home Screen'
            : 'Install as a native-style app on iOS or Android'
        }
        footer={
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="w-full min-h-[48px] rounded-2xl bg-[#1D4ED8] text-sm font-semibold text-white hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer"
          >
            Got it
          </button>
        }
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3.5 rounded-2xl bg-[#0B1F4B] p-4 text-white">
            <div className="flex items-center gap-3.5 min-w-0">
              <HeronBadgeSvg className="h-12 w-12 shrink-0 rounded-2xl" />
              <div className="min-w-0">
                <p className="text-sm font-bold">UMak One PWA</p>
                <p className="text-xs text-blue-100/85">
                  Full-screen standalone experience with offline Digital ID & shortcuts.
                </p>
              </div>
            </div>
            <HeronMascot
              pose="using-phone"
              decorative
              className="h-16 w-14 shrink-0"
            />
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
              On iPhone / iPad (Safari)
            </h3>
            <div className="space-y-2.5">
              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 dark:bg-white/5 p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 dark:bg-blue-500/20 text-[#1D4ED8] dark:text-blue-300">
                  <Export className="h-4.5 w-4.5" weight="duotone" aria-hidden="true" />
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-snug">
                  1. Tap the <strong>Share</strong> icon in Safari&apos;s bottom toolbar.
                </p>
              </div>
              <div className="flex items-start gap-3 rounded-2xl bg-slate-50 dark:bg-white/5 p-3.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100 dark:bg-amber-400/20 text-amber-800 dark:text-[#FACC15]">
                  <PlusSquare className="h-4.5 w-4.5" weight="duotone" aria-hidden="true" />
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-200 leading-snug">
                  2. Scroll down and tap <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
                </p>
              </div>
            </div>
          </div>

          {!isIOS && (
            <div className="space-y-2 pt-1">
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase">
                On Android (Chrome) or Desktop
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Open your browser menu (⋮) and choose <strong>Install app</strong> or{' '}
                <strong>Add to Home screen</strong>.
              </p>
            </div>
          )}

        </div>
      </BottomSheet>
    </>
  );
};
