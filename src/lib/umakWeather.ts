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
  source:
    | 'open-meteo-live'
    | 'met-no-live'
    | 'wttr-live'
    | 'open-meteo-client'
    | 'cached-fallback';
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

export interface MetNoCompactResponse {
  properties?: {
    meta?: {
      updated_at?: string;
    };
    timeseries?: Array<{
      time?: string;
      data?: {
        instant?: {
          details?: {
            air_temperature?: number;
            relative_humidity?: number;
            cloud_area_fraction?: number;
            wind_speed?: number;
            wind_speed_of_gust?: number;
          };
        };
        next_1_hours?: {
          summary?: { symbol_code?: string };
          details?: { precipitation_amount?: number };
        };
        next_6_hours?: {
          summary?: { symbol_code?: string };
          details?: { precipitation_amount?: number };
        };
      };
    }>;
  };
}

export interface WttrJsonResponse {
  current_condition?: Array<{
    temp_C?: string;
    FeelsLikeC?: string;
    humidity?: string;
    precipMM?: string;
    cloudcover?: string;
    windspeedKmph?: string;
    weatherCode?: string;
    uvIndex?: string;
  }>;
  weather?: Array<{
    date?: string;
    maxtempC?: string;
    mintempC?: string;
    uvIndex?: string;
    hourly?: Array<{
      time?: string;
      tempC?: string;
      FeelsLikeC?: string;
      precipMM?: string;
      chanceofrain?: string;
      weatherCode?: string;
      windspeedKmph?: string;
      WindGustKmph?: string;
    }>;
  }>;
}

export const OPEN_METEO_FORECAST_URL =
  `https://api.open-meteo.com/v1/forecast?latitude=${UMAK_COORDINATES.latitude}&longitude=${UMAK_COORDINATES.longitude}` +
  '&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,rain,weather_code,cloud_cover,wind_speed_10m,wind_gusts_10m,is_day' +
  '&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code' +
  '&daily=weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,precipitation_probability_max,precipitation_sum,uv_index_max,wind_speed_10m_max' +
  '&timezone=Asia%2FManila&forecast_days=5';

export const MET_NO_FORECAST_URL =
  `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${UMAK_COORDINATES.latitude}&lon=${UMAK_COORDINATES.longitude}`;

export const WTTR_FORECAST_URL =
  `https://wttr.in/${UMAK_COORDINATES.latitude},${UMAK_COORDINATES.longitude}?format=j1`;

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

/**
 * Computes apparent temperature / Heat Index in Celsius using NOAA/PAGASA Steadman + Rothfusz regression.
 */
export function computeHeatIndexC(tempC: number, humidityPct: number): number {
  if (!Number.isFinite(tempC)) return 0;
  const rh = Math.max(0, Math.min(100, Number.isFinite(humidityPct) ? humidityPct : 65));
  const tempF = (tempC * 9) / 5 + 32;
  const steadmanF = 0.5 * (tempF + 61.0 + (tempF - 68.0) * 1.2 + rh * 0.094);
  if ((steadmanF + tempF) / 2 < 80) {
    return round1(((steadmanF - 32) * 5) / 9, tempC);
  }
  let hiF =
    -42.379 +
    2.04901523 * tempF +
    10.14333127 * rh -
    0.22475541 * tempF * rh -
    0.00683783 * tempF * tempF -
    0.05481717 * rh * rh +
    0.00122874 * tempF * tempF * rh +
    0.00085282 * tempF * rh * rh -
    0.00000199 * tempF * tempF * rh * rh;

  if (rh < 13 && tempF >= 80 && tempF <= 112) {
    hiF -= ((13 - rh) / 4) * Math.sqrt((17 - Math.abs(tempF - 95)) / 17);
  } else if (rh > 85 && tempF >= 80 && tempF <= 87) {
    hiF += ((rh - 85) / 10) * ((87 - tempF) / 5);
  }
  return round1(((hiF - 32) * 5) / 9, tempC);
}

