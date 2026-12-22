import { stripHtmlToPlainText } from './umakLiveSync';

export const UMAK_COORDINATES = {
  latitude: 14.5633,
  longitude: 121.0558,
  timezone: 'Asia/Manila',
  locationLabel: 'UMak Campus · West Rembo, Taguig',
} as const;

export const WEATHER_OFFICIAL_SOURCES = {
  pagasa: 'https://www.pagasa.dost.gov.ph/',
  pagasaHeatIndex: 'https://www.pagasa.dost.gov.ph/climate/climate-heat-index',
  makatiCity: 'https://www.makati.gov.ph/',
  taguigCity: 'https://www.taguig.gov.ph/',
} as const;

export type WeatherIconKind =
  | 'sun'
  | 'partly-cloudy'
  | 'cloud'
  | 'fog'
  | 'drizzle'
  | 'rain'
  | 'thunderstorm';

export type WeatherSeverity = 'normal' | 'caution' | 'warning' | 'danger';

export type PagasaHeatLevel =
  | 'normal'
  | 'caution'
  | 'extreme-caution'
  | 'danger'
  | 'extreme-danger';

export interface WeatherCurrentSnapshot {
  time: string;
  temperatureC: number;
  heatIndexC: number;
  humidityPct: number;
  precipitationMm: number;
  rainMm: number;
  weatherCode: number;
  conditionLabel: string;
  conditionLabelFil: string;
  iconKind: WeatherIconKind;
  cloudCoverPct: number;
  windSpeedKmh: number;
  windGustsKmh: number;
  isDay: boolean;
}

export interface WeatherHourlyPoint {
  time: string;
  hourLabel: string;
  temperatureC: number;
  heatIndexC: number;
  precipitationProbPct: number;
  precipitationMm: number;
  weatherCode: number;
  conditionLabel: string;
  iconKind: WeatherIconKind;
}

export interface WeatherDailyPoint {
  date: string;
  dayLabel: string;
  weatherCode: number;
  conditionLabel: string;
  iconKind: WeatherIconKind;
  tempMaxC: number;
  tempMinC: number;
  heatIndexMaxC: number;
  precipitationProbMaxPct: number;
  precipitationSumMm: number;
  uvIndexMax: number;
  windSpeedMaxKmh: number;
}

export interface WeatherAdvisoryBanner {
  severity: WeatherSeverity;
  title: string;
  titleFil: string;
  message: string;
  messageFil: string;
  tip: string;
  tipFil: string;
  badgeLabel: string;
  badgeLabelFil: string;
  heatLevel: PagasaHeatLevel;
  heatLabel: string;
  heatLabelFil: string;
}

export interface WeatherAdvisoryArticle {
  id: string;
  title: string;
  summary: string;
  date: string;
  publishedAtMs: number;
  sourceLabel: string;
  url: string;
  severity: WeatherSeverity;
}

export interface UmakWeatherPayload {
  updatedAt: string;
  source: 'open-meteo-live' | 'open-meteo-client' | 'cached-fallback';
  sourceLabel: string;
  locationLabel: string;
  current: WeatherCurrentSnapshot;
  hourly: WeatherHourlyPoint[];
  daily: WeatherDailyPoint[];
  advisory: WeatherAdvisoryBanner;
  advisories: WeatherAdvisoryArticle[];
  advisoriesUpdatedAt: string | null;
}

export interface OpenMeteoForecastResponse {
  current?: {
    time?: string;
    temperature_2m?: number;
    relative_humidity_2m?: number;
    apparent_temperature?: number;
    precipitation?: number;
    rain?: number;
    weather_code?: number;
    cloud_cover?: number;
    wind_speed_10m?: number;
    wind_gusts_10m?: number;
    is_day?: number;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: number[];
    apparent_temperature?: number[];
    precipitation_probability?: number[];
    precipitation?: number[];
    weather_code?: number[];
  };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    apparent_temperature_max?: number[];
    precipitation_probability_max?: number[];
    precipitation_sum?: number[];
    uv_index_max?: number[];
    wind_speed_10m_max?: number[];
  };
}

