import type { StoredSession } from '../data/storage';

export function homeFor(session: StoredSession | null): string {
  if (!session) return '/';
  if (session.role === 'customer') return '/card';
  if (session.role === 'staff') return '/till';
  return '/owner/numbers';
}
