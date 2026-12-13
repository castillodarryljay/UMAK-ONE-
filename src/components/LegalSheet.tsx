import React, { useEffect, useState } from 'react';
import {
  FileText,
  LockKey,
  SealCheck,
  ShieldCheck,
  Sparkle,
} from '@phosphor-icons/react';
import {
  APP_CREATOR,
  PRIVACY_SECTIONS,
  TERMS_SECTIONS,
  type LegalDocTab,
} from '../data/legal';
import { BottomSheet } from './BottomSheet';

interface LegalSheetProps {
  open: boolean;
  initialTab?: LegalDocTab;
  onClose: () => void;
}

export const LegalSheet: React.FC<LegalSheetProps> = ({
  open,
  initialTab = 'terms',
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<LegalDocTab>(initialTab);

  useEffect(() => {
    if (open) {
      setActiveTab(initialTab);
    }
  }, [initialTab, open]);

  const sections = activeTab === 'terms' ? TERMS_SECTIONS : PRIVACY_SECTIONS;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={activeTab === 'terms' ? 'Terms & Conditions' : 'Privacy Policy'}
      subtitle={`UMak One · Effective ${APP_CREATOR.effectiveDate} · Created by ${APP_CREATOR.name}`}
      footer={
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Sparkle className="h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="fill" aria-hidden="true" />
            <span>
              Created by <strong className="text-slate-800 dark:text-white">{APP_CREATOR.name}</strong>
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] rounded-2xl bg-[#1D4ED8] px-5 text-xs font-bold text-white shadow-md shadow-blue-600/20 hover:bg-[#1E40AF] active:scale-[0.97] transition cursor-pointer"
          >
            I Understand
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Segmented Legal Document Switcher */}
        <div
          role="tablist"
          aria-label="Legal documents"
          className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 dark:bg-white/8 p-1 border border-slate-200/70 dark:border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'terms'}
            onClick={() => setActiveTab('terms')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition cursor-pointer ${
              activeTab === 'terms'
                ? 'bg-white dark:bg-[#1D4ED8] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <FileText className="h-4 w-4 shrink-0" weight={activeTab === 'terms' ? 'fill' : 'duotone'} aria-hidden="true" />
            <span>Terms &amp; Conditions</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'privacy'}
            onClick={() => setActiveTab('privacy')}
            className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl px-3 text-xs font-bold transition cursor-pointer ${
              activeTab === 'privacy'
                ? 'bg-white dark:bg-[#1D4ED8] text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <LockKey className="h-4 w-4 shrink-0" weight={activeTab === 'privacy' ? 'fill' : 'duotone'} aria-hidden="true" />
            <span>Privacy Policy</span>
          </button>
        </div>

        {/* Summary Compliance Banner */}
        <div className="rounded-2xl bg-gradient-to-br from-[#0B1F4B] via-[#153582] to-[#1D4ED8] p-4 text-white border border-white/10 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FACC15] text-[#0B1F4B]">
              {activeTab === 'terms' ? (
                <ShieldCheck className="h-5 w-5" weight="fill" aria-hidden="true" />
              ) : (
                <SealCheck className="h-5 w-5" weight="fill" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#FEF08A]">
                {activeTab === 'terms'
                  ? 'UMak One User Agreement'
                  : 'Data Privacy Act (RA 10173) Aligned'}
              </p>
              <p className="mt-1 text-xs text-blue-100/95 leading-relaxed">
                {activeTab === 'terms'
                  ? 'Independent student companion crafted by SHIRO for University of Makati Herons. We never store your university portal passwords.'
                  : 'Your privacy comes first. Offline mode keeps data on your device, and Google Sign-In syncs securely to your private Firebase account.'}
              </p>
            </div>
          </div>
        </div>

        {/* Legal Sections */}
        <div className="space-y-3">
          {sections.map((section) => (
            <section
              key={section.id}
              className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-4 space-y-2"
            >
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {section.heading}
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {section.body}
              </p>
              {section.bullets && section.bullets.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {section.bullets.map((item, idx) => (
                    <li
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed"
                    >
                      <span
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1D4ED8] dark:bg-[#FACC15]"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>

        {/* Creator Attribution Footer Inside Document */}
        <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-500/12 border border-blue-200/80 dark:border-blue-400/20 p-3.5 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              UMak One · {APP_CREATOR.version}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300">
              {APP_CREATOR.tagline} · Created by <strong>{APP_CREATOR.name}</strong>
            </p>
          </div>
          <span className="shrink-0 rounded-xl bg-[#0B1F4B] dark:bg-[#FACC15] px-2.5 py-1 text-[11px] font-extrabold tracking-wider text-[#FACC15] dark:text-[#0B1F4B]">
            {APP_CREATOR.name}
          </span>
        </div>
      </div>
    </BottomSheet>
  );
};