export const OPEN_METEO_FORECAST_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${UMAK_COORDINATES.latitude}&longitude=${UMAK_COORDINATES.longitude}` +
  '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,is_day' +
  '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max,precipitation_sum,uv_index_max,wind_speed_10m_max' +
  '&timezone=Asia%2FManila&forecast_days=5';

const WEATHER_ADVISORY_RSS_URL =
  'https://news.google.com/rss/search?q=(PAGASA+OR+%22class+suspension%22+OR+%22heat+index%22+OR+%22rainfall+advisory%22+OR+typhoon)+(Makati+OR+Taguig+OR+%22Metro+Manila%22+OR+UMak)+when:14d&hl=en-PH&gl=PH&ceid=PH:en';

const CACHE_TTL_MS = 5 * 60 * 1000;
const FORCE_COOLDOWN_MS = 20 * 1000;

let cachedWeather: UmakWeatherPayload | null = null;
let cachedAtMs = 0;

function round1(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(num * 10) / 10;
}

function round0(value: unknown, fallback = 0): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.round(num);
}

export function describeWmoWeatherCode(
  code: number,
  isDay = true
): {
  label: string;
  labelFil: string;
  iconKind: WeatherIconKind;
  severity: WeatherSeverity;
} {
  if (code === 0) {
    return {
      label: isDay ? 'Clear Sky' : 'Clear Night',
      labelFil: isDay ? 'Maaliwalas' : 'Malinaw na Gabi',
      iconKind: 'sun',
      severity: 'normal',
    };
  }
  if (code === 1 || code === 2) {
    return {
      label: code === 1 ? 'Mainly Clear' : 'Partly Cloudy',
      labelFil: code === 1 ? 'Halos Maaliwalas' : 'Bahagyang Maulap',
      iconKind: 'partly-cloudy',
      severity: 'normal',
    };
  }
  if (code === 3) {
    return {
      label: 'Overcast',
      labelFil: 'Maulap',
      iconKind: 'cloud',
      severity: 'normal',
    };
  }
  if (code === 45 || code === 48) {
    return {
      label: 'Misty / Foggy',
      labelFil: 'Maulap / Mahamog',
      iconKind: 'fog',
      severity: 'caution',
    };
  }
  if (code >= 51 && code <= 57) {
    return {
      label: code >= 55 ? 'Dense Drizzle' : 'Light Drizzle',
      labelFil: 'Ambon',
      iconKind: 'drizzle',
      severity: code >= 55 ? 'caution' : 'normal',
    };
  }
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    const isHeavy = code === 65 || code === 67 || code === 82;
    const isModerate = code === 63 || code === 81;
    return {
      label: isHeavy ? 'Heavy Rain' : isModerate ? 'Moderate Rain' : 'Light Rain Showers',
      labelFil: isHeavy ? 'Malakas na Ulan' : isModerate ? 'Katamtamang Ulan' : 'Mahinang Ulan',
      iconKind: 'rain',
      severity: isHeavy ? 'warning' : 'caution',
    };
  }
  if (code >= 95 && code <= 99) {
    const isSevere = code >= 96;
    return {
      label: isSevere ? 'Severe Thunderstorm' : 'Thunderstorm',
      labelFil: isSevere ? 'Malakas na Pagkidlat at Ulan' : 'Pagkidlat at Pag-ulan',
      iconKind: 'thunderstorm',
      severity: 'danger',
    };
  }
  return {
    label: 'Variable Clouds',
    labelFil: 'Pabago-bagong Ulap',
    iconKind: 'partly-cloudy',
    severity: 'normal',
  };
}

/**
 * Classifies apparent temperature / heat index using official PAGASA thresholds.
 */
export function classifyHeatIndexLevel(heatIndexC: number): {
  level: PagasaHeatLevel;
  label: string;
  labelFil: string;
  severity: WeatherSeverity;
} {
  if (heatIndexC >= 52) {
    return {
      level: 'extreme-danger',
      label: 'Extreme Danger',
      labelFil: 'Matinding Panganib',
      severity: 'danger',
    };
  }
  if (heatIndexC >= 42) {
    return {
      level: 'danger',
      label: 'Danger',
      labelFil: 'Panganib sa Init',
      severity: 'danger',
    };
  }
  if (heatIndexC >= 33) {
    return {
      level: 'extreme-caution',
      label: 'Extreme Caution',
      labelFil: 'Matinding Pag-iingat',
      severity: 'warning',
    };
  }
  if (heatIndexC >= 27) {
    return {
      level: 'caution',
      label: 'Caution',
      labelFil: 'Pag-iingat',
      severity: 'caution',
    };
  }
  return {
    level: 'normal',
    label: 'Normal',
    labelFil: 'Normal',
    severity: 'normal',
  };
}

export function formatManilaHourLabel(isoLocal: string): string {
  // Open-Meteo returns YYYY-MM-DDTHH:MM already in Asia/Manila timezone when timezone=Asia/Manila
  const match = isoLocal.match(/T(\d{2}):(\d{2})/);
  if (!match) return isoLocal;
  const hour24 = Number(match[1]);
  if (!Number.isFinite(hour24)) return isoLocal;
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12} ${period}`;
}

