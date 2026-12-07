"use client";

import { useCallback, useEffect, useState } from "react";

// Small fetch-and-poll hook. Keeps the last good data while refetching so the
// page doesn't flash back to a loading state every interval.
export function useApi<T>(url: string | null, refreshMs = 0) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const reload = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;

    fetch(url)
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error ?? res.statusText);
        if (!cancelled) {
          setData(body as T);
          setError(null);
        }
      })
      .catch((e: Error) => !cancelled && setError(e.message));

    const timer = refreshMs ? setTimeout(reload, refreshMs) : undefined;
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [url, refreshMs, tick, reload]);

  return { data, error, loading: !data && !error, reload };
}
