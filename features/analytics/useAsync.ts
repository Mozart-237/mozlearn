import { useCallback, useEffect, useState } from 'react';

/** Chargement asynchrone avec états data / échec / rechargement (data === null : chargement en cours). */
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]): { data: T | null; failed: boolean; reload: () => void } {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [tick, setTick] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(fn, deps);
  useEffect(() => {
    let live = true;
    setFailed(false);
    run().then((d) => { if (live) setData(d); }).catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [run, tick]);
  return { data, failed, reload: () => setTick((n) => n + 1) };
}