export function formatManilaDayLabel(isoDate: string, index: number): string {
  if (index === 0) return 'Today';
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 4, 0, 0));
  return dt.toLocaleDateString('en-US', { weekday: 'short', timeZone: 'Asia/Manila' });
}

export function buildActiveWeatherAdvisory(
  current: WeatherCurrentSnapshot,
  nextHours: WeatherHourlyPoint[]
): WeatherAdvisoryBanner {
  const heat = classifyHeatIndexLevel(current.heatIndexC);
  const wmo = describeWmoWeatherCode(current.weatherCode, current.isDay);
  const peakRainProb = nextHours.slice(0, 6).reduce(
    (max, h) => Math.max(max, h.precipitationProbPct),
    0
  );
  const upcomingStorm = nextHours
    .slice(0, 6)
    .some((h) => h.iconKind === 'thunderstorm');

  if (wmo.iconKind === 'thunderstorm' || (upcomingStorm && peakRainProb >= 50)) {
    return {
      severity: 'danger',
      title: 'Thunderstorm & Lightning Watch',
      titleFil: 'Babala sa Pagkidlat at Pag-ulan',
      message:
        wmo.iconKind === 'thunderstorm'
          ? `Active thunderstorm near UMak Campus (${current.temperatureC}°C, winds ${current.windSpeedKmh} km/h).`
          : `Thunderstorms may develop within the next 6 hours (${peakRainProb}% rain chance).`,
      messageFil:
        wmo.iconKind === 'thunderstorm'
          ? `May kasalukuyang pagkidlat at malakas na ulan malapit sa UMak (${current.temperatureC}°C).`
          : `Posibleng magkaroon ng pagkidlat at ulan sa susunod na 6 oras (${peakRainProb}% tsansa).`,
      tip: 'Bring rain gear, expect traffic along J.P. Rizal Ext., and check official UMak/LGU advisories for class shifts.',
      tipFil: 'Magdala ng payong at i-check ang opisyal na anunsyo ng UMak/LGU kung may suspensyon ng klase.',
      badgeLabel: 'Storm Watch',
      badgeLabelFil: 'Babala sa Bagyo',
      heatLevel: heat.level,
      heatLabel: heat.label,
      heatLabelFil: heat.labelFil,
    };
  }

  if (current.precipitationMm >= 7.5 || wmo.severity === 'warning') {
    return {
      severity: 'warning',
      title: 'Heavy Rainfall Caution',
      titleFil: 'Babala sa Malakas na Ulan',
      message: `Heavy rain detected around West Rembo (${current.precipitationMm} mm/hr, ${peakRainProb}% next-6h chance).`,
      messageFil: `May malakas na ulan sa West Rembo (${current.precipitationMm} mm/hr, ${peakRainProb}% tsansa).`,
      tip: 'Allow extra commute time, watch for wet walkways, and monitor UMak Announcements for updates.',
      tipFil: 'Maglaan ng dagdag na oras sa biyahe at subaybayan ang UMak Announcements.',
      badgeLabel: 'Heavy Rain',
      badgeLabelFil: 'Malakas na Ulan',
      heatLevel: heat.level,
      heatLabel: heat.label,
      heatLabelFil: heat.labelFil,
    };
  }

  if (heat.level === 'extreme-danger' || heat.level === 'danger') {
    return {
      severity: 'danger',
      title: `PAGASA Heat Index: ${heat.label}`,
      titleFil: `PAGASA Heat Index: ${heat.labelFil}`,
      message: `Feels like ${current.heatIndexC}°C at UMak Campus (air ${current.temperatureC}°C, ${current.humidityPct}% humidity).`,
      messageFil: `Umaabot sa ${current.heatIndexC}°C ang ramdam na init sa UMak (hangin ${current.temperatureC}°C).`,
      tip: 'Stay hydrated, limit outdoor activity from 10 AM–3 PM, and check announcements for asynchronous adjustments.',
      tipFil: 'Uminom ng maraming tubig at iwasan ang matagal na pagbilad mula 10 AM–3 PM.',
      badgeLabel: heat.label,
      badgeLabelFil: heat.labelFil,
      heatLevel: heat.level,
      heatLabel: heat.label,
      heatLabelFil: heat.labelFil,
    };
  }

  if (heat.level === 'extreme-caution') {
    return {
      severity: 'warning',
      title: 'High Heat Index Advisory',
      titleFil: 'Paalala sa Mataas na Init',
      message: `Feels like ${current.heatIndexC}°C (PAGASA Extreme Caution). Air temp is ${current.temperatureC}°C with ${current.humidityPct}% humidity.`,
      messageFil: `Ramdam na init ay ${current.heatIndexC}°C (Extreme Caution). Hangin ay ${current.temperatureC}°C.`,
      tip: 'Bring a water bottle and umbrella for midday walks between campus buildings.',
      tipFil: 'Magdala ng tubig at payong sa paglalakad sa loob ng kampus.',
      badgeLabel: 'Extreme Caution',
      badgeLabelFil: 'Matinding Init',
      heatLevel: heat.level,
      heatLabel: heat.label,
      heatLabelFil: heat.labelFil,
    };
  }

  if (current.precipitationMm > 0 || wmo.iconKind === 'rain' || wmo.iconKind === 'drizzle' || peakRainProb >= 60) {
    return {
      severity: 'caution',
      title: 'Rain Showers Expected',
      titleFil: 'Inaasahang Pag-ulan',
      message:
        current.precipitationMm > 0 || wmo.iconKind === 'rain' || wmo.iconKind === 'drizzle'
          ? `${wmo.label} around UMak Campus (${current.temperatureC}°C, ${peakRainProb}% rain chance next 6h).`
          : `Passing showers possible in the next 6 hours (${peakRainProb}% peak rain chance).`,
      messageFil:
        current.precipitationMm > 0 || wmo.iconKind === 'rain' || wmo.iconKind === 'drizzle'
          ? `${wmo.labelFil} sa paligid ng UMak (${current.temperatureC}°C, ${peakRainProb}% tsansa).`
          : `May tsansa ng mahinang ulan sa susunod na 6 oras (${peakRainProb}% tsansa).`,
      tip: 'Keep a compact umbrella ready in your bag for the commute to and from West Rembo.',
      tipFil: 'Maghanda ng payong sa iyong bag para sa biyahe papunta at pauwi mula West Rembo.',
      badgeLabel: 'Rain Chance',
      badgeLabelFil: 'May Ulan',
      heatLevel: heat.level,
      heatLabel: heat.label,
      heatLabelFil: heat.labelFil,
    };
  }

  if (heat.level === 'caution') {
    return {
      severity: 'caution',
      title: 'Warm Campus Conditions',
      titleFil: 'Mainit na Panahon sa Kampus',
      message: `${wmo.label} · ${current.temperatureC}°C, feels like ${current.heatIndexC}°C (PAGASA Caution).`,
      messageFil: `${wmo.labelFil} · ${current.temperatureC}°C, ramdam ay ${current.heatIndexC}°C (Caution).`,
      tip: 'Stay hydrated during daytime classes and outdoor PE or campus activities.',
      tipFil: 'Uminom ng sapat na tubig habang nasa klase o aktibidad sa kampus.',
      badgeLabel: 'Heat Caution',
      badgeLabelFil: 'Mainit',
      heatLevel: heat.level,
      heatLabel: heat.label,
      heatLabelFil: heat.labelFil,
    };
  }

  return {
    severity: 'normal',
    title: 'Clear Campus Weather',
    titleFil: 'Maayos ang Panahon sa Kampus',
    message: `${wmo.label} at UMak Campus (${current.temperatureC}°C, humidity ${current.humidityPct}%, rain chance ${peakRainProb}%).`,
    messageFil: `${wmo.labelFil} sa UMak Campus (${current.temperatureC}°C, ${current.humidityPct}% humidity, ${peakRainProb}% tsansa ng ulan).`,
    tip: 'Good conditions for commuting and on-campus classes. Check official UMak advisories anytime.',
    tipFil: 'Maayos ang panahon para sa biyahe at klase sa kampus.',
    badgeLabel: 'All Clear',
    badgeLabelFil: 'Maayos',
    heatLevel: heat.level,
    heatLabel: heat.label,
    heatLabelFil: heat.labelFil,
  };
}

