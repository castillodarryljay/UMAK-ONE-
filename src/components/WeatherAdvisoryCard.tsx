import React from 'react';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  CaretRight,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSun,
  Drop,
  MapPin,
  Moon,
  Sun,
  ThermometerHot,
  Umbrella,
  WarningCircle,
  Wind,
} from '@phosphor-icons/react';
import type { Language } from '../data/i18n';
import type { HeronPose } from '../data/mascot';
import {
  WEATHER_OFFICIAL_SOURCES,
  type UmakWeatherPayload,
  type WeatherIconKind,
  type WeatherSeverity,
} from '../lib/umakWeather';
import { HeronMascot } from './HeronMascot';

interface WeatherAdvisoryCardProps {
  weather: UmakWeatherPayload | null;
  isLoading?: boolean;
  isRefreshing?: boolean;
  isOnline: boolean;
  language: Language;
  variant: 'compact' | 'full';
  onOpenWeatherTab?: () => void;
  onRefresh?: () => void;
}

const WeatherIcon: React.FC<{
  kind: WeatherIconKind;
  isDay?: boolean;
  className?: string;
}> = ({ kind, isDay = true, className = 'h-5 w-5' }) => {
  switch (kind) {
    case 'sun':
      return isDay ? (
        <Sun className={`${className} text-amber-500 dark:text-[#FACC15]`} weight="duotone" aria-hidden="true" />
      ) : (
        <Moon className={`${className} text-indigo-400 dark:text-blue-200`} weight="duotone" aria-hidden="true" />
      );
    case 'partly-cloudy':
      return isDay ? (
        <CloudSun className={`${className} text-amber-500 dark:text-[#FACC15]`} weight="duotone" aria-hidden="true" />
      ) : (
        <CloudMoon className={`${className} text-indigo-400 dark:text-blue-200`} weight="duotone" aria-hidden="true" />
      );
    case 'cloud':
      return <Cloud className={`${className} text-slate-500 dark:text-slate-300`} weight="duotone" aria-hidden="true" />;
    case 'fog':
      return <CloudFog className={`${className} text-slate-500 dark:text-slate-300`} weight="duotone" aria-hidden="true" />;
    case 'drizzle':
      return <Umbrella className={`${className} text-sky-600 dark:text-sky-300`} weight="duotone" aria-hidden="true" />;
    case 'rain':
      return <CloudRain className={`${className} text-blue-600 dark:text-sky-300`} weight="duotone" aria-hidden="true" />;
    case 'thunderstorm':
      return <CloudLightning className={`${className} text-rose-600 dark:text-amber-300`} weight="duotone" aria-hidden="true" />;
  }
};

function getSeverityBadgeClass(severity: WeatherSeverity): string {
  switch (severity) {
    case 'danger':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-500/25 dark:text-rose-200';
    case 'warning':
      return 'bg-amber-100 text-amber-900 dark:bg-amber-400/25 dark:text-[#FEF08A]';
    case 'caution':
      return 'bg-sky-100 text-sky-900 dark:bg-sky-500/20 dark:text-sky-200';
    case 'normal':
    default:
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300';
  }
}

function getAdvisoryBoxClass(severity: WeatherSeverity): string {
  switch (severity) {
    case 'danger':
      return 'bg-rose-50 border-rose-200 text-rose-950 dark:bg-rose-500/15 dark:border-rose-400/30 dark:text-rose-100';
    case 'warning':
      return 'bg-amber-50 border-amber-200 text-amber-950 dark:bg-amber-400/15 dark:border-amber-400/30 dark:text-amber-100';
    case 'caution':
      return 'bg-sky-50 border-sky-200 text-sky-950 dark:bg-sky-500/15 dark:border-sky-400/30 dark:text-sky-100';
    case 'normal':
    default:
      return 'bg-emerald-50/85 border-emerald-200 text-emerald-950 dark:bg-emerald-500/12 dark:border-emerald-400/25 dark:text-emerald-100';
  }
}

function pickWeatherMascotPose(weather: UmakWeatherPayload): HeronPose {
  const { iconKind } = weather.current;
  const { severity, heatLevel } = weather.advisory;
  if (iconKind === 'thunderstorm' || iconKind === 'rain' || iconKind === 'drizzle') {
    return 'rainy-day-umbrella';
  }
  if (severity === 'danger') {
    return 'surprised-shocked';
  }
  if (heatLevel === 'extreme-caution' || heatLevel === 'danger' || heatLevel === 'extreme-danger') {
    return 'drinking-boba-milk-tea';
  }
  if (weather.current.isDay) {
    return 'walking-backpack-schedule';
  }
  return 'coffee-break';
}

