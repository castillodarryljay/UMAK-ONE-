import { useCallback, useEffect, useRef, useState } from 'react';
import {
  fetchOpenMeteoBrowserDirect,
  type UmakWeatherPayload,
} from '../lib/umakWeather';

const WEATHER_STORAGE_KEY = 'umak-one-weather-cache-v1';
const AUTO_POLL_MS = 10 * 60 * 1000;
const RESUME_COOLDOWN_MS = 5 * 60 * 1000;

function readCachedWeather(): UmakWeatherPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(WEATHER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UmakWeatherPayload;
    if (!parsed?.current || typeof parsed.current.temperatureC !== 'number') {
      return null;
    }
    return { ...parsed, source: 'cached-fallback' };
  } catch {
    return null;
  }
}

function saveCachedWeather(payload: UmakWeatherPayload): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WEATHER_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export interface UseUmakWeatherResult {
  weather: UmakWeatherPayload | null;
  isLoadingWeather: boolean;
  isRefreshingWeather: boolean;
  weatherError: string | null;
  refreshWeather: (options?: { force?: boolean; silent?: boolean }) => Promise<UmakWeatherPayload | null>;
}

export function useUmakWeather(isOnline: boolean): UseUmakWeatherResult {
  const [weather, setWeather] = useState<UmakWeatherPayload | null>(() => readCachedWeather());
  const [isLoadingWeather, setIsLoadingWeather] = useState<boolean>(() => !readCachedWeather());
  const [isRefreshingWeather, setIsRefreshingWeather] = useState(false);
  const [weatherError, setWeatherError] = useState<string | null>(null);
  const lastFetchedMsRef = useRef<number>(0);
  const weatherRef = useRef<UmakWeatherPayload | null>(weather);
  weatherRef.current = weather;

  const refreshWeather = useCallback(
    async (options?: { force?: boolean; silent?: boolean }): Promise<UmakWeatherPayload | null> => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsLoadingWeather(false);
        return weatherRef.current;
      }

      if (!options?.silent) {
        if (weatherRef.current) {
          setIsRefreshingWeather(true);
        } else {
          setIsLoadingWeather(true);
        }
      }

      try {
        const apiUrl = options?.force ? '/api/weather?force=1' : '/api/weather';
        let nextPayload: UmakWeatherPayload | null = null;

        try {
          const res = await fetch(apiUrl, { cache: 'no-store' });
          const contentType = res.headers.get('content-type') || '';
          if (res.ok && contentType.includes('application/json')) {
            const json = (await res.json()) as UmakWeatherPayload;
            if (json?.current && typeof json.current.temperatureC === 'number') {
              nextPayload = json;
            }
          }
        } catch {
          // fall through to direct Open-Meteo fallback
        }

        if (!nextPayload) {
          const direct = await fetchOpenMeteoBrowserDirect();
          if (direct) {
            nextPayload = {
              ...direct,
              advisories: weatherRef.current?.advisories ?? [],
              advisoriesUpdatedAt: weatherRef.current?.advisoriesUpdatedAt ?? null,
            };
          }
        }

        if (nextPayload) {
          setWeather(nextPayload);
          setWeatherError(null);
          lastFetchedMsRef.current = Date.now();
          saveCachedWeather(nextPayload);
          return nextPayload;
        }

        setWeatherError('Live weather temporarily unavailable');
        return weatherRef.current;
      } finally {
        setIsLoadingWeather(false);
        if (!options?.silent) {
          setIsRefreshingWeather(false);
        }
      }
    },
    []
  );

  // Sync on mount and when coming back online
  useEffect(() => {
    if (!isOnline) {
      setIsLoadingWeather(false);
      return;
    }
    void refreshWeather({ force: false, silent: Boolean(weatherRef.current) });
  }, [isOnline, refreshWeather]);

  // Keep weather live: refresh on foreground resume (5m cooldown) and every 10 minutes
  useEffect(() => {
    if (!isOnline) return;

    const handleResume = () => {
      if (
        document.visibilityState === 'visible' &&
        Date.now() - lastFetchedMsRef.current >= RESUME_COOLDOWN_MS
      ) {
        void refreshWeather({ force: false, silent: true });
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refreshWeather({ force: false, silent: true });
      }
    }, AUTO_POLL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
      window.clearInterval(interval);
    };
  }, [isOnline, refreshWeather]);

  return {
    weather,
    isLoadingWeather,
    isRefreshingWeather,
    weatherError,
    refreshWeather,
  };
}
