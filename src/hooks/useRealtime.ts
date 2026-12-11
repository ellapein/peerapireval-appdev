import { useCallback, useEffect, useState } from 'react';
import { friendlyError } from '../services/authService';

/**
 * Subscribes to a live Supabase subscription (or returns immediately when `subscribe` returns null)
 * and keeps loading, error, and live data state synchronized.
 */
export function useRealtime(subscribe, deps, emptyValue = null) {
  const [data, setData] = useState(emptyValue);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);

    const unsub = subscribe(
      (val) => {
        if (!active) return;
        setData(val);
        setLoading(false);
        setError(null);
        setLastUpdated(new Date());
      },
      (err) => {
        if (!active) return;
        setError(friendlyError(err));
        setLoading(false);
      },
    );

    if (!unsub) {
      setData(emptyValue);
      setLoading(false);
    }

    return () => {
      active = false;
      if (unsub) unsub();
    };
  }, [...deps, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const applyData = useCallback((value) => {
    setData(value);
    setLoading(false);
    setError(null);
    setLastUpdated(new Date());
  }, []);

  return { data, loading, error, lastUpdated, reload, applyData };
}
