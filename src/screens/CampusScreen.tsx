import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useShallow } from 'zustand/react/shallow';
import {
  ArrowSquareOut,
  Buildings,
  Clock,
  EnvelopeSimple,
  GraduationCap,
  MagnifyingGlass,
  MapPin,
  MapTrifold,
  NavigationArrow,
  PhoneCall,
} from '@phosphor-icons/react';
import { BottomSheet } from '../components/BottomSheet';
import { CollapsingHeader } from '../components/CollapsingHeader';
import { CollegeLogoBadge } from '../components/CollegeLogoBadge';
import { HeronMascot } from '../components/HeronMascot';
import {
  CAMPUS_INFO,
  CAMPUS_OFFICES,
  CAMPUS_UNITS,
  type CampusUnit,
  type CampusUnitType,
} from '../data/campus';
import { COPY } from '../data/i18n';
import { appendGoogleAuthUser, getSignedInGoogleEmail } from '../lib/googleAccountUrls';
import { useUmakStore } from '../lib/store';

interface CampusScreenProps {
  onOpenSearch: () => void;
  onOpenHeron?: () => void;
  onOpenProfile?: () => void;
  externalSelectedUnit?: CampusUnit | null;
  onClearExternalUnit?: () => void;
  externalSelectedOfficeId?: string | null;
  onClearExternalOffice?: () => void;
}

const UNIT_FILTERS: Array<'All' | CampusUnitType> = [
  'All',
  'College',
  'School',
  'Institute',
  'Senior High',
];