export function toManilaIsoLocal(dateInput: string | number | Date): string {
  const dt = new Date(dateInput);
  if (Number.isNaN(dt.getTime())) {
    return toManilaIsoLocal(Date.now());
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Manila',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(dt);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '00';
  const rawHour = get('hour');
  const hour = rawHour === '24' ? '00' : rawHour;
  return `${get('year')}-${get('month')}-${get('day')}T${hour}:${get('minute')}`;
}

function getManilaHourNumber(isoLocal: string): number {
  const match = isoLocal.match(/T(\d{2}):/);
  const h = Number(match?.[1] ?? 12);
  return Number.isFinite(h) ? h : 12;
}

export function mapMetNoSymbolToWmo(symbolCode?: string | null, precipMm = 0): number {
  const sym = (symbolCode ?? '').toLowerCase().replace(/_(day|night|polartwilight)$/, '');
  if (sym.includes('thunder')) {
    return sym.includes('heavy') ? 96 : 95;
  }
  if (sym.includes('heavyrain')) {
    return sym.includes('shower') ? 82 : 65;
  }
  if (sym.includes('rain')) {
    if (sym.includes('light')) {
      return sym.includes('shower') ? 80 : 61;
    }
    return sym.includes('shower') ? 81 : 63;
  }
  if (sym === 'fog') return 45;
  if (sym === 'cloudy') return 3;
  if (sym === 'partlycloudy') return 2;
  if (sym === 'fair') return 1;
  if (sym === 'clearsky') return precipMm >= 0.5 ? 61 : 0;
  if (precipMm >= 7.5) return 65;
  if (precipMm >= 2) return 63;
  if (precipMm > 0.2) return 61;
  return 2;
}

function estimateMetNoPrecipProb(
  symbolCode: string | undefined,
  precipMm: number,
  cloudCoverPct: number
): number {
  const sym = (symbolCode ?? '').toLowerCase();
  if (sym.includes('thunder')) return Math.max(70, Math.min(95, Math.round(60 + precipMm * 10)));
  if (sym.includes('heavyrain') || precipMm >= 4) return 85;
  if (sym.includes('rain') || precipMm >= 0.5) {
    return Math.max(55, Math.min(85, Math.round(45 + precipMm * 14)));
  }
  if (precipMm > 0.1) return 45;
  if (sym.includes('showers')) return 35;
  return Math.max(5, Math.min(25, Math.round(cloudCoverPct * 0.22)));
}

function pickRepresentativeWmoCode(codes: number[]): number {
  if (codes.length === 0) return 2;
  const priority = [96, 95, 82, 65, 81, 63, 80, 61, 55, 53, 51, 45, 3, 2, 1, 0];
  for (const code of priority) {
    if (codes.includes(code)) return code;
  }
  return codes[0];
}

export function parseMetNoToUmakWeather(
  raw: MetNoCompactResponse,
  source: UmakWeatherPayload['source'] = 'met-no-live',
  sourceLabel = 'MET Norway · Live UMak Weather',
  nowMs = Date.now()
): UmakWeatherPayload | null {
  const series = raw?.properties?.timeseries;
  if (!Array.isArray(series) || series.length === 0) return null;

  const normalized = series
    .map((entry) => {
      const utcMs = entry.time ? Date.parse(entry.time) : Number.NaN;
      const details = entry.data?.instant?.details;
      if (!Number.isFinite(utcMs) || typeof details?.air_temperature !== 'number') return null;
      const localIso = toManilaIsoLocal(utcMs);
      const next1h = entry.data?.next_1_hours;
      const next6h = entry.data?.next_6_hours;
      const symbolCode = next1h?.summary?.symbol_code ?? next6h?.summary?.symbol_code;
      const precipMm = round1(
        next1h?.details?.precipitation_amount ??
          (typeof next6h?.details?.precipitation_amount === 'number'
            ? next6h.details.precipitation_amount / 6
            : 0),
        0
      );
      const tempC = round1(details.air_temperature);
      const humidityPct = round0(details.relative_humidity, 70);
      const cloudCoverPct = round0(details.cloud_area_fraction, 30);
      const windSpeedKmh = round1((details.wind_speed ?? 0) * 3.6, 0);
      const windGustsKmh = round1(
        (details.wind_speed_of_gust ?? (details.wind_speed ?? 0) * 1.45) * 3.6,
        windSpeedKmh
      );
      const wmoCode = mapMetNoSymbolToWmo(symbolCode, precipMm);
      const precipProbPct = estimateMetNoPrecipProb(symbolCode, precipMm, cloudCoverPct);
      return {
        utcMs,
        localIso,
        date: localIso.slice(0, 10),
        hourNum: getManilaHourNumber(localIso),
        tempC,
        heatIndexC: computeHeatIndexC(tempC, humidityPct),
        humidityPct,
        cloudCoverPct,
        windSpeedKmh,
        windGustsKmh,
        precipMm,
        precipProbPct,
        wmoCode,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (normalized.length === 0) return null;

  // Pick closest reading to nowMs (preferring latest reading <= nowMs + 45m)
  let currentIdx = normalized.findIndex((item) => item.utcMs >= nowMs - 45 * 60 * 1000);
  if (currentIdx < 0) currentIdx = 0;
  const cur = normalized[currentIdx];
  const isDay = cur.hourNum >= 6 && cur.hourNum < 18;
  const curDesc = describeWmoWeatherCode(cur.wmoCode, isDay);

  const current: WeatherCurrentSnapshot = {
    time: cur.localIso,
    temperatureC: cur.tempC,
    heatIndexC: cur.heatIndexC,
    humidityPct: cur.humidityPct,
    precipitationMm: cur.precipMm,
    rainMm: cur.precipMm,
    weatherCode: cur.wmoCode,
    conditionLabel: curDesc.label,
    conditionLabelFil: curDesc.labelFil,
    iconKind: curDesc.iconKind,
    cloudCoverPct: cur.cloudCoverPct,
    windSpeedKmh: cur.windSpeedKmh,
    windGustsKmh: cur.windGustsKmh,
    isDay,
  };

  const hourly: WeatherHourlyPoint[] = normalized
    .slice(currentIdx, currentIdx + 12)
    .map((pt, offset) => {
      const ptIsDay = pt.hourNum >= 6 && pt.hourNum < 18;
      const desc = describeWmoWeatherCode(pt.wmoCode, ptIsDay);
      return {
        time: pt.localIso,
        hourLabel: offset === 0 ? 'Now' : formatManilaHourLabel(pt.localIso),
        temperatureC: pt.tempC,
        heatIndexC: pt.heatIndexC,
        precipitationProbPct: pt.precipProbPct,
        precipitationMm: pt.precipMm,
        weatherCode: pt.wmoCode,
        conditionLabel: desc.label,
        iconKind: desc.iconKind,
      };
    });

  const byDate = new Map<string, typeof normalized>();
  for (const pt of normalized.slice(currentIdx)) {
    const arr = byDate.get(pt.date);
    if (arr) {
      arr.push(pt);
    } else {
      byDate.set(pt.date, [pt]);
    }
  }

  const daily: WeatherDailyPoint[] = Array.from(byDate.entries())
    .slice(0, 5)
    .map(([date, pts], idx) => {
      const daytimePts = pts.filter((p) => p.hourNum >= 9 && p.hourNum <= 16);
      const uvSamples = daytimePts.length > 0 ? daytimePts : pts;
      const minCloud = Math.min(...uvSamples.map((p) => p.cloudCoverPct));
      const uvEstimate = round1(Math.max(2, (1 - minCloud / 145) * 10), 6);
      const code = pickRepresentativeWmoCode(pts.map((p) => p.wmoCode));
      const desc = describeWmoWeatherCode(code, true);
      return {
        date,
        dayLabel: formatManilaDayLabel(date, idx),
        weatherCode: code,
        conditionLabel: desc.label,
        iconKind: desc.iconKind,
        tempMaxC: round1(Math.max(...pts.map((p) => p.tempC)), current.temperatureC),
        tempMinC: round1(Math.min(...pts.map((p) => p.tempC)), current.temperatureC),
        heatIndexMaxC: round1(Math.max(...pts.map((p) => p.heatIndexC)), current.heatIndexC),
        precipitationProbMaxPct: Math.max(...pts.map((p) => p.precipProbPct)),
        precipitationSumMm: round1(
          pts.reduce((sum, p) => sum + p.precipMm, 0),
          0
        ),
        uvIndexMax: uvEstimate,
        windSpeedMaxKmh: round1(Math.max(...pts.map((p) => p.windSpeedKmh)), 0),
      };
    });

  const advisory = buildActiveWeatherAdvisory(current, hourly);

  return {
    updatedAt: new Date(nowMs).toISOString(),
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

export function mapWttrCodeToWmo(codeStr?: string | number | null): number {
  const code = Number(codeStr);
  if (code === 113) return 0;
  if (code === 116) return 2;
  if (code === 119 || code === 122) return 3;
  if (code === 143 || code === 248 || code === 260) return 45;
  if (code === 263 || code === 266) return 51;
  if (code === 176 || code === 293 || code === 296 || code === 353) return 61;
  if (code === 299 || code === 302 || code === 356) return 63;
  if (code === 305 || code === 308 || code === 359) return 65;
  if (code === 200 || code === 386 || code === 389 || code === 392 || code === 395) return 95;
  return 2;
}

export function parseWttrToUmakWeather(
  raw: WttrJsonResponse,
  source: UmakWeatherPayload['source'] = 'wttr-live',
  sourceLabel = 'wttr.in · Live UMak Weather',
  nowMs = Date.now()
): UmakWeatherPayload | null {
  const cc = raw?.current_condition?.[0];
  if (!cc || cc.temp_C === undefined) return null;

  const localNow = toManilaIsoLocal(nowMs);
  const currentHour = getManilaHourNumber(localNow);
  const isDay = currentHour >= 6 && currentHour < 18;
  const tempC = round1(cc.temp_C);
  const humidityPct = round0(cc.humidity, 70);
  const heatIndexC = round1(
    cc.FeelsLikeC ?? computeHeatIndexC(tempC, humidityPct),
    computeHeatIndexC(tempC, humidityPct)
  );
  const wmoCode = mapWttrCodeToWmo(cc.weatherCode);
  const desc = describeWmoWeatherCode(wmoCode, isDay);
  const precipMm = round1(cc.precipMM, 0);
  const windSpeedKmh = round1(cc.windspeedKmph, 0);

  const current: WeatherCurrentSnapshot = {
    time: localNow,
    temperatureC: tempC,
    heatIndexC,
    humidityPct,
    precipitationMm: precipMm,
    rainMm: precipMm,
    weatherCode: wmoCode,
    conditionLabel: desc.label,
    conditionLabelFil: desc.labelFil,
    iconKind: desc.iconKind,
    cloudCoverPct: round0(cc.cloudcover, 30),
    windSpeedKmh,
    windGustsKmh: round1(windSpeedKmh * 1.4, windSpeedKmh),
    isDay,
  };

  const days = Array.isArray(raw.weather) ? raw.weather : [];
  const flatHourly: Array<{
    time: string;
    tempC: number;
    heatIndexC: number;
    precipProbPct: number;
    precipMm: number;
    wmoCode: number;
  }> = [];

  for (const day of days) {
    if (!day?.date || !Array.isArray(day.hourly)) continue;
    for (const slot of day.hourly) {
      const slotNum = Number(slot.time ?? 0);
      const hh = String(Math.floor(slotNum / 100)).padStart(2, '0');
      const timeIso = `${day.date}T${hh}:00`;
      const slotTemp = round1(slot.tempC, tempC);
      flatHourly.push({
        time: timeIso,
        tempC: slotTemp,
        heatIndexC: round1(slot.FeelsLikeC, slotTemp),
        precipProbPct: round0(slot.chanceofrain, 10),
        precipMm: round1(slot.precipMM, 0),
        wmoCode: mapWttrCodeToWmo(slot.weatherCode),
      });
    }
  }

  const currentPrefix = localNow.slice(0, 13);
  let startIdx = flatHourly.findIndex((h) => h.time.slice(0, 13) >= currentPrefix);
  if (startIdx < 0) startIdx = 0;

  const hourly: WeatherHourlyPoint[] = flatHourly
    .slice(startIdx, startIdx + 12)
    .map((pt, offset) => {
      const hourNum = getManilaHourNumber(pt.time);
      const ptDesc = describeWmoWeatherCode(pt.wmoCode, hourNum >= 6 && hourNum < 18);
      return {
        time: pt.time,
        hourLabel: offset === 0 ? 'Now' : formatManilaHourLabel(pt.time),
        temperatureC: pt.tempC,
        heatIndexC: pt.heatIndexC,
        precipitationProbPct: pt.precipProbPct,
        precipitationMm: pt.precipMm,
        weatherCode: pt.wmoCode,
        conditionLabel: ptDesc.label,
        iconKind: ptDesc.iconKind,
      };
    });

  const daily: WeatherDailyPoint[] = days.slice(0, 5).map((day, idx) => {
    const slots = Array.isArray(day.hourly) ? day.hourly : [];
    const code = pickRepresentativeWmoCode(slots.map((s) => mapWttrCodeToWmo(s.weatherCode)));
    const dDesc = describeWmoWeatherCode(code, true);
    return {
      date: day.date ?? localNow.slice(0, 10),
      dayLabel: formatManilaDayLabel(day.date ?? localNow.slice(0, 10), idx),
      weatherCode: code,
      conditionLabel: dDesc.label,
      iconKind: dDesc.iconKind,
      tempMaxC: round1(day.maxtempC, tempC),
      tempMinC: round1(day.mintempC, tempC),
      heatIndexMaxC: round1(
        Math.max(...slots.map((s) => Number(s.FeelsLikeC ?? tempC)), tempC),
        heatIndexC
      ),
      precipitationProbMaxPct: round0(
        Math.max(...slots.map((s) => Number(s.chanceofrain ?? 0)), 0),
        0
      ),
      precipitationSumMm: round1(
        slots.reduce((sum, s) => sum + Number(s.precipMM ?? 0), 0),
        0
      ),
      uvIndexMax: round1(day.uvIndex ?? cc.uvIndex, 6),
      windSpeedMaxKmh: round1(
        Math.max(...slots.map((s) => Number(s.windspeedKmph ?? windSpeedKmh)), windSpeedKmh),
        windSpeedKmh
      ),
    };
  });

  const advisory = buildActiveWeatherAdvisory(current, hourly);

  return {
    updatedAt: new Date(nowMs).toISOString(),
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

export function classifyAdvisorySeverity(title: string): WeatherSeverity {
  const lower = title.toLowerCase();
  if (
    /\b(signal no\.?\s*[2345]|extreme danger|super typhoon|red rainfall|walang pasok|class suspension|classes suspended|danger.? level|suspend(?:ed|s)?\s+(?:classes|in-person))\b/.test(
      lower
    )
  ) {
    return 'danger';
  }
  if (
    /\b(signal no\.?\s*1|orange rainfall|extreme caution|heavy rains?|heavy rainfall|thunderstorm warning|severe thunderstorm|intense rain|torrential|flood(?:s|ing)?|storms?|typhoons?|cyclones?|tropical depression|lpa|low pressure area|gale warning)\b/.test(
      lower
    )
  ) {
    return 'warning';
  }
  if (
    /\b(fair weather|generally fair|sunny skies|no rain|amihan weakens)\b/.test(lower) &&
    !/\b(rains?|rainshowers?|showers?|rainfall|thunderstorms?|heat index|el ni[nñ]o|advisory|caution|rough seas)\b/.test(
      lower
    )
  ) {
    return 'normal';
  }
  if (
    /\b(yellow rainfall|heat index|rains?|rainshowers?|showers?|rainfall|thunderstorms?|advisory|caution|monsoon|habagat|amihan|easterlies|rough seas|el ni[nñ]o)\b/.test(
      lower
    )
  ) {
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
      !/\b(pagasa|weather|rains?|rainshowers?|rainfall|thunderstorms?|typhoons?|cyclones?|lpa|heat\s*index|walang\s*pasok|suspend|suspension|monsoon|habagat|amihan|flood|forecast)\b/i.test(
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
 * Fetches live UMak campus weather across resilient upstream providers
 * (Open-Meteo -> MET Norway -> wttr.in) + live PAGASA/PH weather advisories RSS.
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

  const [openMeteoRes, rssRes] = await Promise.all([
    fetch(OPEN_METEO_FORECAST_URL, {
      headers: { Accept: 'application/json', 'User-Agent': 'UMakOne/2.6 (Campus Weather)' },
      signal: AbortSignal.timeout(5500),
    })
      .then(async (r) => (r.ok ? ((await r.json()) as OpenMeteoForecastResponse) : null))
      .catch(() => null),
    fetch(WEATHER_ADVISORY_RSS_URL, {
      headers: { Accept: 'application/rss+xml, text/xml', 'User-Agent': 'UMakOne/2.6' },
      signal: AbortSignal.timeout(6500),
    })
      .then(async (r) => (r.ok ? await r.text() : null))
      .catch(() => null),
  ]);

  const advisories = rssRes ? parseWeatherAdvisoryRss(rssRes, 8) : [];

  let parsed: UmakWeatherPayload | null = openMeteoRes
    ? parseOpenMeteoToUmakWeather(
        openMeteoRes,
        'open-meteo-live',
        'Open-Meteo · Live UMak Weather'
      )
    : null;

  if (!parsed) {
    const metNoRes = await fetch(MET_NO_FORECAST_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'UMakOneCampusApp/2.6 (https://umakone.vercel.app)',
      },
      signal: AbortSignal.timeout(6500),
    })
      .then(async (r) => (r.ok ? ((await r.json()) as MetNoCompactResponse) : null))
      .catch(() => null);

    if (metNoRes) {
      parsed = parseMetNoToUmakWeather(
        metNoRes,
        'met-no-live',
        'MET Norway · Live UMak Weather'
      );
    }
  }

  if (!parsed) {
    const wttrRes = await fetch(WTTR_FORECAST_URL, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'UMakOneCampusApp/2.6 (https://umakone.vercel.app)',
      },
      signal: AbortSignal.timeout(6500),
    })
      .then(async (r) => (r.ok ? ((await r.json()) as WttrJsonResponse) : null))
      .catch(() => null);

    if (wttrRes) {
      parsed = parseWttrToUmakWeather(wttrRes, 'wttr-live', 'wttr.in · Live UMak Weather');
    }
  }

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
      source: 'cached-fallback',
      advisories: advisories.length > 0 ? advisories : cachedWeather.advisories,
      advisoriesUpdatedAt:
        advisories.length > 0
          ? new Date().toISOString()
          : cachedWeather.advisoriesUpdatedAt,
    };
  }

  throw new Error('Weather feed temporarily unavailable');
}

/**
 * Direct browser fallback when /api/weather is unreachable.
 * Tries Open-Meteo CORS API first, then wttr.in JSON API.
 */
export async function fetchOpenMeteoBrowserDirect(): Promise<UmakWeatherPayload | null> {
  try {
    const res = await fetch(OPEN_METEO_FORECAST_URL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (res.ok) {
      const raw = (await res.json()) as OpenMeteoForecastResponse;
      const parsed = parseOpenMeteoToUmakWeather(
        raw,
        'open-meteo-client',
        'Open-Meteo · Live UMak Weather'
      );
      if (parsed) return parsed;
    }
  } catch {
    // fall through to wttr.in browser direct
  }

  try {
    const wttrRes = await fetch(WTTR_FORECAST_URL, {
      cache: 'no-store',
      signal: AbortSignal.timeout(6000),
    });
    if (!wttrRes.ok) return null;
    const raw = (await wttrRes.json()) as WttrJsonResponse;
    return parseWttrToUmakWeather(raw, 'wttr-live', 'wttr.in · Live UMak Weather');
  } catch {
    return null;
  }
}
