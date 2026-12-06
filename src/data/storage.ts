import AsyncStorage from '@react-native-async-storage/async-storage';
import type { KeyValueStore } from './localRepository';

export const asyncStore: KeyValueStore = {
  getItem: (k) => AsyncStorage.getItem(k),
  setItem: (k, v) => AsyncStorage.setItem(k, v),
  removeItem: (k) => AsyncStorage.removeItem(k),
};

export const SESSION_KEY = 'hpr.session.v1';
export const DEMO_SETTINGS_KEY = 'hpr.demo-settings.v1';

export interface StoredSession {
  role: 'customer' | 'staff' | 'owner';
  memberId?: string;
  staffId?: string;
  displayName: string;
}

export interface DemoSettings {
  useServer: boolean;
  baseUrl: string;
}

export const DEFAULT_DEMO_SETTINGS: DemoSettings = { useServer: false, baseUrl: '' };

export async function loadJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await asyncStore.getItem(key);
    return raw ? ({ ...fallback, ...JSON.parse(raw) } as T) : fallback;
  } catch {
    return fallback;
  }
}

export async function loadSession(): Promise<StoredSession | null> {
  try {
    const raw = await asyncStore.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}
