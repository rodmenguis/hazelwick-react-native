import type { Database } from './types';
import { SHOP_TZ, daysInMonth, shiftZonedDays, zonedDayDiff, zonedParts } from './time';

function shiftIso(iso: string | null, deltaMs: number): string | null {
  if (iso === null) return null;
  return new Date(new Date(iso).getTime() + deltaMs).toISOString();
}

/**
 * Special windows move by whole shop-local days, keeping their wall-clock times (a 3 PM
 * special still opens at 3 PM Chicago time). A raw millisecond shift would leave them at an
 * arbitrary minute, which showed as an end time that disagreed with the device clock.
 */
function shiftWallClock(iso: string | null, days: number, tz: string): string | null {
  if (iso === null) return null;
  return shiftZonedDays(new Date(iso), days, tz).toISOString();
}

/** Replace the month of a YYYY-MM-DD date of birth, clamping the day to the month length. */
export function withBirthMonth(dateOfBirth: string, month: number): string {
  const [y, , d] = dateOfBirth.split('-').map((n) => parseInt(n, 10));
  const day = Math.min(d, daysInMonth(y, month));
  return `${String(y).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Builds a fresh working database from the bundled seed.
 * 1. Every timestamp moves by (now minus meta.anchor), so specials stay live.
 * 2. Members flagged birthdayThisMonth get the current month (in the shop timezone) in their date of birth.
 */
export function prepareSeed(seed: Database, now: Date): Database {
  const delta = now.getTime() - new Date(seed.meta.anchor).getTime();
  const tz = seed.meta.timezone || SHOP_TZ;
  const month = zonedParts(now, tz).month;
  const days = zonedDayDiff(now, new Date(seed.meta.anchor), tz);
  const clone: Database = JSON.parse(JSON.stringify(seed));
  clone.meta.anchor = now.toISOString();

  for (const s of clone.staff) {
    s.createdAt = shiftIso(s.createdAt, delta) as string;
    s.revokedAt = shiftIso(s.revokedAt, delta);
  }
  for (const m of clone.members) {
    m.createdAt = shiftIso(m.createdAt, delta) as string;
    m.deletedAt = shiftIso(m.deletedAt, delta);
    if (m.birthdayThisMonth) m.dateOfBirth = withBirthMonth(m.dateOfBirth, month);
  }
  for (const s of clone.specials) {
    s.createdAt = shiftIso(s.createdAt, delta) as string;
    s.startsAt = shiftWallClock(s.startsAt, days, tz);
    s.endsAt = shiftWallClock(s.endsAt, days, tz);
  }
  for (const c of clone.codes) {
    c.createdAt = shiftIso(c.createdAt, delta) as string;
    c.redeemedAt = shiftIso(c.redeemedAt, delta);
  }
  for (const e of clone.stampEvents) {
    e.createdAt = shiftIso(e.createdAt, delta) as string;
  }
  return clone;
}