export const CampusScreen: React.FC<CampusScreenProps> = ({
  onOpenSearch,
  onOpenHeron,
  onOpenProfile,
  externalSelectedUnit,
  onClearExternalUnit,
  externalSelectedOfficeId,
  onClearExternalOffice,
}) => {
  const { language, authMode, email } = useUmakStore(
    useShallow((s) => ({
      language: s.language,
      authMode: s.authMode,
      email: s.email,
    }))
  );
  const signedInGoogleEmail = getSignedInGoogleEmail(authMode, email);
  const [unitFilter, setUnitFilter] = useState<'All' | CampusUnitType>('All');
  const [localUnit, setLocalUnit] = useState<CampusUnit | null>(null);
  const [highlightedOfficeId, setHighlightedOfficeId] = useState<string | null>(null);

  const onClearExternalOfficeRef = React.useRef(onClearExternalOffice);
  onClearExternalOfficeRef.current = onClearExternalOffice;

  useEffect(() => {
    if (!externalSelectedOfficeId) return;
    const targetId = externalSelectedOfficeId;
    setHighlightedOfficeId(targetId);
    const scrollTimer = window.setTimeout(() => {
      const targetEl = document.getElementById(`office-${targetId}`);
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      onClearExternalOfficeRef.current?.();
    }, 80);
    return () => {
      window.clearTimeout(scrollTimer);
    };
  }, [externalSelectedOfficeId]);

  useEffect(() => {
    if (!highlightedOfficeId) return;
    const highlightTimer = window.setTimeout(() => {
      setHighlightedOfficeId(null);
    }, 2400);
    return () => {
      window.clearTimeout(highlightTimer);
    };
  }, [highlightedOfficeId]);

  const activeUnit = externalSelectedUnit ?? localUnit;
  const closeUnit = () => {
    setLocalUnit(null);
    onClearExternalUnit?.();
  };

  const t = COPY[language].campus;

  const filteredUnits = useMemo(() => {
    if (unitFilter === 'All') return CAMPUS_UNITS;
    return CAMPUS_UNITS.filter((u) => u.type === unitFilter);
  }, [unitFilter]);

  return (
    <div className="pb-32 lg:pb-12">
      <CollapsingHeader
        title={t.title}
        subtitle={t.subtitle}
        onOpenHeron={onOpenHeron}
        onOpenProfile={onOpenProfile}
        rightAction={
          <button
            type="button"
            onClick={onOpenSearch}
            aria-label="Global search"
            className="lg:hidden flex h-11 w-11 items-center justify-center rounded-2xl bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 shadow-xs active:scale-[0.97] transition cursor-pointer"
          >
            <MagnifyingGlass className="h-4.5 w-4.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="bold" aria-hidden="true" />
          </button>
        }
      />

      <main className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Address & Directions Hero Card */}
        <section
          aria-labelledby="campus-address-heading"
          className="rounded-3xl p-5 sm:p-6 text-white shadow-lg border border-white/10"
          style={{
            background:
              'radial-gradient(circle at 86% 18%, rgba(250, 204, 21, 0.24), transparent 44%), linear-gradient(135deg, #0B1F4B 0%, #17388A 55%, #1D4ED8 100%)',
          }}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <HeronMascot
                pose="lost-reading-map"
                eager
                className="h-24 w-20 sm:h-28 sm:w-24 shrink-0 drop-shadow-[0_12px_20px_rgba(6,14,33,0.42)]"
              />
              <div className="space-y-1.5 min-w-0">
                <p className="text-xs font-semibold tracking-wider text-[#FEF08A] uppercase">
                  {t.addressHeading} · {CAMPUS_INFO.motto}
                </p>
                <h2 id="campus-address-heading" className="text-xl font-extrabold tracking-tight">
                  {CAMPUS_INFO.name}
                </h2>
                <p className="flex items-start gap-2 text-sm text-blue-100">
                  <MapPin className="h-4.5 w-4.5 shrink-0 mt-0.5 text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>{CAMPUS_INFO.address}</span>
                </p>
                <p className="flex items-center gap-2 text-xs text-blue-100/85">
                  <Clock className="h-4 w-4 shrink-0 text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>Office Hours: {CAMPUS_INFO.hours}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <a
                href={CAMPUS_INFO.mapsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#FACC15] px-5 py-2.5 text-sm font-bold text-[#0B1F4B] shadow hover:bg-[#FEF08A] active:scale-[0.97] transition whitespace-nowrap"
              >
                <NavigationArrow className="h-4.5 w-4.5" weight="fill" aria-hidden="true" />
                <span>{t.getDirections}</span>
              </a>
              <a
                href={CAMPUS_INFO.campusMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-white/14 px-4 py-2.5 text-sm font-semibold text-white border border-white/15 hover:bg-white/20 active:scale-[0.97] transition whitespace-nowrap"
              >
                <MapTrifold className="h-4.5 w-4.5 text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span>Campus Map</span>
                <ArrowSquareOut className="h-4 w-4" weight="bold" aria-hidden="true" />
              </a>
              <a
                href={CAMPUS_INFO.directoryUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-2xl bg-white/14 px-4 py-2.5 text-sm font-semibold text-white border border-white/15 hover:bg-white/20 active:scale-[0.97] transition whitespace-nowrap"
              >
                <span>Visit UMak</span>
                <ArrowSquareOut className="h-4 w-4" weight="bold" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>

        {/* Colleges & Institutes Grid */}
        <section aria-labelledby="colleges-heading" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2
              id="colleges-heading"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              {t.collegesHeading}
            </h2>
            <div
              role="tablist"
              aria-label="Filter colleges and institutes"
              className="flex items-center gap-1.5 overflow-x-auto no-scrollbar"
            >
              {UNIT_FILTERS.map((f) => {
                const active = unitFilter === f;
                return (
                  <button
                    key={f}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setUnitFilter(f)}
                    className={`relative min-h-[42px] shrink-0 rounded-xl px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'text-white'
                        : 'bg-white dark:bg-[#0B1733] border border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:border-[#1D4ED8]/40'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="campus-unit-pill"
                        transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                        aria-hidden="true"
                        className="absolute inset-0 rounded-xl bg-[#1D4ED8] shadow-xs"
                      />
                    )}
                    <span className="relative z-10">{f}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {filteredUnits.map((unit) => (
              <button
                key={unit.id}
                type="button"
                onClick={() => setLocalUnit(unit)}
                className="content-auto flex flex-col justify-between rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4 text-left shadow-xs hover:-translate-y-0.5 hover:border-[#1D4ED8]/45 dark:hover:border-[#FACC15]/40 active:scale-[0.98] transition duration-150 cursor-pointer"
              >
                <div className="flex items-start gap-3.5">
                  <CollegeLogoBadge
                    acronym={unit.acronym}
                    name={unit.name}
                    logoUrl={unit.logoUrl}
                    size="md"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      <span className="font-bold text-[#1D4ED8] dark:text-[#FACC15]">
                        {unit.acronym}
                      </span>{' '}
                      · {unit.type} · {unit.building}
                    </p>
                    <h3 className="mt-0.5 text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {unit.name}
                    </h3>
                  </div>
                </div>
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
                  {unit.summary}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Offices Directory */}
        <section aria-labelledby="offices-heading" className="space-y-4">
          <h2
            id="offices-heading"
            className="text-lg font-bold text-slate-900 dark:text-white"
          >
            {t.officesHeading}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {CAMPUS_OFFICES.map((office) => (
              <div
                key={office.id}
                id={`office-${office.id}`}
                className={`content-auto rounded-3xl bg-white dark:bg-[#0B1733] p-4.5 shadow-xs space-y-3 min-w-0 transition ${
                  highlightedOfficeId === office.id
                    ? 'border-2 border-[#1D4ED8] dark:border-[#FACC15] ring-4 ring-[#1D4ED8]/15 dark:ring-[#FACC15]/20 shadow-md'
                    : 'border border-slate-200/80 dark:border-white/10'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-100 to-violet-50 dark:from-indigo-500/25 dark:to-violet-600/15 ring-1 ring-inset ring-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                    <Buildings className="h-5 w-5" weight="duotone" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      {office.name}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {office.role}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      {office.hours}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {office.phone && (
                    <a
                      href={`tel:${office.phone}`}
                      aria-label={`Call ${office.name} at ${office.phone}`}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-500/15 px-3.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition"
                    >
                      <PhoneCall className="h-4 w-4 shrink-0" weight="duotone" aria-hidden="true" />
                      <span className="tabular-nums">{office.phone}</span>
                    </a>
                  )}
                  {office.emails?.map((email) => (
                    <a
                      key={email}
                      href={`mailto:${email}`}
                      aria-label={`Email ${office.name} at ${email}`}
                      className="inline-flex min-h-[42px] max-w-full items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 px-3.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-500/25 transition"
                    >
                      <EnvelopeSimple className="h-4 w-4 shrink-0" weight="duotone" aria-hidden="true" />
                      <span className="truncate">{email}</span>
                    </a>
                  ))}
                  <a
                    href={appendGoogleAuthUser(office.url, signedInGoogleEmail)}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${office.name} official webpage`}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/10 px-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-white/15 transition"
                  >
                    <span>{t.visitSite}</span>
                    <ArrowSquareOut className="h-3.5 w-3.5 shrink-0" weight="bold" aria-hidden="true" />
                  </a>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* College / Institute Detail Bottom Sheet */}
      <BottomSheet
        open={!!activeUnit}
        onClose={closeUnit}
        title={activeUnit?.name}
        subtitle={activeUnit ? `${activeUnit.acronym} · ${activeUnit.type}` : undefined}
        footer={
          activeUnit && (
            <div className="flex flex-wrap gap-2.5">
              <a
                href={appendGoogleAuthUser(activeUnit.url, signedInGoogleEmail)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#1D4ED8] px-4 text-sm font-semibold text-white hover:bg-[#1E40AF] active:scale-[0.97] transition"
              >
                <span>{t.visitSite}</span>
                <ArrowSquareOut className="h-4 w-4" weight="bold" aria-hidden="true" />
              </a>
              {activeUnit.email && (
                <a
                  href={`mailto:${activeUnit.email}`}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-slate-100 dark:bg-white/10 px-4 text-sm font-semibold text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/15 transition"
                >
                  <EnvelopeSimple className="h-4 w-4 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span>{t.email}</span>
                </a>
              )}
            </div>
          )
        }
      >
        {activeUnit && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-3.5">
              <CollegeLogoBadge
                acronym={activeUnit.acronym}
                name={activeUnit.name}
                logoUrl={activeUnit.logoUrl}
                size="lg"
              />
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8] dark:text-[#FACC15]">
                  {activeUnit.acronym} · {activeUnit.type}
                </p>
                <p className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                  {activeUnit.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeUnit.building}
                </p>
              </div>
            </div>

            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {activeUnit.summary}
            </p>

            <div className="rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200/80 dark:border-white/10 p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                <MapPin className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                <span>Location: {activeUnit.building}</span>
              </div>
              {activeUnit.email && (
                <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                  <EnvelopeSimple className="h-4 w-4 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
                  <span className="break-all">{activeUnit.email}</span>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-wide text-slate-500 dark:text-slate-400 uppercase mb-2">
                Featured Programs & Tracks
              </h3>
              <ul className="space-y-2">
                {activeUnit.programs.map((program) => (
                  <li
                    key={program}
                    className="flex items-center gap-2.5 rounded-2xl bg-blue-50/60 dark:bg-blue-500/10 px-3.5 py-2.5 text-sm font-medium text-slate-800 dark:text-slate-100"
                  >
                    <GraduationCap
                      className="h-4.5 w-4.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]"
                      weight="duotone"
                      aria-hidden="true"
                    />
                    <span>{program}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
      </BottomSheet>
    </div>
  );
};

export default CampusScreen;