export function parseOpenMeteoToUmakWeather(
  raw: OpenMeteoForecastResponse,
  source: UmakWeatherPayload['source'],
  sourceLabel: string
): UmakWeatherPayload | null {
  const c = raw?.current;
  if (!c || typeof c.temperature_2m !== 'number' || typeof c.weather_code !== 'number') {
    return null;
  }

  const isDay = c.is_day !== 0;
  const wmo = describeWmoWeatherCode(c.weather_code, isDay);
  const currentTime = typeof c.time === 'string' ? c.time : new Date().toISOString();

  const current: WeatherCurrentSnapshot = {
    time: currentTime,
    temperatureC: round1(c.temperature_2m),
    heatIndexC: round1(c.apparent_temperature ?? c.temperature_2m),
    humidityPct: round0(c.relative_humidity_2m, 70),
    precipitationMm: round1(c.precipitation, 0),
    rainMm: round1(c.rain, 0),
    weatherCode: c.weather_code,
    conditionLabel: wmo.label,
    conditionLabelFil: wmo.labelFil,
    iconKind: wmo.iconKind,
    cloudCoverPct: round0(c.cloud_cover, 0),
    windSpeedKmh: round1(c.wind_speed_10m, 0),
    windGustsKmh: round1(c.wind_gusts_10m, 0),
    isDay,
  };

  // Pick next 12 upcoming hours starting from the current local hour prefix (YYYY-MM-DDTHH)
  const currentHourPrefix = currentTime.slice(0, 13);
  const hourlyTimes = Array.isArray(raw.hourly?.time) ? raw.hourly!.time! : [];
  let startIdx = hourlyTimes.findIndex((t) => t.slice(0, 13) >= currentHourPrefix);
  if (startIdx < 0) startIdx = 0;

  const hourly: WeatherHourlyPoint[] = hourlyTimes
    .slice(startIdx, startIdx + 12)
    .map((time, offset) => {
      const idx = startIdx + offset;
      const code = Number(raw.hourly?.weather_code?.[idx] ?? current.weatherCode);
      const hourNum = Number((time.match(/T(\d{2}):/) ?? [])[1] ?? 12);
      const hourIsDay = hourNum >= 6 && hourNum < 18;
      const desc = describeWmoWeatherCode(code, hourIsDay);
      return {
        time,
        hourLabel: offset === 0 ? 'Now' : formatManilaHourLabel(time),
        temperatureC: round1(raw.hourly?.temperature_2m?.[idx], current.temperatureC),
        heatIndexC: round1(raw.hourly?.apparent_temperature?.[idx], current.heatIndexC),
        precipitationProbPct: round0(raw.hourly?.precipitation_probability?.[idx], 0),
        precipitationMm: round1(raw.hourly?.precipitation?.[idx], 0),
        weatherCode: code,
        conditionLabel: desc.label,
        iconKind: desc.iconKind,
      };
    });

  const dailyTimes = Array.isArray(raw.daily?.time) ? raw.daily!.time! : [];
  const daily: WeatherDailyPoint[] = dailyTimes.slice(0, 5).map((date, idx) => {
    const code = Number(raw.daily?.weather_code?.[idx] ?? current.weatherCode);
    const desc = describeWmoWeatherCode(code, true);
    return {
      date,
      dayLabel: formatManilaDayLabel(date, idx),
      weatherCode: code,
      conditionLabel: desc.label,
      iconKind: desc.iconKind,
      tempMaxC: round1(raw.daily?.temperature_2m_max?.[idx], current.temperatureC),
      tempMinC: round1(raw.daily?.temperature_2m_min?.[idx], current.temperatureC),
      heatIndexMaxC: round1(raw.daily?.apparent_temperature_max?.[idx], current.heatIndexC),
      precipitationProbMaxPct: round0(raw.daily?.precipitation_probability_max?.[idx], 0),
      precipitationSumMm: round1(raw.daily?.precipitation_sum?.[idx], 0),
      uvIndexMax: round1(raw.daily?.uv_index_max?.[idx], 0),
      windSpeedMaxKmh: round1(raw.daily?.wind_speed_10m_max?.[idx], 0),
    };
  });

  const advisory = buildActiveWeatherAdvisory(current, hourly);

  return {
    updatedAt: new Date().toISOString(),
    source,
    sourceLabel,
    locationLabel: UMAK_COORDINATES.locationLabel,
    current,
    hourly,
    daily,
    advisory,
    advisories: [],
    advisoriesUpdatedAt: null,
  };
}

