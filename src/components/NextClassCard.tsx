import React from 'react';
import { CalendarPlus, CaretRight, Clock, WarningCircle } from '@phosphor-icons/react';
import {
  DAY_LABELS,
  formatMinutesTo12h,
  getCurrentAndNextClass,
  getWeatherAlertsForSchedule,
  type AcademicCourse,
} from '../lib/academics';
import type { UmakWeatherPayload } from '../lib/umakWeather';
import { HeronMascot } from './HeronMascot';

interface NextClassCardProps {
  courses: AcademicCourse[];
  weather?: UmakWeatherPayload | null;
  onOpenAcademics: () => void;
}

export const NextClassCard: React.FC<NextClassCardProps> = ({
  courses,
  weather,
  onOpenAcademics,
}) => {
  if (courses.length === 0) {
    return (
      <button
        type="button"
        onClick={onOpenAcademics}
        data-testid="home-next-class-card"
        className="flex w-full min-h-[66px] items-center justify-between gap-3 overflow-hidden rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-4 py-3 text-left shadow-xs hover:border-[#1D4ED8]/40 dark:hover:border-[#FACC15]/40 active:scale-[0.985] transition cursor-pointer"
      >
        <div className="flex flex-1 items-center gap-3 min-w-0">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 dark:bg-indigo-500/20 text-indigo-700 dark:text-[#FACC15]">
            <CalendarPlus className="h-5.5 w-5.5" weight="duotone" aria-hidden="true" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-bold text-slate-900 dark:text-white">
              Upload COR → Auto Schedule
            </p>
            <p className="text-[11.5px] text-slate-500 dark:text-slate-400 leading-snug">
              Build your timetable, GWA calculator, deadlines &amp; .ics export
            </p>
          </div>
        </div>
        <CaretRight className="h-4 w-4 shrink-0 text-slate-400" weight="bold" aria-hidden="true" />
      </button>
    );
  }

  const { current, next } = getCurrentAndNextClass(courses);
  const weatherAlerts = getWeatherAlertsForSchedule(courses, weather);
  const focus = current ?? next;

  const badgeLabel = current
    ? `Now · ${current.minutesDelta}m left`
    : next?.status === 'upcoming-today'
    ? next.minutesDelta < 60
      ? `In ${next.minutesDelta}m`
      : `In ${Math.floor(next.minutesDelta / 60)}h ${next.minutesDelta % 60}m`
    : next
    ? `Next: ${DAY_LABELS[next.dayKey].short}`
    : 'Scheduled';

  return (
    <button
      type="button"
      onClick={onOpenAcademics}
      data-testid="home-next-class-card"
      className="flex w-full min-h-[68px] items-center justify-between gap-3 overflow-hidden rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-4 py-3 text-left shadow-xs hover:border-[#1D4ED8]/40 dark:hover:border-[#FACC15]/40 active:scale-[0.985] transition cursor-pointer"
    >
      <div className="flex flex-1 items-center gap-3 min-w-0">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 dark:bg-blue-500/15">
          <HeronMascot
            pose={current ? 'reading-book-glasses' : 'walking-backpack-schedule'}
            decorative
            className="h-10 w-10"
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-bold ${
                current
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'
                  : 'bg-blue-100 text-[#1D4ED8] dark:bg-blue-500/25 dark:text-[#FACC15]'
              }`}
            >
              <Clock className="h-3 w-3" weight="bold" aria-hidden="true" />
              <span>{badgeLabel}</span>
            </span>
            {focus && (
              <span className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                {focus.course.code}
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[11.5px] text-slate-600 dark:text-slate-300 truncate">
            {focus
              ? `${formatMinutesTo12h(focus.slot.startMinutes)} · ${focus.slot.room || 'TBA'} · ${focus.course.title}`
              : `${courses.length} saved classes in Academics`}
          </p>
          {weatherAlerts.length > 0 && (
            <p className="mt-1 flex w-full items-start gap-1 text-[11px] font-semibold leading-snug text-amber-700 dark:text-amber-300">
              <WarningCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" weight="fill" aria-hidden="true" />
              <span className="min-w-0 flex-1">{weatherAlerts[0].message}</span>
            </p>
          )}
        </div>
      </div>
      <CaretRight className="h-4 w-4 shrink-0 text-slate-400" weight="bold" aria-hidden="true" />
    </button>
  );
};
