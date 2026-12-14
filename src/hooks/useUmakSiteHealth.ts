import { useCallback, useEffect, useRef, useState } from 'react';
import {
  computeSiteStatusTransition,
  inferMaintenanceFromNewsSync,
  type UmakSiteHealthSnapshot,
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
        if (!res.ok) {
          await applyStatus('maintenance', `Health check returned HTTP ${res.status}`, {
            isManualRetry: options?.isManualRetry,
          });
          return;
        }
        const data = (await res.json()) as Partial<UmakSiteHealthSnapshot>;
        const resolvedStatus: UmakSiteStatusKind =
          data.status === 'maintenance' || data.status === 'degraded' || data.status === 'online'
            ? data.status
            : 'online';

        await applyStatus(resolvedStatus, data.reason || '', {
          isManualRetry: options?.isManualRetry,
          checkedAt: data.checkedAt,
        });
      } catch {
        // Network/timeout on health check while browser says online -> treat as maintenance
        await applyStatus('maintenance', 'umak.edu.ph timed out while responding', {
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

  // Called whenever /api/news finishes so news outages immediately reflect in siteStatus
  const reportNewsSyncOutcome = useCallback(
    (
      payload: {
        source?: string;
        websiteStatus?: UmakSiteStatusKind;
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
