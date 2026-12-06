import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import seedJson from '../data/seed.json';
import { LocalRepository } from '../data/localRepository';
import { RemoteRepository } from '../data/remoteRepository';
import type { Repository, SessionRequest } from '../data/repository';
import {
  asyncStore,
  DEFAULT_DEMO_SETTINGS,
  DEMO_SETTINGS_KEY,
  loadJson,
  loadSession,
  SESSION_KEY,
  type DemoSettings,
  type StoredSession,
} from '../data/storage';
import type { Database } from '../domain/types';

interface AppState {
  ready: boolean;
  repo: Repository;
  session: StoredSession | null;
  demo: DemoSettings;
  /** Bumps after every change so screens reload what they show. */
  version: number;
  bump: () => void;
  signIn: (req: SessionRequest) => Promise<StoredSession>;
  signOut: () => Promise<void>;
  setDemo: (next: DemoSettings) => Promise<void>;
  resetDemo: () => Promise<void>;
}

const Ctx = createContext<AppState | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const localRepo = useRef<LocalRepository | null>(null);
  if (!localRepo.current) {
    localRepo.current = new LocalRepository({ seed: seedJson as unknown as Database, store: asyncStore });
  }
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<StoredSession | null>(null);
  const [demo, setDemoState] = useState<DemoSettings>(DEFAULT_DEMO_SETTINGS);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let live = true;
    (async () => {
      const [s, d] = await Promise.all([loadSession(), loadJson(DEMO_SETTINGS_KEY, DEFAULT_DEMO_SETTINGS)]);
      if (!live) return;
      setSession(s);
      setDemoState(d);
      setReady(true);
    })();
    return () => {
      live = false;
    };
  }, []);

  // The remote repository only exists while "Use server" is on and an address is set.
  const repo = useMemo<Repository>(
    () => (demo.useServer && demo.baseUrl.trim() ? new RemoteRepository({ baseUrl: demo.baseUrl }) : (localRepo.current as LocalRepository)),
    [demo.useServer, demo.baseUrl],
  );

  const bump = useCallback(() => setVersion((v) => v + 1), []);

  const signIn = useCallback(
    async (req: SessionRequest) => {
      const info = await repo.startSession(req);
      const stored: StoredSession =
        info.role === 'customer'
          ? { role: 'customer', memberId: info.member?.id ?? req.memberId, displayName: info.member?.fullName ?? 'Member' }
          : { role: info.role, staffId: info.staff?.id ?? req.staffId, displayName: info.staff?.fullName ?? 'Staff' };
      await asyncStore.setItem(SESSION_KEY, JSON.stringify(stored));
      setSession(stored);
      return stored;
    },
    [repo],
  );

  const signOut = useCallback(async () => {
    await asyncStore.removeItem(SESSION_KEY);
    setSession(null);
  }, []);

  const setDemo = useCallback(
    async (next: DemoSettings) => {
      await asyncStore.setItem(DEMO_SETTINGS_KEY, JSON.stringify(next));
      setDemoState(next);
      // A session made against one data source is not valid against the other.
      if (next.useServer !== demo.useServer || next.baseUrl !== demo.baseUrl) {
        await asyncStore.removeItem(SESSION_KEY);
        setSession(null);
      }
      setVersion((v) => v + 1);
    },
    [demo.useServer, demo.baseUrl],
  );

  const resetDemo = useCallback(async () => {
    await repo.resetDemo();
    await asyncStore.removeItem(SESSION_KEY);
    setSession(null);
    setVersion((v) => v + 1);
  }, [repo]);

  const value = useMemo<AppState>(
    () => ({ ready, repo, session, demo, version, bump, signIn, signOut, setDemo, resetDemo }),
    [ready, repo, session, demo, version, bump, signIn, signOut, setDemo, resetDemo],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useApp(): AppState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useApp must be used inside AppProvider');
  return v;
}
