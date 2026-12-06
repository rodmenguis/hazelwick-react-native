import { AppError } from './errors';
import { startOfZonedDay, zonedParts } from './time';
import type {
  ActivityItem,
  Balance,
  Code,
  CodeKind,
  CodeLookup,
  Database,
  LookupResult,
  Member,
  MemberBrief,
  OwnerNumbers,
  Special,
  SpecialDetail,
  SpecialStatus,
  StampEvent,
  Staff,
} from './types';

export interface RuleContext {
  db: Database;
  now: Date;
  random?: () => number;
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const PREFIX: Record<CodeKind, string> = { reward: 'RDM-', birthday: 'BD-', special: 'SP-' };
const DAY = 86400000;
export const DUPLICATE_WINDOW_MS = 2 * 60 * 1000;
export const UNDO_WINDOW_MS = 10 * 60 * 1000;

// ---------------------------------------------------------------- normalising

export function normalizeMemberCode(input: string): string {
  return input.replace(/\s+/g, '');
}

/** "rdm k7m2qx" and "RDMK7M2QX" both become "RDM-K7M2QX". */
export function normalizeOneTimeCode(input: string): string {
  const s = input.replace(/\s+/g, '').toUpperCase();
  const m = /^(RDM|BD|SP)-?([A-Z0-9]{6})$/.exec(s);
  return m ? `${m[1]}-${m[2]}` : s;
}

export function brief(m: Member): MemberBrief {
  return { id: m.id, fullName: m.fullName, memberCode: m.memberCode };
}

// ---------------------------------------------------------------- lookups

export function findMember(db: Database, memberId: string): Member {
  const m = db.members.find((x) => x.id === memberId && x.deletedAt === null);
  if (!m) throw new AppError('NOT_FOUND');
  return m;
}

export function findMemberByCode(db: Database, code: string): Member | undefined {
  const digits = normalizeMemberCode(code);
  return db.members.find((m) => m.memberCode === digits && m.deletedAt === null);
}

function requireStaff(db: Database, staffId: string): Staff {
  const s = db.staff.find((x) => x.id === staffId);
  if (!s || !s.active || s.revokedAt !== null) throw new AppError('FORBIDDEN');
  return s;
}

// ---------------------------------------------------------------- balance

export function computeBalance(db: Database, memberId: string, stampsPerCard?: number): Balance {
  const per = stampsPerCard ?? db.settings.stampsPerCard;
  let current = 0;
  let stamps = 0;
  let undos = 0;
  for (const e of db.stampEvents) {
    if (e.memberId !== memberId) continue;
    current += e.delta;
    if (e.kind === 'stamp') stamps += 1;
    if (e.kind === 'undo') undos += 1;
  }
  return {
    currentStamps: current,
    totalEarned: stamps - undos,
    rewardsAvailable: Math.floor(Math.max(current, 0) / per),
  };
}

// ---------------------------------------------------------------- specials

export function specialStatus(s: Special, now: Date): SpecialStatus {
  if (!s.active) return 'withdrawn';
  const t = now.getTime();
  if (s.startsAt !== null && t < new Date(s.startsAt).getTime()) return 'upcoming';
  if (s.endsAt !== null && t >= new Date(s.endsAt).getTime()) return 'ended';
  return 'active';
}

export function activeSpecials(db: Database, now: Date): Special[] {
  return db.specials
    .filter((s) => specialStatus(s, now) === 'active')
    .sort((a, b) => {
      if (a.endsAt === null && b.endsAt === null) return 0;
      if (a.endsAt === null) return 1;
      if (b.endsAt === null) return -1;
      return new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime();
    });
}

export function specialDetail(db: Database, id: string, now: Date): SpecialDetail {
  const s = db.specials.find((x) => x.id === id);
  if (!s) throw new AppError('NOT_FOUND');
  return { ...s, status: specialStatus(s, now) };
}

export function claimedSpecialIds(db: Database, memberId: string): string[] {
  return db.codes
    .filter((c) => c.memberId === memberId && c.kind === 'special' && c.specialId)
    .map((c) => c.specialId as string);
}

// ---------------------------------------------------------------- ids and codes

function nextId(prefix: string, existing: { id: string }[]): string {
  let max = 0;
  for (const x of existing) {
    const n = parseInt(x.id.slice(prefix.length), 10);
    if (Number.isFinite(n) && n > max) max = n;
  }
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

export function generateCode(db: Database, kind: CodeKind, random: () => number = Math.random): string {
  const taken = new Set(db.codes.map((c) => c.code));
  for (let attempt = 0; attempt < 1000; attempt++) {
    let tail = '';
    for (let i = 0; i < 6; i++) tail += CODE_ALPHABET[Math.floor(random() * CODE_ALPHABET.length)];
    const code = PREFIX[kind] + tail;
    if (!taken.has(code)) return code;
  }
  throw new AppError('INVALID_INPUT');
}

function createCode(ctx: RuleContext, kind: CodeKind, memberId: string, specialId: string | null): Code {
  const code: Code = {
    id: nextId('cod_', ctx.db.codes),
    code: generateCode(ctx.db, kind, ctx.random),
    kind,
    memberId,
    specialId,
    createdAt: ctx.now.toISOString(),
    redeemedAt: null,
    redeemedByStaffId: null,
  };
  ctx.db.codes.push(code);
  return code;
}

function addEvent(
  ctx: RuleContext,
  memberId: string,
  staffId: string | null,
  kind: StampEvent['kind'],
  delta: number,
  undoesEventId: string | null = null,
): StampEvent {
  const ev: StampEvent = {
    id: nextId('evt_', ctx.db.stampEvents),
    memberId,
    staffId,
    kind,
    delta,
    createdAt: ctx.now.toISOString(),
    undoesEventId,
  };
  ctx.db.stampEvents.push(ev);
  return ev;
}

// ---------------------------------------------------------------- customer actions

export function redeemReward(ctx: RuleContext, memberId: string): Code {
  findMember(ctx.db, memberId);
  const per = ctx.db.settings.stampsPerCard;
  if (computeBalance(ctx.db, memberId).currentStamps < per) throw new AppError('NOT_ENOUGH_STAMPS');
  addEvent(ctx, memberId, null, 'reward_debit', -per);
  return createCode(ctx, 'reward', memberId, null);
}

export function isBirthdayMonth(member: Member, now: Date, tz?: string): boolean {
  const month = parseInt(member.dateOfBirth.split('-')[1], 10);
  return month === zonedParts(now, tz).month;
}

export function birthdayClaimedThisYear(db: Database, memberId: string, now: Date, tz?: string): boolean {
  const year = zonedParts(now, tz).year;
  return db.codes.some(
    (c) => c.memberId === memberId && c.kind === 'birthday' && zonedParts(new Date(c.createdAt), tz).year === year,
  );
}

export function birthdayAvailable(db: Database, memberId: string, now: Date): boolean {
  const m = findMember(db, memberId);
  return isBirthdayMonth(m, now, db.meta.timezone) && !birthdayClaimedThisYear(db, memberId, now, db.meta.timezone);
}

export function claimBirthday(ctx: RuleContext, memberId: string): Code {
  const m = findMember(ctx.db, memberId);
  const tz = ctx.db.meta.timezone;
  if (!isBirthdayMonth(m, ctx.now, tz)) throw new AppError('NOT_BIRTHDAY_MONTH');
  if (birthdayClaimedThisYear(ctx.db, memberId, ctx.now, tz)) throw new AppError('ALREADY_CLAIMED_THIS_YEAR');
  return createCode(ctx, 'birthday', memberId, null);
}

export function claimSpecial(ctx: RuleContext, memberId: string, specialId: string): Code {
  findMember(ctx.db, memberId);
  const s = specialDetail(ctx.db, specialId, ctx.now);
  if (s.status !== 'active') throw new AppError('SPECIAL_NOT_ACTIVE');
  if (claimedSpecialIds(ctx.db, memberId).includes(specialId)) throw new AppError('ALREADY_CLAIMED');
  return createCode(ctx, 'special', memberId, specialId);
}

// ---------------------------------------------------------------- activity and codes

export function activityFor(db: Database, memberId: string, limit = 5): ActivityItem[] {
  const items: ActivityItem[] = [];
  for (const e of db.stampEvents) {
    if (e.memberId !== memberId) continue;
    if (e.kind === 'stamp') items.push({ id: e.id, kind: 'stamp', title: 'Stamp added', at: e.createdAt, delta: 1 });
    else if (e.kind === 'undo') items.push({ id: e.id, kind: 'undo', title: 'Stamp removed', at: e.createdAt, delta: -1 });
    else
      items.push({
        id: e.id,
        kind: 'reward',
        title: `Reward redeemed: ${db.settings.rewardName}`,
        at: e.createdAt,
        delta: null,
      });
  }
  for (const c of db.codes) {
    if (c.memberId !== memberId) continue;
    if (c.kind === 'special') {
      const title = db.specials.find((s) => s.id === c.specialId)?.title ?? 'Special';
      items.push({ id: c.id, kind: 'special', title: `Special claimed: ${title}`, at: c.createdAt, delta: null });
    } else if (c.kind === 'birthday') {
      items.push({ id: c.id, kind: 'birthday', title: 'Birthday treat', at: c.createdAt, delta: null });
    }
  }
  const cap = Math.max(1, Math.min(limit, 100));
  return items.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, cap);
}

export function codesFor(db: Database, memberId: string): Code[] {
  return db.codes
    .filter((c) => c.memberId === memberId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function codeLabel(db: Database, c: Code): string {
  if (c.kind === 'reward') return db.settings.rewardName;
  if (c.kind === 'birthday') return 'Birthday treat';
  return db.specials.find((s) => s.id === c.specialId)?.title ?? 'Special';
}

// ---------------------------------------------------------------- till

export function lookup(db: Database, input: string): LookupResult {
  const raw = input.trim();
  if (!raw) throw new AppError('NOT_FOUND');
  const stripped = normalizeMemberCode(raw);
  if (/^\d+$/.test(stripped)) {
    const m = findMemberByCode(db, stripped);
    if (!m) throw new AppError('NOT_FOUND');
    const balance = computeBalance(db, m.id);
    const per = db.settings.stampsPerCard;
    return {
      type: 'member',
      member: brief(m),
      balance,
      stampsPerCard: per,
      maxStampsPerOrder: db.settings.maxStampsPerOrder,
      toNextTreat: Math.max(0, per - balance.currentStamps),
    };
  }
  const key = normalizeOneTimeCode(raw);
  const c = db.codes.find((x) => x.code === key);
  if (!c) throw new AppError('NOT_FOUND');
  const owner = db.members.find((m) => m.id === c.memberId);
  const out: CodeLookup = {
    type: 'code',
    code: c,
    label: codeLabel(db, c),
    memberName: owner?.fullName ?? 'Member',
    redeemed: c.redeemedAt !== null,
  };
  return out;
}

export function creditStamps(
  ctx: RuleContext,
  staffId: string,
  memberCode: string,
  qty: number,
  confirmCode?: string,
): { balance: Balance; eventIds: string[]; member: MemberBrief } {
  requireStaff(ctx.db, staffId);
  const m = findMemberByCode(ctx.db, memberCode);
  if (!m) throw new AppError('NOT_FOUND');
  if (!Number.isInteger(qty) || qty < 1 || qty > ctx.db.settings.maxStampsPerOrder) throw new AppError('INVALID_INPUT');

  const cutoff = ctx.now.getTime() - DUPLICATE_WINDOW_MS;
  const recent = ctx.db.stampEvents.some(
    (e) =>
      e.kind === 'stamp' && e.memberId === m.id && e.staffId === staffId && new Date(e.createdAt).getTime() >= cutoff,
  );
  if (recent && !(confirmCode ?? '').trim()) throw new AppError('CONFIRM_REQUIRED');

  const eventIds: string[] = [];
  for (let i = 0; i < qty; i++) eventIds.push(addEvent(ctx, m.id, staffId, 'stamp', 1).id);
  return { balance: computeBalance(ctx.db, m.id), eventIds, member: brief(m) };
}

export function undoStamp(
  ctx: RuleContext,
  staffId: string,
  memberCode: string,
  confirmCode?: string,
): { balance: Balance; undoneEventId: string } {
  requireStaff(ctx.db, staffId);
  const m = findMemberByCode(ctx.db, memberCode);
  if (!m) throw new AppError('NOT_FOUND');
  if (!(confirmCode ?? '').trim()) throw new AppError('CONFIRM_REQUIRED');

  const undone = new Set(
    ctx.db.stampEvents.filter((e) => e.kind === 'undo' && e.undoesEventId).map((e) => e.undoesEventId),
  );
  const cutoff = ctx.now.getTime() - UNDO_WINDOW_MS;
  const target = ctx.db.stampEvents
    .filter((e) => e.memberId === m.id && e.kind === 'stamp' && !undone.has(e.id))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

  if (!target || new Date(target.createdAt).getTime() < cutoff || computeBalance(ctx.db, m.id).currentStamps < 1) {
    throw new AppError('NOTHING_TO_UNDO');
  }
  addEvent(ctx, m.id, staffId, 'undo', -1, target.id);
  return { balance: computeBalance(ctx.db, m.id), undoneEventId: target.id };
}

export function redeemCode(
  ctx: RuleContext,
  staffId: string,
  input: string,
): { code: Code; label: string; memberName: string } {
  requireStaff(ctx.db, staffId);
  const key = normalizeOneTimeCode(input);
  const c = ctx.db.codes.find((x) => x.code === key);
  if (!c) throw new AppError('NOT_FOUND');
  if (c.redeemedAt !== null) throw new AppError('ALREADY_REDEEMED');
  if (c.kind === 'special') {
    const s = ctx.db.specials.find((x) => x.id === c.specialId);
    if (s) {
      const status = specialStatus(s, ctx.now);
      if (status === 'ended' || status === 'withdrawn') throw new AppError('SPECIAL_ENDED');
    }
  }
  c.redeemedAt = ctx.now.toISOString();
  c.redeemedByStaffId = staffId;
  const owner = ctx.db.members.find((m) => m.id === c.memberId);
  return { code: { ...c }, label: codeLabel(ctx.db, c), memberName: owner?.fullName ?? 'Member' };
}

// ---------------------------------------------------------------- owner

export function ownerNumbers(db: Database, now: Date): OwnerNumbers {
  const t = now.getTime();
  const todayStart = startOfZonedDay(now, db.meta.timezone).getTime();
  const net = (since: number) => {
    let n = 0;
    for (const e of db.stampEvents) {
      if (new Date(e.createdAt).getTime() < since) continue;
      if (e.kind === 'stamp') n += 1;
      else if (e.kind === 'undo') n -= 1;
    }
    return n;
  };
  const live = db.members.filter((m) => m.deletedAt === null);
  const active = new Set<string>();
  for (const e of db.stampEvents) {
    if (e.kind === 'stamp' && new Date(e.createdAt).getTime() >= t - 30 * DAY) active.add(e.memberId);
  }
  const redeemed = (kind: CodeKind) => db.codes.filter((c) => c.kind === kind && c.redeemedAt !== null).length;
  return {
    members: live.length,
    newThisWeek: live.filter((m) => new Date(m.createdAt).getTime() >= t - 7 * DAY).length,
    active30d: active.size,
    stampsToday: net(todayStart),
    stamps7d: net(t - 7 * DAY),
    stamps30d: net(t - 30 * DAY),
    rewardsRedeemed: redeemed('reward'),
    birthdaysRedeemed: redeemed('birthday'),
    specialsRedeemed: redeemed('special'),
  };
}
