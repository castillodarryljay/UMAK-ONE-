import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeSiteStatusTransition,
  inferMaintenanceFromNewsSync,
  parseVerifiedServerHealthPayload,
  type UmakSiteStatusKind,
} from '../lib/umakSiteHealth';

interface UseUmakSiteHealthOptions {
  isOnline: boolean;
  onRecovered: () => Promise<void> | void;
  onToast: (text: string, tone?: 'default' | 'success' | 'info') => void;
  recoveredToastText: string;
  stillMaintenanceToastText: string;
}

const RECOVERY_POLL_INTERVAL_MS = 45 * 1000;
const NORMAL_RECHECK_INTERVAL_MS = 8 * 60 * 1000;

/**
 * Lightweight browser-direct fallback check used ONLY if `/api/status` is unavailable
 * (e.g., static hosting / SPA fallback where `/api/*` returns HTML or 404).
 * Uses `no-cors` so an opaque response proves umak.edu.ph is alive without CORS issues,
 * and cross-checks against a neutral internet endpoint so local Wi-Fi drops never trigger false alarms.
 */
async function probeUmakDirectFromBrowser(): Promise<{
  status: UmakSiteStatusKind;
  reason: string;
}> {
  const probeOpaque = async (url: string, timeoutMs: number): Promise<boolean> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      await fetch(url, {
        method: 'GET',
        mode: 'no-cors',
        cache: 'no-store',
        signal: controller.signal,
      });
      // Reaching here means TCP + TLS + HTTP response succeeded (site is reachable!)
      return true;
    } catch {
      return false;
    } finally {
      window.clearTimeout(timer);
    }
  };

  const umakReachable = await probeOpaque(
    `https://www.umak.edu.ph/favicon.ico?ping=${Date.now()}`,
    6000
  );
  if (umakReachable) {
    return { status: 'online', reason: 'umak.edu.ph is reachable' };
  }

  // Verify the device genuinely has internet access before reporting UMak maintenance
  const internetReachable = await probeOpaque(
    `https://www.gstatic.com/generate_204?ping=${Date.now()}`,
    3500
  );
  if (!internetReachable) {
    return { status: 'online', reason: 'Waiting for stable connection' };
  }

  // Second confirmation check to prevent 1-second transient hiccups from showing maintenance
  const retryUmakReachable = await probeOpaque(
    `https://www.umak.edu.ph/?ping=${Date.now()}`,
    6000
  );
  if (retryUmakReachable) {
    return { status: 'online', reason: 'umak.edu.ph is reachable' };
  }

  return { status: 'maintenance', reason: 'umak.edu.ph is currently unreachable' };
}