export function isSafeWeatherAdvisoryUrl(raw: string | null | undefined): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length < 10 || trimmed.length > 700) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.endsWith('.local')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function classifyAdvisorySeverity(title: string): WeatherSeverity {
  const lower = title.toLowerCase();
  if (
    /\b(signal no\.?\s*[2345]|extreme danger|super typhoon|red rainfall|walang pasok|class suspension|classes suspended|danger.? level)\b/.test(
      lower
    )
  ) {
    return 'danger';
  }
  if (
    /\b(signal no\.?\s*1|orange rainfall|extreme caution|heavy rain|thunderstorm warning|flood|storm|typhoon|cyclone|lpa)\b/.test(
      lower
    )
  ) {
    return 'warning';
  }
  if (/\b(yellow rainfall|heat index|rain|shower|advisory|caution|monsoon|habagat|amihan)\b/.test(lower)) {
    return 'caution';
  }
  return 'normal';
}

function formatAdvisoryDate(pubDate?: string): { label: string; ms: number } {
  if (!pubDate) return { label: 'Recent', ms: 0 };
  const parsed = new Date(pubDate);
  if (Number.isNaN(parsed.getTime())) return { label: 'Recent', ms: 0 };
  return {
    label: parsed.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: 'Asia/Manila',
    }),
    ms: parsed.getTime(),
  };
}

