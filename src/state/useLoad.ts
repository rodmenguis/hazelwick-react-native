import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { friendlyMessage } from '../domain/errors';
import { useApp } from './AppProvider';

export interface Loaded<T> {
  data: T | undefined;
  error: string | undefined;
  loading: boolean;
  refreshing: boolean;
  /** Pull-to-refresh handler. */
  refresh: () => void;
}

/** Loads data whenever the screen gains focus or the app data changes. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []): Loaded<T> {
  const { version, repo } = useApp();
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const seq = useRef(0);

  const run = useCallback(async () => {
    const id = ++seq.current;
    try {
      const out = await fnRef.current();
      if (id !== seq.current) return;
      setData(out);
      setError(undefined);
    } catch (e) {
      if (id !== seq.current) return;
      setError(friendlyMessage(e));
    } finally {
      if (id === seq.current) {
        setLoading(false);
        setRefreshing(false);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version, repo, ...deps]);

  useFocusEffect(
    useCallback(() => {
      void run();
    }, [run]),
  );

  const refresh = useCallback(() => {
    setRefreshing(true);
    void run();
  }, [run]);

  return { data, error, loading, refreshing, refresh };
}