export function useUmakSiteHealth({
  isOnline,
  onRecovered,
  onToast,
  recoveredToastText,
  stillMaintenanceToastText,
}: UseUmakSiteHealthOptions) {
  const [siteStatus, setSiteStatus] = useState<UmakSiteStatusKind>('online');
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [reason, setReason] = useState<string>('');
  const [isChecking, setIsChecking] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [formsRefreshVersion, setFormsRefreshVersion] = useState(0);

  const statusRef = useRef<UmakSiteStatusKind>('online');
  const inFlightRef = useRef(false);
  const onRecoveredRef = useRef(onRecovered);
  const onToastRef = useRef(onToast);

  onRecoveredRef.current = onRecovered;
  onToastRef.current = onToast;

  const applyStatus = useCallback(
    async (
      nextStatus: UmakSiteStatusKind,
      nextReason: string,
      options?: { isManualRetry?: boolean; checkedAt?: string }
    ) => {
      const prevStatus = statusRef.current;
      const transition = computeSiteStatusTransition(prevStatus, nextStatus);

      statusRef.current = nextStatus;
      setSiteStatus(nextStatus);
      setReason(nextReason);
      setLastCheckedAt(options?.checkedAt || new Date().toISOString());

      if (transition.didEnterMaintenance) {
        setBannerDismissed(false);
      }

      if (transition.didRecover) {
        setBannerDismissed(false);
        setFormsRefreshVersion((v) => v + 1);
        await onRecoveredRef.current();
        onToastRef.current(recoveredToastText, 'success');
        return;
      }

      if (options?.isManualRetry) {
        if (nextStatus === 'maintenance') {
          setBannerDismissed(false);
          onToastRef.current(stillMaintenanceToastText, 'info');
        } else {
          setFormsRefreshVersion((v) => v + 1);
          await onRecoveredRef.current();
          onToastRef.current(recoveredToastText, 'success');
        }
      }
    },
    [recoveredToastText, stillMaintenanceToastText]
  );

  const checkHealth = useCallback(
    async (options?: { force?: boolean; isManualRetry?: boolean }) => {
      if (!isOnline || inFlightRef.current) return;
      inFlightRef.current = true;
      if (options?.isManualRetry) {
        setIsChecking(true);
      }

      try {
        const url = options?.force ? '/api/status?force=1' : '/api/status';
        const res = await fetch(url, { cache: 'no-store' });
        const contentType = res.headers.get('content-type') || '';

        // Only trust /api/status if it returns a genuine verified JSON health payload
        if (res.ok && contentType.includes('application/json')) {
          const rawJson: unknown = await res.json().catch(() => null);
          const verified = parseVerifiedServerHealthPayload(rawJson);
          if (verified) {
            const effectiveStatus: UmakSiteStatusKind =
              verified.status === 'maintenance' && verified.confirmedOutage
                ? 'maintenance'
                : 'online';
            await applyStatus(effectiveStatus, verified.reason, {
              isManualRetry: options?.isManualRetry,
              checkedAt: verified.checkedAt,
            });
            return;
          }
        }

        // Fallback for static/preview hosting where /api/status isn't mounted (returns 404 or index.html):
        // Never blindly report maintenance! Probe umak.edu.ph directly from the browser instead.
        const direct = await probeUmakDirectFromBrowser();
        await applyStatus(direct.status, direct.reason, {
          isManualRetry: options?.isManualRetry,
        });
      } catch {
        // Network error talking to our own /api/status — run direct browser probe instead of crying wolf
        const direct = await probeUmakDirectFromBrowser();
        await applyStatus(direct.status, direct.reason, {
          isManualRetry: options?.isManualRetry,
        });
      } finally {
        inFlightRef.current = false;
        if (options?.isManualRetry) {
          window.setTimeout(() => setIsChecking(false), 260);
        }
      }
    },
    [applyStatus, isOnline]
  );

  // Called whenever /api/news finishes: recovers immediately on live UMak data,
  // but never triggers false maintenance alarms from /api/news errors or fallback caches
  const reportNewsSyncOutcome = useCallback(
    (
      payload: {
        source?: string;
        websiteStatus?: UmakSiteStatusKind;
        confirmedMaintenance?: boolean;
        liveCount?: number;
        updatedAt?: string;
      } | null,
      httpOk: boolean
    ) => {
      if (!isOnline) return;
      const inferred = inferMaintenanceFromNewsSync(payload, httpOk);
      if (!inferred) return;

      const reasonText =
        inferred === 'maintenance'
          ? 'umak.edu.ph announcements feed is temporarily unreachable'
          : 'umak.edu.ph is online';
      void applyStatus(inferred, reasonText, { checkedAt: payload?.updatedAt });
    },
    [applyStatus, isOnline]
  );

  // Initial quiet check on mount & whenever device reconnects
  useEffect(() => {
    if (!isOnline) return;
    void checkHealth({ force: false, isManualRetry: false });
  }, [isOnline, checkHealth]);

  // Auto-recovery quiet background polling when under maintenance (45s),
  // plus gentle periodic check when online (8m) and instant re-check on tab focus
  useEffect(() => {
    if (!isOnline) return;

    const intervalMs =
      siteStatus === 'maintenance' ? RECOVERY_POLL_INTERVAL_MS : NORMAL_RECHECK_INTERVAL_MS;

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkHealth({ force: siteStatus === 'maintenance', isManualRetry: false });
      }
    }, intervalMs);

    const handleResume = () => {
      if (document.visibilityState === 'visible' && statusRef.current === 'maintenance') {
        void checkHealth({ force: true, isManualRetry: false });
      }
    };

    document.addEventListener('visibilitychange', handleResume);
    window.addEventListener('focus', handleResume);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleResume);
      window.removeEventListener('focus', handleResume);
    };
  }, [isOnline, siteStatus, checkHealth]);

  const retryNow = useCallback(async () => {
    await checkHealth({ force: true, isManualRetry: true });
  }, [checkHealth]);

  return {
    siteStatus,
    isMaintenance: isOnline && siteStatus === 'maintenance',
    lastCheckedAt,
    reason,
    isChecking,
    bannerDismissed,
    dismissBanner: () => setBannerDismissed(true),
    formsRefreshVersion,
    retryNow,
    reportNewsSyncOutcome,
  };
}
