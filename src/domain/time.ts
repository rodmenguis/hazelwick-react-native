export const SHOP_TZ = 'America/Chicago';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface Parts {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  weekday: number; // 0 = Sunday
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      hourCycle: 'h23',
    });
    formatters.set(tz, f);
  }
  return f;
}

/** Wall-clock parts of an instant in the given time zone. */
export function zonedParts(date: Date, tz: string = SHOP_TZ): Parts {
  const out: Record<string, number> = {};
  for (const p of formatterFor(tz).formatToParts(date)) {
    if (p.type !== 'literal') out[p.type] = parseInt(p.value, 10);
  }
  const hour = (out.hour ?? 0) % 24;
  const weekday = new Date(Date.UTC(out.year, out.month - 1, out.day)).getUTCDay();
  return { year: out.year, month: out.month, day: out.day, hour, minute: out.minute ?? 0, weekday };
}

function offsetMs(date: Date, tz: string): number {
  const p = zonedParts(date, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, 0);
  const trimmed = Math.floor(date.getTime() / 60000) * 60000;
  return asUtc - trimmed;
}

/** The instant of local midnight (in tz) on the day containing `date`. */
export function startOfZonedDay(date: Date, tz: string = SHOP_TZ): Date {
  const p = zonedParts(date, tz);
  const guessUtc = Date.UTC(p.year, p.month - 1, p.day, 0, 0, 0);
  let result = guessUtc - offsetMs(new Date(guessUtc), tz);
  // One correction pass covers the day of a daylight saving change.
  result = guessUtc - offsetMs(new Date(result), tz);
  return new Date(result);
}

/** Whole calendar days between the local dates of two instants in tz (later minus earlier). */
export function zonedDayDiff(later: Date, earlier: Date, tz: string = SHOP_TZ): number {
  const a = zonedParts(later, tz);
  const b = zonedParts(earlier, tz);
  return Math.round((Date.UTC(a.year, a.month - 1, a.day) - Date.UTC(b.year, b.month - 1, b.day)) / 86400000);
}

/** Move an instant by whole local days in tz, keeping the same wall-clock time (DST safe). */
export function shiftZonedDays(date: Date, days: number, tz: string = SHOP_TZ): Date {
  const p = zonedParts(date, tz);
  const subMinute = date.getTime() - Math.floor(date.getTime() / 60000) * 60000;
  const guessUtc = Date.UTC(p.year, p.month - 1, p.day + days, p.hour, p.minute, 0);
  let result = guessUtc - offsetMs(new Date(guessUtc), tz);
  result = guessUtc - offsetMs(new Date(result), tz);
  return new Date(result + subMinute);
}

/** Short zone name for display, e.g. "CST" or "CDT". */
export function zoneAbbrev(date: Date, tz: string = SHOP_TZ): string {
  const part = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'short' }).formatToParts(date).find((x) => x.type === 'timeZoneName');
  return part ? part.value : tz;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function formatClock(p: Parts): string {
  const period = p.hour >= 12 ? 'PM' : 'AM';
  const h12 = p.hour % 12 === 0 ? 12 : p.hour % 12;
  return `${h12}:${pad2(p.minute)} ${period}`;
}

function dayNumber(p: Parts): number {
  return Math.floor(Date.UTC(p.year, p.month - 1, p.day) / 86400000);
}

/** "Today, 2:14 PM", "Yesterday, 4:47 PM", "Tue, 4:47 PM" (under 7 days), "14 May, 4:47 PM". */
export function formatRelative(iso: string, now: Date, tz: string = SHOP_TZ): string {
  const at = zonedParts(new Date(iso), tz);
  const cur = zonedParts(now, tz);
  const diff = dayNumber(cur) - dayNumber(at);
  const clock = formatClock(at);
  if (diff === 0) return `Today, ${clock}`;
  if (diff === 1) return `Yesterday, ${clock}`;
  if (diff > 1 && diff < 7) return `${WEEKDAYS[at.weekday]}, ${clock}`;
  return `${at.day} ${MONTHS[at.month - 1]}, ${clock}`;
}

/** Absolute label for a future or far date: "Tue, 8:00 PM" within a week, otherwise "14 May, 4:47 PM". */
export function formatMoment(iso: string, now: Date, tz: string = SHOP_TZ): string {
  const at = zonedParts(new Date(iso), tz);
  const cur = zonedParts(now, tz);
  const diff = dayNumber(at) - dayNumber(cur);
  const clock = formatClock(at);
  if (diff === 0) return `Today, ${clock}`;
  if (diff === 1) return `Tomorrow, ${clock}`;
  if (diff > 1 && diff < 7) return `${WEEKDAYS[at.weekday]}, ${clock}`;
  return `${at.day} ${MONTHS[at.month - 1]}, ${clock}`;
}

export function formatMemberCode(code: string): string {
  const digits = code.replace(/\D/g, '');
  if (digits.length !== 6) return code;
  return `${digits.slice(0, 3)} ${digits.slice(3)}`;
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}