function formatUpdatedClock(iso?: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Manila',
  });
}

export const WeatherAdvisoryCard: React.FC<WeatherAdvisoryCardProps> = ({
  weather,
  isLoading = false,
  isRefreshing = false,
  isOnline,
  language,
  variant,
  onOpenWeatherTab,
  onRefresh,
}) => {
  const isFil = language === 'fil';

  if (variant === 'compact') {
    if (isLoading && !weather) {
      return (
        <div
          aria-busy="true"
          aria-label="Loading campus weather"
          className="h-[68px] rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-3.5 animate-pulse"
        />
      );
    }
    if (!weather) {
      return (
        <button
          type="button"
          onClick={onOpenWeatherTab}
          className="flex w-full min-h-[60px] items-center justify-between gap-3 rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-4 py-3 text-left shadow-xs hover:border-[#1D4ED8]/40 active:scale-[0.985] transition cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-500/15">
              <CloudSun className="h-5.5 w-5.5 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                {isFil ? 'Panahon sa UMak Campus' : 'UMak Weather Advisories'}
              </p>
              <p className="text-[11.5px] text-slate-500 dark:text-slate-400 truncate">
                {isOnline
                  ? isFil
                    ? 'I-tap upang tingnan ang live weather at abiso'
                    : 'Tap to view live weather & PAGASA updates'
                  : isFil
                  ? 'Offline — buksan ang News para sa naka-save na abiso'
                  : 'Offline — open News for saved advisories'}
              </p>
            </div>
          </div>
          <CaretRight className="h-4 w-4 shrink-0 text-slate-400" weight="bold" aria-hidden="true" />
        </button>
      );
    }

    const badgeText = isFil ? weather.advisory.badgeLabelFil : weather.advisory.badgeLabel;
    const condText = isFil ? weather.current.conditionLabelFil : weather.current.conditionLabel;
    const peakRain = weather.hourly.slice(0, 6).reduce((m, h) => Math.max(m, h.precipitationProbPct), 0);

    return (
      <button
        type="button"
        onClick={onOpenWeatherTab}
        data-testid="home-weather-card"
        aria-label={`UMak Campus weather ${weather.current.temperatureC} degrees, ${condText}, feels like ${weather.current.heatIndexC} degrees. Open Weather Advisories`}
        className="flex w-full min-h-[66px] items-center justify-between gap-3 overflow-hidden rounded-2xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 px-4 py-3 text-left shadow-xs hover:border-[#1D4ED8]/40 dark:hover:border-[#FACC15]/40 active:scale-[0.985] transition cursor-pointer"
      >
        <div className="flex flex-1 items-center gap-3 min-w-0">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-500/15">
            <WeatherIcon kind={weather.current.iconKind} isDay={weather.current.isDay} className="h-7 w-7" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                {Math.round(weather.current.temperatureC)}°C
              </span>
              <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-bold ${getSeverityBadgeClass(weather.advisory.severity)}`}>
                {badgeText}
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {condText}
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] text-slate-600 dark:text-slate-300 truncate tabular-nums">
              {isFil ? 'Ramdam' : 'Heat Index'} {Math.round(weather.current.heatIndexC)}°C · {isFil ? 'Ulan' : 'Rain'} {peakRain}% · West Rembo
            </p>
          </div>
        </div>
        <CaretRight className="h-4 w-4 shrink-0 text-slate-400" weight="bold" aria-hidden="true" />
      </button>
    );
  }

  // FULL VARIANT (News Tab)
  if (isLoading && !weather) {
    return (
      <section
        aria-busy="true"
        aria-label="Loading live UMak weather advisories"
        className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 space-y-4 animate-pulse"
      >
        <div className="h-16 rounded-2xl bg-slate-200/80 dark:bg-white/10" />
        <div className="h-14 rounded-2xl bg-slate-200/70 dark:bg-white/8" />
        <div className="grid grid-cols-4 gap-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-16 rounded-2xl bg-slate-200/60 dark:bg-white/8" />
          ))}
        </div>
      </section>
    );
  }

  if (!weather) {
    return (
      <section
        aria-labelledby="umak-weather-heading"
        className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-5 shadow-xs space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 dark:bg-sky-500/15">
              <CloudSun className="h-6 w-6 text-[#1D4ED8] dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
            </div>
            <div>
              <h2 id="umak-weather-heading" className="text-sm font-bold text-slate-900 dark:text-white">
                {isFil ? 'Live na Panahon sa UMak Campus' : 'UMak Campus Live Weather'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isOnline
                  ? isFil
                    ? 'Hindi maabot ngayon ang live weather feed. Subukang i-refresh.'
                    : 'Live weather feed is temporarily unavailable. Tap refresh to retry.'
                  : isFil
                  ? 'Ikaw ay offline — kumonekta sa internet para sa live na ulat ng panahon.'
                  : 'You are offline — reconnect to load live weather and PAGASA updates.'}
              </p>
            </div>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-blue-50 dark:bg-blue-500/15 px-3.5 text-xs font-semibold text-[#1D4ED8] dark:text-blue-200 cursor-pointer"
            >
              <ArrowsClockwise className="h-4 w-4" weight="bold" aria-hidden="true" />
              <span>{isFil ? 'Subukan muli' : 'Retry'}</span>
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={WEATHER_OFFICIAL_SOURCES.pagasa}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1D4ED8] px-3 text-xs font-semibold text-white hover:bg-[#1E40AF] transition"
          >
            <span>PAGASA Official</span>
            <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
          </a>
          <a
            href={WEATHER_OFFICIAL_SOURCES.pagasaHeatIndex}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-50 dark:bg-amber-400/15 px-3 text-xs font-semibold text-amber-800 dark:text-[#FACC15] transition"
          >
            <span>Heat Index</span>
            <ArrowSquareOut className="h-3.5 w-3.5" weight="bold" aria-hidden="true" />
          </a>
        </div>
      </section>
    );
  }

  const updatedClock = formatUpdatedClock(weather.updatedAt);
  const providerName = (weather.sourceLabel || 'Open-Meteo').split('·')[0].trim() || 'Open-Meteo';
  const mascotPose = pickWeatherMascotPose(weather);
  const condText = isFil ? weather.current.conditionLabelFil : weather.current.conditionLabel;
  const advisoryTitle = isFil ? weather.advisory.titleFil : weather.advisory.title;
  const advisoryMsg = isFil ? weather.advisory.messageFil : weather.advisory.message;
  const advisoryTip = isFil ? weather.advisory.tipFil : weather.advisory.tip;
  const advisoryBadge = isFil ? weather.advisory.badgeLabelFil : weather.advisory.badgeLabel;
  const heatLabel = isFil ? weather.advisory.heatLabelFil : weather.advisory.heatLabel;
  const todayUv = weather.daily[0]?.uvIndexMax ?? 0;

  return (
    <section
      aria-labelledby="umak-weather-heading"
      data-testid="live-weather-panel"
      className="rounded-3xl bg-white dark:bg-[#0B1733] border border-slate-200/80 dark:border-white/10 p-4.5 sm:p-5 shadow-xs space-y-4 overflow-hidden"
    >
      {/* Header Row: Location, Status, Current Temp & Refresh */}
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1D4ED8] dark:text-[#FACC15]" weight="fill" aria-hidden="true" />
              <span className="truncate">{weather.locationLabel}</span>
            </span>
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10.5px] font-bold ${getSeverityBadgeClass(weather.advisory.severity)}`}>
              {advisoryBadge}
            </span>
          </div>
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh live weather advisories"
              className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 px-2.5 sm:px-3 text-xs font-semibold text-slate-700 dark:text-slate-100 transition cursor-pointer disabled:opacity-60"
            >
              <ArrowsClockwise
                className={`h-3.5 w-3.5 text-[#1D4ED8] dark:text-[#FACC15] ${isRefreshing ? 'animate-spin' : ''}`}
                weight="bold"
                aria-hidden="true"
              />
              <span>{isFil ? 'I-update' : 'Update'}</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-14 w-14 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-50 to-blue-100/80 dark:from-sky-500/20 dark:to-blue-600/15 border border-sky-200/60 dark:border-white/10">
              <WeatherIcon kind={weather.current.iconKind} isDay={weather.current.isDay} className="h-8 w-8 sm:h-9 sm:w-9" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2
                  id="umak-weather-heading"
                  className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white tabular-nums leading-none"
                >
                  {weather.current.temperatureC.toFixed(1)}°C
                </h2>
                <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  {condText}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {weather.source === 'cached-fallback' || !isOnline
                  ? isFil
                    ? `Huling na-save${updatedClock ? ` · ${updatedClock} PHT` : ''}`
                    : `Saved reading${updatedClock ? ` · ${updatedClock} PHT` : ''}`
                  : isFil
                  ? `Live update${updatedClock ? ` · ${updatedClock} PHT` : ''} · ${providerName}`
                  : `Live${updatedClock ? ` · Updated ${updatedClock} PHT` : ''} · ${providerName}`}
              </p>
            </div>
          </div>

          <HeronMascot
            pose={mascotPose}
            decorative
            className="h-14 w-14 sm:h-20 sm:w-20 shrink-0 drop-shadow-[0_8px_14px_rgba(11,31,75,0.22)]"
          />
        </div>
      </div>

      {/* Active Weather Advisory Callout (flat tonal banner — no pill-in-box clutter) */}
      <div className={`rounded-2xl border p-3.5 flex items-start gap-3 ${getAdvisoryBoxClass(weather.advisory.severity)}`}>
        <WarningCircle className="h-5 w-5 shrink-0 mt-0.5" weight="fill" aria-hidden="true" />
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2.5 gap-y-0.5">
            <p className="text-xs sm:text-sm font-bold">{advisoryTitle}</p>
            <span className="text-[11px] font-semibold opacity-80 tabular-nums">
              PAGASA Heat: {heatLabel} ({weather.current.heatIndexC.toFixed(1)}°C)
            </span>
          </div>
          <p className="text-xs opacity-90 leading-relaxed">{advisoryMsg}</p>
          <p className="text-[11.5px] font-medium opacity-85">{advisoryTip}</p>
        </div>
      </div>

      {/* Key Live Metrics Grid (borderless tonal cells to avoid card-inside-card borders) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="rounded-2xl bg-slate-100/80 dark:bg-white/[0.045] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <ThermometerHot className="h-3.5 w-3.5 text-amber-600 dark:text-[#FACC15]" weight="duotone" aria-hidden="true" />
            <span>{isFil ? 'Heat Index' : 'Feels Like'}</span>
          </div>
          <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {weather.current.heatIndexC.toFixed(1)}°C
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{heatLabel}</p>
        </div>

        <div className="rounded-2xl bg-slate-100/80 dark:bg-white/[0.045] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Drop className="h-3.5 w-3.5 text-sky-600 dark:text-sky-300" weight="duotone" aria-hidden="true" />
            <span>{isFil ? 'Alinsangan' : 'Humidity'}</span>
          </div>
          <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {weather.current.humidityPct}%
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {isFil ? 'Ulap' : 'Clouds'} {weather.current.cloudCoverPct}%
          </p>
        </div>

        <div className="rounded-2xl bg-slate-100/80 dark:bg-white/[0.045] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <Wind className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-300" weight="duotone" aria-hidden="true" />
            <span>{isFil ? 'Hangin' : 'Wind'}</span>
          </div>
          <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {weather.current.windSpeedKmh} km/h
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {isFil ? 'Bugso' : 'Gusts'} {weather.current.windGustsKmh} km/h
          </p>
        </div>

        <div className="rounded-2xl bg-slate-100/80 dark:bg-white/[0.045] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <CloudRain className="h-3.5 w-3.5 text-blue-600 dark:text-sky-300" weight="duotone" aria-hidden="true" />
            <span>{isFil ? 'Ulan / UV' : 'Rain / UV'}</span>
          </div>
          <p className="mt-1 text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
            {weather.current.precipitationMm} mm
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            UV max {todayUv.toFixed(1)}
          </p>
        </div>
      </div>

      {/* Next 12 Hours Scroll Strip */}
      {weather.hourly.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isFil ? 'Susunod na 12 Oras (PHT)' : 'Next 12 Hours (PHT)'}
          </p>
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {weather.hourly.map((hour, idx) => (
              <div
                key={hour.time}
                className={`shrink-0 w-[68px] rounded-2xl px-2 py-2.5 text-center ${
                  idx === 0
                    ? 'bg-[#1D4ED8] text-white shadow-xs'
                    : 'bg-slate-100/80 dark:bg-white/[0.045] text-slate-800 dark:text-slate-100'
                }`}
              >
                <p className={`text-[10.5px] font-semibold ${idx === 0 ? 'text-blue-100' : 'text-slate-500 dark:text-slate-400'}`}>
                  {hour.hourLabel}
                </p>
                <div className="my-1.5 flex justify-center">
                  <WeatherIcon
                    kind={hour.iconKind}
                    isDay={hour.time.includes('T') ? Number(hour.time.slice(11, 13)) >= 6 && Number(hour.time.slice(11, 13)) < 18 : true}
                    className={`h-5 w-5 ${idx === 0 ? '!text-[#FACC15]' : ''}`}
                  />
                </div>
                <p className="text-xs font-extrabold tabular-nums">{Math.round(hour.temperatureC)}°</p>
                <p className={`text-[10px] font-semibold tabular-nums mt-0.5 ${idx === 0 ? 'text-[#FEF08A]' : 'text-sky-700 dark:text-sky-300'}`}>
                  {hour.precipitationProbPct}%
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5-Day Outlook */}
      {weather.daily.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {isFil ? '5-Araw na Pagtataya' : '5-Day Campus Outlook'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
            {weather.daily.map((day) => (
              <div
                key={day.date}
                className="flex sm:flex-col items-center justify-between gap-2 rounded-2xl bg-slate-100/80 dark:bg-white/[0.045] px-3 py-2.5 text-xs"
              >
                <span className="font-bold text-slate-900 dark:text-white w-12 sm:w-auto">{day.dayLabel}</span>
                <div className="flex items-center gap-1.5">
                  <WeatherIcon kind={day.iconKind} isDay className="h-5 w-5" />
                  <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 tabular-nums">
                    {day.precipitationProbMaxPct}%
                  </span>
                </div>
                <div className="flex items-center gap-1.5 tabular-nums">
                  <span className="font-bold text-slate-900 dark:text-white">{Math.round(day.tempMaxC)}°</span>
                  <span className="text-slate-400">/</span>
                  <span className="text-slate-500 dark:text-slate-400">{Math.round(day.tempMinC)}°</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Live PAGASA & Metro Manila Bulletins */}
      {weather.advisories.length > 0 && (
        <div className="space-y-2" data-testid="weather-live-bulletins">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {isFil ? 'Mga Live na Abiso (PAGASA & NCR)' : 'Live PAGASA & Metro Manila Bulletins'}
            </p>
            <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {weather.advisories.length} {isFil ? 'ulat' : 'bulletins'}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {weather.advisories.slice(0, 3).map((item) => {
              const sevLabel =
                item.severity === 'danger'
                  ? isFil
                    ? 'Alerto'
                    : 'Alert'
                  : item.severity === 'warning'
                  ? isFil
                    ? 'Babala'
                    : 'Warning'
                  : item.severity === 'caution'
                  ? isFil
                    ? 'Paalala'
                    : 'Caution'
                  : isFil
                  ? 'Ulat'
                  : 'Update';
              return (
                <a
                  key={item.id}
                  href={item.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start justify-between gap-3 rounded-2xl bg-slate-100/80 dark:bg-white/[0.045] hover:bg-blue-50/70 dark:hover:bg-blue-500/15 px-3.5 py-2.5 transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-bold ${getSeverityBadgeClass(item.severity)}`}>
                        {sevLabel}
                      </span>
                      <span className="text-slate-500 dark:text-slate-400 truncate">
                        {item.sourceLabel} · {item.date}
                      </span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-slate-900 dark:text-white leading-snug line-clamp-2">
                      {item.title}
                    </p>
                  </div>
                  <ArrowSquareOut
                    className="h-4 w-4 shrink-0 mt-1 text-[#1D4ED8] dark:text-blue-300"
                    weight="bold"
                    aria-hidden="true"
                  />
                </a>
              );
            })}
          </div>
        </div>
      )}

      {/* Official PAGASA & LGU Verification Links */}
      <div className="pt-2.5 border-t border-slate-100 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {isFil
            ? 'Palaging i-verify ang opisyal na walang pasok sa PAGASA, UMak, Makati at Taguig.'
            : 'Verify official class suspensions with PAGASA, UMak, Makati, and Taguig.'}
        </p>
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'PAGASA', href: WEATHER_OFFICIAL_SOURCES.pagasa },
            { label: 'Heat Index', href: WEATHER_OFFICIAL_SOURCES.pagasaHeatIndex },
            { label: 'Makati', href: WEATHER_OFFICIAL_SOURCES.makatiCity },
            { label: 'Taguig', href: WEATHER_OFFICIAL_SOURCES.taguigCity },
          ].map((link) => (
            <a
              key={link.label}
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-slate-100 dark:bg-white/10 hover:bg-blue-50 dark:hover:bg-blue-500/20 px-3 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition"
            >
              <span>{link.label}</span>
              <ArrowSquareOut className="h-3 w-3" weight="bold" aria-hidden="true" />
            </a>
          ))}
        </div>
      </div>
    </section>
  );
};

export default WeatherAdvisoryCard;