function extractXmlTag(block: string, tag: string): string {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i'));
  return match ? match[1].trim() : '';
}

export function parseWeatherAdvisoryRss(xml: string, limit = 8): WeatherAdvisoryArticle[] {
  if (!xml || typeof xml !== 'string') return [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];
  const seen = new Set<string>();
  const results: WeatherAdvisoryArticle[] = [];

  for (const itemXml of itemMatches) {
    const rawTitle = extractXmlTag(itemXml, 'title');
    const rawLink = extractXmlTag(itemXml, 'link');
    const rawPubDate = extractXmlTag(itemXml, 'pubDate');
    const rawSource = extractXmlTag(itemXml, 'source');
    const rawDesc = extractXmlTag(itemXml, 'description');

    const sourceLabel = stripHtmlToPlainText(rawSource).slice(0, 48) || 'PAGASA / Weather News';
    // Skip low-quality Facebook snippet entries with noisy or duplicate boilerplate
    if (/^facebook$/i.test(sourceLabel)) continue;

    let title = stripHtmlToPlainText(rawTitle);
    // Remove trailing " - Source Name" suffix appended by Google News RSS
    const suffixDashIdx = title.lastIndexOf(' - ');
    if (suffixDashIdx > 20 && suffixDashIdx >= title.length - sourceLabel.length - 8) {
      title = title.slice(0, suffixDashIdx).trim();
    }
    if (title.length < 18 || title.length > 180) continue;

    // Must be weather/PAGASA/suspension relevant
    if (
      !/\b(pagasa|weather|rain|rainfall|thunderstorm|typhoon|cyclone|lpa|heat\s*index|walang\s*pasok|suspend|suspension|monsoon|habagat|amihan|flood|forecast)\b/i.test(
        title
      )
    ) {
      continue;
    }

    const url = stripHtmlToPlainText(rawLink);
    if (!isSafeWeatherAdvisoryUrl(url)) continue;

    const dedupeKey = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 60);
    if (!dedupeKey || seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const descPlain = stripHtmlToPlainText(rawDesc);
    const normalizeText = (val: string) => val.toLowerCase().replace(/[^a-z0-9]/g, '');
    const titleNorm = normalizeText(title);
    const sourceNorm = normalizeText(sourceLabel);
    const descNorm = normalizeText(descPlain);
    const isEchoingTitle =
      !descPlain ||
      descPlain.length <= 24 ||
      descNorm === titleNorm ||
      (titleNorm.length > 10 && descNorm.startsWith(titleNorm) && descNorm.length <= titleNorm.length + sourceNorm.length + 12);
    const summary = isEchoingTitle
      ? `Live weather & public advisory update covering Metro Manila, Makati, and Taguig via ${sourceLabel}.`
      : descPlain.slice(0, 180);

    const { label: date, ms: publishedAtMs } = formatAdvisoryDate(rawPubDate);

    results.push({
      id: `wx-${dedupeKey.slice(0, 24)}`,
      title,
      summary,
      date,
      publishedAtMs,
      sourceLabel,
      url,
      severity: classifyAdvisorySeverity(title),
    });
  }

  return results
    .sort((a, b) => b.publishedAtMs - a.publishedAtMs)
    .slice(0, limit);
}

