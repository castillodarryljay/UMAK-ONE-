import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight } from '@phosphor-icons/react';
import { HeronMascot } from '../components/HeronMascot';
import { HeronBadgeSvg } from '../components/ServiceIcon';
import type { HeronPose } from '../data/mascot';

interface OnboardingScreenProps {
  onComplete: () => void;
}

const SLIDES: Array<{
  id: string;
  pose: HeronPose;
  title: string;
  body: string;
  accent: string;
}> = [
  {
    id: 'everything',
    pose: 'holding-id-card',
    title: 'Everything UMak',
    body: 'Access OLEA, Scan to Pay, OLROG, TBL Hub, downloadable forms, and your wallet Digital ID in one fast student & faculty companion.',
    accent: 'from-[#0B1F4B] via-[#163787] to-[#1D4ED8]',
  },
  {
    id: 'search',
    pose: 'searching-magnifying-glass',
    title: 'Search anything',
    body: 'Jump straight to any portal, college, Registrar office, or campus form in seconds — even when your connection drops.',
    accent: 'from-[#0B1F4B] via-[#1E3A8A] to-[#2563EB]',
  },
  {
    id: 'heron',
    pose: 'presenting-pointing',
    title: 'Ask Heron',
    body: 'Have a question about enrollment credentials, Scan to Pay hours, or forms? Chat with Heron for grounded answers with direct links.',
    accent: 'from-[#0B1F4B] via-[#1D4ED8] to-[#1E40AF]',
  },
];

export const OnboardingScreen: React.FC<OnboardingScreenProps> = ({ onComplete }) => {
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const isLast = index === SLIDES.length - 1;

  return (
    <div
      className="min-h-[100dvh] flex flex-col justify-between text-white pt-safe pb-safe"
      style={{
        background:
          'radial-gradient(circle at 82% 16%, rgba(250, 204, 21, 0.22), transparent 42%), linear-gradient(165deg, #0B1F4B 0%, #15347E 55%, #1D4ED8 100%)',
      }}
    >
      {/* Top Bar */}
      <header className="mx-auto flex w-full max-w-xl items-center justify-between px-5 pt-4">
        <div className="flex items-center gap-2.5">
          <HeronBadgeSvg className="h-9 w-9 rounded-xl shadow" />
          <span className="text-base font-bold tracking-tight">UMak One</span>
        </div>
        <button
          type="button"
          onClick={onComplete}
          className="min-h-[44px] px-3.5 rounded-xl text-sm font-semibold text-blue-100 hover:bg-white/10 active:scale-[0.97] transition cursor-pointer"
        >
          Skip
        </button>
      </header>

      {/* Slide Content */}
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-6 py-8 text-center">
        <AnimatePresence mode="wait">
          <motion.div
            key={slide.id}
            initial={{ opacity: 0, x: 28 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -28 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="flex flex-col items-center"
          >
            <div className="relative mb-7 flex h-48 w-48 sm:h-56 sm:w-56 items-center justify-center">
              <div
                aria-hidden="true"
                className="absolute inset-4 rounded-full bg-[#FACC15]/20 blur-2xl"
              />
              <div
                aria-hidden="true"
                className="absolute inset-3 rounded-[36px] bg-white/10 border border-white/18 backdrop-blur-sm shadow-[0_20px_48px_-14px_rgba(0,0,0,0.45)]"
              />
              <HeronMascot
                pose={slide.pose}
                eager
                className="relative z-10 h-44 w-44 sm:h-52 sm:w-52 drop-shadow-[0_14px_24px_rgba(6,14,33,0.45)]"
              />
            </div>

            <p className="text-xs font-semibold tracking-widest text-[#FEF08A] uppercase">
              Aim High, UMak · {index + 1} of {SLIDES.length}
            </p>
            <h1 className="mt-2.5 text-3xl sm:text-4xl font-extrabold tracking-tight text-balance">
              {slide.title}
            </h1>
            <p className="mt-4 max-w-md text-sm sm:text-base text-blue-100/90 leading-relaxed">
              {slide.body}
            </p>
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Bottom Controls */}
      <footer className="mx-auto w-full max-w-xl px-6 pb-8 space-y-6">
        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-2" role="tablist" aria-label="Onboarding slides">
          {SLIDES.map((s, i) => (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={i === index}
              aria-label={`Slide ${i + 1}: ${s.title}`}
              onClick={() => setIndex(i)}
              className={`h-2.5 rounded-full transition-all cursor-pointer ${
                i === index ? 'w-8 bg-[#FACC15]' : 'w-2.5 bg-white/30 hover:bg-white/50'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center gap-3">
          {index > 0 && (
            <button
              type="button"
              onClick={() => setIndex((prev) => Math.max(0, prev - 1))}
              className="min-h-[52px] rounded-2xl bg-white/12 px-5 text-sm font-semibold text-white border border-white/15 hover:bg-white/18 active:scale-[0.97] transition cursor-pointer"
            >
              Back
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (isLast) {
                onComplete();
              } else {
                setIndex((prev) => prev + 1);
              }
            }}
            className="flex-1 inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl bg-[#FACC15] px-6 text-sm font-bold text-[#0B1F4B] shadow-lg shadow-black/20 hover:bg-[#FEF08A] active:scale-[0.97] transition cursor-pointer"
          >
            <span>{isLast ? 'Get Started' : 'Continue'}</span>
            <ArrowRight className="h-4.5 w-4.5" weight="bold" aria-hidden="true" />
          </button>
        </div>

        <p className="text-center text-[11px] font-medium text-blue-100/75">
          Created by <strong className="font-bold text-[#FEF08A]">SHIRO</strong> · Unofficial UMak Student &amp; Faculty Companion
        </p>
      </footer>
    </div>
  );
};
