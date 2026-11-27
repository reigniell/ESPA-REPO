import { useCallback, useEffect, useState } from 'react';

/** Loads data when the component mounts (and when `deps` change), tracking loading and error state. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  // `load` is deliberately not a dependency: callers pass an inline function; `deps` controls reloading.
  const reload = useCallback(() => {
    setError(null);
    load().then(setData, (e: Error) => setError(e.message));
  }, deps);

  useEffect(reload, [reload]);
  return { data, error, reload };
}
