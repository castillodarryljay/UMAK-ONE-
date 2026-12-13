import { useEffect, useState } from 'react';
import { getScanToPayStatus, type ScanToPayStatus } from '../lib/umakLogic';

/**
 * Live Philippine Time (UTC+8) Scan to Pay status hook.
 * Updates once per minute so the Open/Closed indicator stays accurate without lag.
 */
export function useScanToPayStatus(): ScanToPayStatus {
  const [status, setStatus] = useState<ScanToPayStatus>(() => getScanToPayStatus());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setStatus(getScanToPayStatus());
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return status;
}