/**
 * Fetches live Open-Meteo campus weather + live PAGASA/PH weather advisories RSS.
 * Uses a 5-minute in-memory cache with force-refresh cooldown for server routes.
 */
export async function fetchLiveUmakWeather(options?: {
  force?: boolean;
}): Promise<UmakWeatherPayload> {
  const now = Date.now();
  const canServeCache =
    cachedWeather !== null &&
    (options?.force ? now - cachedAtMs < FORCE_COOLDOWN_MS : now - cachedAtMs < CACHE_TTL_MS);

  if (canServeCache && cachedWeather) {
    return cachedWeather;
  }

  const [forecastRes, rssRes] = await Promise.all([
    fetch(OPEN_METEO_FORECAST_URL, {
      headers: { Accept: 'application/json', 'User-Agent': 'UMakOne/2.5 (Campus Weather)' },
      signal: AbortSignal.timeout(7000),
    })
      .then(async (r) => (r.ok ? ((await r.json()) as OpenMeteoForecastResponse) : null))
      .catch(() => null),
    fetch(WEATHER_ADVISORY_RSS_URL, {
      headers: { Accept: 'application/rss+xml, text/xml', 'User-Agent': 'UMakOne/2.5' },
      signal: AbortSignal.timeout(7000),
    })
      .then(async (r) => (r.ok ? await r.text() : null))
      .catch(() => null),
  ]);

  const advisories = rssRes ? parseWeatherAdvisoryRss(rssRes, 8) : [];
  const parsed = forecastRes
    ? parseOpenMeteoToUmakWeather(forecastRes, 'open-meteo-live', 'Open-Meteo · Live UMak Weather')
    : null;

  if (parsed) {
    const payload: UmakWeatherPayload = {
      ...parsed,
      advisories: advisories.length > 0 ? advisories : cachedWeather?.advisories ?? [],
      advisoriesUpdatedAt:
        advisories.length > 0
          ? new Date().toISOString()
          : cachedWeather?.advisoriesUpdatedAt ?? null,
    };
    cachedWeather = payload;
    cachedAtMs = now;
    return payload;
  }

  if (cachedWeather) {
    return {
      ...cachedWeather,
      advisories: advisories.length > 0 ? advisories : cachedWeather.advisories,
    };
  }

  throw new Error('Weather feed temporarily unavailable');
}

/**
 * Direct browser fallback using Open-Meteo CORS-enabled JSON API when /api/weather is unreachable.
 */
export async function fetchOpenMeteoBrowserDirect(): Promise<UmakWeatherPayload | null> {
  try {
    const res = await fetch(OPEN_METEO_FORECAST_URL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const raw = (await res.json()) as OpenMeteoForecastResponse;
    return parseOpenMeteoToUmakWeather(
      raw,
      'open-meteo-client',
      'Open-Meteo · Live UMak Weather'
    );
  } catch {
    return null;
  }
}
