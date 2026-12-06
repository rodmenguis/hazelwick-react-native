import seedJson from '../src/data/seed.json';
import { LocalRepository, type KeyValueStore } from '../src/data/localRepository';
import { isAppError } from '../src/domain/errors';
import { formatMemberCode, formatMoment, formatRelative, shiftZonedDays, startOfZonedDay, zonedDayDiff, zonedParts, zoneAbbrev } from '../src/domain/time';
import { normalizeOneTimeCode, specialStatus } from '../src/domain/rules';
import { prepareSeed } from '../src/domain/seed';
import type { Database } from '../src/domain/types';

const seed = seedJson as unknown as Database;
// Four days after the seed anchor, 2:00 PM in Chicago.
const START = new Date('2026-12-10T20:00:00.000Z');

function memoryStore(): KeyValueStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: async (k) => data.get(k) ?? null,
    setItem: async (k, v) => {
      data.set(k, v);
    },
    removeItem: async (k) => {
      data.delete(k);
    },
  };
}

function setup() {
  const clock = { now: new Date(START) };
  const store = memoryStore();
  const repo = new LocalRepository({ seed, store, now: () => clock.now });
  return { repo, store, clock };
}

async function expectToken(p: Promise<unknown>, token: string) {
  try {
    await p;
  } catch (e) {
    expect(isAppError(e)).toBe(true);
    expect((e as { token: string }).token).toBe(token);
    return;
  }
  throw new Error(`expected ${token}`);
}

describe('seed preparation', () => {
  it('moves timestamps by now minus the anchor and special windows by whole shop days', () => {
    const delta = START.getTime() - new Date(seed.meta.anchor).getTime();
    const db = prepareSeed(seed, START);
    const spc1 = db.specials.find((s) => s.id === 'spc_001')!;
    const src1 = seed.specials.find((s) => s.id === 'spc_001')!;
    expect(new Date(spc1.endsAt!).getTime() - new Date(src1.endsAt!).getTime()).toBe(4 * 86400000);
    expect(db.stampEvents).toHaveLength(seed.stampEvents.length);
    const last = db.stampEvents.find((e) => e.id === 'evt_142')!;
    const lastSrc = seed.stampEvents.find((e) => e.id === 'evt_142')!;
    expect(new Date(last.createdAt).getTime() - new Date(lastSrc.createdAt).getTime()).toBe(delta);
    expect(db.specials.find((s) => s.id === 'spc_002')!.startsAt).toBeNull();
  });

  it('applies the birthday month rule only to flagged members', () => {
    const db = prepareSeed(seed, START);
    const month = zonedParts(START).month;
    for (const m of db.members) {
      const src = seed.members.find((x) => x.id === m.id)!;
      if (src.birthdayThisMonth) expect(parseInt(m.dateOfBirth.split('-')[1], 10)).toBe(month);
      else expect(m.dateOfBirth).toBe(src.dateOfBirth);
    }
  });

  it('does not modify the bundled seed object', () => {
    const before = JSON.stringify(seed);
    prepareSeed(seed, START);
    expect(JSON.stringify(seed)).toBe(before);
  });
});

describe('time helpers', () => {
  it('finds the shop-local midnight across the Chicago offset', () => {
    // 2026-12-10 20:00Z is 14:00 CST (UTC-6), so local midnight is 06:00Z.
    expect(startOfZonedDay(START).toISOString()).toBe('2026-12-10T06:00:00.000Z');
  });

  it('formats relative times and member codes', () => {
    expect(formatRelative('2026-12-10T20:14:00.000Z', START)).toBe('Today, 2:14 PM');
    expect(formatRelative('2026-12-09T22:47:00.000Z', START)).toBe('Yesterday, 4:47 PM');
    expect(formatRelative('2026-12-07T22:47:00.000Z', START)).toBe('Mon, 4:47 PM');
    expect(formatRelative('2026-11-14T22:47:00.000Z', START)).toBe('14 Nov, 4:47 PM');
    expect(formatMemberCode('482193')).toBe('482 193');
  });

  it('normalises one-time codes', () => {
    expect(normalizeOneTimeCode(' rdm k7m2qx ')).toBe('RDM-K7M2QX');
    expect(normalizeOneTimeCode('sp-n3r8wc')).toBe('SP-N3R8WC');
  });
});

describe('specials', () => {
  it('lists only active specials, soonest end first, open-ended last', async () => {
    const { repo } = setup();
    const list = await repo.listActiveSpecials();
    const ids = list.map((s) => s.id);
    expect(ids).toEqual(['spc_003', 'spc_001', 'spc_002']);
  });

  it('reports upcoming, ended and withdrawn statuses', () => {
    const db = prepareSeed(seed, new Date(seed.meta.anchor));
    const at = (id: string) => specialStatus(db.specials.find((s) => s.id === id)!, new Date(seed.meta.anchor));
    expect(at('spc_004')).toBe('upcoming');
    expect(at('spc_005')).toBe('ended');
    expect(at('spc_006')).toBe('withdrawn');
    expect(at('spc_001')).toBe('active');
  });

  it('lets a member claim a special once', async () => {
    const { repo } = setup();
    const code = await repo.claimSpecial('mem_002', 'spc_001');
    expect(code.code).toMatch(/^SP-[A-HJ-NP-Z2-9]{6}$/);
    expect(await repo.getClaimedSpecialIds('mem_002')).toContain('spc_001');
    await expectToken(repo.claimSpecial('mem_002', 'spc_001'), 'ALREADY_CLAIMED');
    await expectToken(repo.claimSpecial('mem_002', 'spc_004'), 'SPECIAL_NOT_ACTIVE');
    await expectToken(repo.claimSpecial('mem_002', 'spc_006'), 'SPECIAL_NOT_ACTIVE');
  });
});

describe('stamps and rewards', () => {
  it('derives balance from events', async () => {
    const { repo } = setup();
    const db = prepareSeed(seed, START);
    const events = db.stampEvents.filter((e) => e.memberId === 'mem_001');
    const expectedCurrent = events.reduce((n, e) => n + e.delta, 0);
    const b = await repo.getBalance('mem_001');
    expect(b.currentStamps).toBe(expectedCurrent);
    expect(b.totalEarned).toBe(events.filter((e) => e.kind === 'stamp').length - events.filter((e) => e.kind === 'undo').length);
    expect(b.rewardsAvailable).toBe(Math.floor(expectedCurrent / 12));
  });

  it('refuses redeem below a full card and redeems at a full card', async () => {
    const { repo, clock } = setup();
    await expectToken(repo.redeemReward('mem_003'), 'NOT_ENOUGH_STAMPS');
    expect((await repo.getBalance('mem_002')).rewardsAvailable).toBe(1);

    // Fill Ava up via the till, using a different staff member each batch to avoid the guard.
    const before = await repo.getBalance('mem_001');
    const need = 12 - before.currentStamps;
    if (need > 0) await repo.creditStamps({ staffId: 'stf_003', memberCode: '204227', qty: need });
    const full = await repo.getBalance('mem_001');
    expect(full.currentStamps).toBeGreaterThanOrEqual(12);

    clock.now = new Date(clock.now.getTime() + 1000);
    const code = await repo.redeemReward('mem_001');
    expect(code.code).toMatch(/^RDM-/);
    expect(code.redeemedAt).toBeNull();
    const after = await repo.getBalance('mem_001');
    expect(after.currentStamps).toBe(full.currentStamps - 12);
    const activity = await repo.getActivity('mem_001', 1);
    expect(activity[0].kind).toBe('reward');
  });
});

describe('till', () => {
  it('finds members with or without a space and credits stamps', async () => {
    const { repo } = setup();
    const a = await repo.lookup('stf_002', '204 227');
    const b = await repo.lookup('stf_002', '204227');
    expect(a.type).toBe('member');
    expect(b).toEqual(a);
    const before = (a as { balance: { currentStamps: number } }).balance.currentStamps;
    const r = await repo.creditStamps({ staffId: 'stf_002', memberCode: '204 227', qty: 1 });
    expect(r.balance.currentStamps).toBe(before + 1);
    await expectToken(repo.lookup('stf_002', '999999'), 'NOT_FOUND');
  });

  it('asks for confirmation when the same staff member credits again within 2 minutes', async () => {
    const { repo, clock } = setup();
    await repo.creditStamps({ staffId: 'stf_002', memberCode: '241364', qty: 1 });
    clock.now = new Date(clock.now.getTime() + 60_000);
    await expectToken(repo.creditStamps({ staffId: 'stf_002', memberCode: '241364', qty: 1 }), 'CONFIRM_REQUIRED');
    await expectToken(
      repo.creditStamps({ staffId: 'stf_002', memberCode: '241364', qty: 1, confirmCode: '  ' }),
      'CONFIRM_REQUIRED',
    );
    const ok = await repo.creditStamps({ staffId: 'stf_002', memberCode: '241364', qty: 2, confirmCode: 'x' });
    expect(ok.eventIds).toHaveLength(2);
    // A different staff member is not blocked, and after 2 minutes the guard clears.
    await repo.creditStamps({ staffId: 'stf_003', memberCode: '241364', qty: 1 });
    clock.now = new Date(clock.now.getTime() + 3 * 60_000);
    await repo.creditStamps({ staffId: 'stf_002', memberCode: '241364', qty: 1 });
  });

  it('rejects bad quantities and inactive staff', async () => {
    const { repo } = setup();
    await expectToken(repo.creditStamps({ staffId: 'stf_002', memberCode: '241364', qty: 11 }), 'INVALID_INPUT');
    await expectToken(repo.creditStamps({ staffId: 'stf_002', memberCode: '241364', qty: 0 }), 'INVALID_INPUT');
    await expectToken(repo.creditStamps({ staffId: 'stf_004', memberCode: '241364', qty: 1 }), 'FORBIDDEN');
  });

  it('undoes the latest recent stamp, needs confirmation, and stops when nothing is recent', async () => {
    const { repo, clock } = setup();
    const start = (await repo.getBalance('mem_003')).currentStamps;
    await repo.creditStamps({ staffId: 'stf_002', memberCode: '278501', qty: 1 });
    await expectToken(repo.undoStamp({ staffId: 'stf_002', memberCode: '278501', confirmCode: '' }), 'CONFIRM_REQUIRED');
    const u = await repo.undoStamp({ staffId: 'stf_002', memberCode: '278501', confirmCode: 'x' });
    expect(u.balance.currentStamps).toBe(start);
    await expectToken(repo.undoStamp({ staffId: 'stf_002', memberCode: '278501', confirmCode: 'x' }), 'NOTHING_TO_UNDO');

    await repo.creditStamps({ staffId: 'stf_002', memberCode: '278501', qty: 1, confirmCode: 'x' });
    clock.now = new Date(clock.now.getTime() + 11 * 60_000);
    await expectToken(repo.undoStamp({ staffId: 'stf_002', memberCode: '278501', confirmCode: 'x' }), 'NOTHING_TO_UNDO');
  });

  it('redeems a code once and refuses the second attempt', async () => {
    const { repo } = setup();
    const found = await repo.lookup('stf_002', 'rdm-h4t9zb');
    expect(found.type).toBe('code');
    if (found.type === 'code') {
      expect(found.redeemed).toBe(false);
      expect(found.label).toBe('Free cinnamon bun');
    }
    const done = await repo.redeemCode('stf_002', 'RDM-H4T9ZB');
    expect(done.code.redeemedAt).not.toBeNull();
    expect(done.code.redeemedByStaffId).toBe('stf_002');
    await expectToken(repo.redeemCode('stf_002', 'RDM-H4T9ZB'), 'ALREADY_REDEEMED');
    await expectToken(repo.redeemCode('stf_002', 'RDM-NOPE00'), 'NOT_FOUND');
  });

  it('refuses a special code once the special has ended', async () => {
    const { repo, clock } = setup();
    // SP-P5D6VJ belongs to spc_001, which ends 2026-12-09T18:00Z in seed time (+4 days shift = Dec 13).
    await repo.getSettings(); // load the database at the current time first
    clock.now = new Date(clock.now.getTime() + 10 * 86400000);
    await expectToken(repo.redeemCode('stf_002', 'SP-P5D6VJ'), 'SPECIAL_ENDED');
  });
});

describe('birthday treat', () => {
  it('is available in the birthday month, once per year', async () => {
    const { repo } = setup();
    expect(await repo.isBirthdayTreatAvailable('mem_001')).toBe(true);
    expect(await repo.isBirthdayTreatAvailable('mem_002')).toBe(false);
    await expectToken(repo.claimBirthday('mem_002'), 'NOT_BIRTHDAY_MONTH');
    const code = await repo.claimBirthday('mem_001');
    expect(code.code).toMatch(/^BD-/);
    expect(await repo.isBirthdayTreatAvailable('mem_001')).toBe(false);
    await expectToken(repo.claimBirthday('mem_001'), 'ALREADY_CLAIMED_THIS_YEAR');
  });
});

describe('owner numbers and persistence', () => {
  it('matches counts computed straight from the data', async () => {
    const { repo, clock } = setup();
    const db = prepareSeed(seed, START);
    const n = await repo.getOwnerNumbers('stf_001');
    const day = 86400000;
    const t = clock.now.getTime();
    const within = (iso: string, ms: number) => new Date(iso).getTime() >= t - ms;
    const net = (ms: number) =>
      db.stampEvents.filter((e) => within(e.createdAt, ms)).reduce((s, e) => s + (e.kind === 'stamp' ? 1 : e.kind === 'undo' ? -1 : 0), 0);
    expect(n.members).toBe(db.members.filter((m) => m.deletedAt === null).length);
    expect(n.stamps7d).toBe(net(7 * day));
    expect(n.stamps30d).toBe(net(30 * day));
    expect(n.stampsToday).toBe(0);
    expect(n.rewardsRedeemed).toBe(db.codes.filter((c) => c.kind === 'reward' && c.redeemedAt).length);
    expect(n.specialsRedeemed).toBe(2);
    expect(n.birthdaysRedeemed).toBe(1);
    await expectToken(repo.getOwnerNumbers('stf_002'), 'FORBIDDEN');
  });

  it('counts a stamp credited now in stampsToday', async () => {
    const { repo } = setup();
    await repo.creditStamps({ staffId: 'stf_002', memberCode: '315638', qty: 3 });
    expect((await repo.getOwnerNumbers('stf_001')).stampsToday).toBe(3);
  });

  it('persists changes to storage and restores them in a new instance', async () => {
    const { repo, store, clock } = setup();
    await repo.claimSpecial('mem_004', 'spc_002');
    const again = new LocalRepository({ seed, store, now: () => clock.now });
    expect(await again.getClaimedSpecialIds('mem_004')).toEqual(['spc_002']);
  });

  it('resets to the seed', async () => {
    const { repo } = setup();
    await repo.claimSpecial('mem_004', 'spc_002');
    await repo.resetDemo();
    expect(await repo.getClaimedSpecialIds('mem_004')).toEqual([]);
    expect(await repo.getCodes('mem_001')).toHaveLength(seed.codes.filter((c) => c.memberId === 'mem_001').length);
  });

  it('starts demo sessions by role without any password', async () => {
    const { repo } = setup();
    const c = await repo.startSession({ role: 'customer', memberId: 'mem_001' });
    expect(c.member?.fullName).toBe('Ava Demo');
    expect((await repo.startSession({ role: 'staff' })).staff?.id).toBe('stf_002');
    expect((await repo.startSession({ role: 'owner' })).staff?.id).toBe('stf_001');
    await expectToken(repo.startSession({ role: 'staff', staffId: 'stf_004' }), 'FORBIDDEN');
  });
});

describe('special windows and the shop clock', () => {
  const cookie = (db: Database) => db.specials.find((x) => x.id === 'spc_003')!;

  it('keeps Chicago wall-clock times when the seed is shifted, at any moment of the day', () => {
    // 1 AM, 9 AM and 11:59 PM Chicago on Dec 12 (CST, UTC-6), plus a summer date (CDT).
    for (const iso of ['2026-12-12T07:00:00.000Z', '2026-12-12T15:00:00.000Z', '2026-12-13T05:59:00.000Z', '2027-07-04T17:13:00.000Z']) {
      const now = new Date(iso);
      const s = cookie(prepareSeed(seed, now));
      const start = zonedParts(new Date(s.startsAt!));
      const end = zonedParts(new Date(s.endsAt!));
      expect([start.hour, start.minute]).toEqual([12, 0]); // seed 18:00Z is noon CST
      expect([end.hour, end.minute]).toEqual([0, 0]); // seed 06:00Z is midnight CST
      expect(specialStatus(s, now)).toBe('active');
    }
  });

  it('shows the end time on the same clock and zone the status uses', () => {
    const now = new Date('2026-12-12T15:00:00.000Z'); // 9:00 AM Chicago
    const s = cookie(prepareSeed(seed, now));
    expect(formatMoment(s.endsAt!, now)).toBe('Tomorrow, 12:00 AM');
    expect(new Date(s.endsAt!).getTime()).toBeGreaterThan(now.getTime());
    expect(specialStatus(s, new Date(s.endsAt!))).toBe('ended');
    expect(specialStatus(s, new Date(new Date(s.endsAt!).getTime() - 60000))).toBe('active');
  });

  it('helpers: whole-day diff, wall-clock shift across DST, zone label', () => {
    expect(zonedDayDiff(new Date('2026-12-10T20:00:00.000Z'), new Date('2026-12-06T18:00:00.000Z'))).toBe(4);
    // 1 AM Chicago the next day is still one day later even though UTC dates differ.
    expect(zonedDayDiff(new Date('2026-12-07T07:00:00.000Z'), new Date('2026-12-06T18:00:00.000Z'))).toBe(1);
    // Noon CST on Mar 13 2027 + 1 day is noon CDT on Mar 14 (after the spring forward).
    const moved = shiftZonedDays(new Date('2027-03-13T18:00:00.000Z'), 1);
    expect(moved.toISOString()).toBe('2027-03-14T17:00:00.000Z');
    expect(zoneAbbrev(new Date('2026-12-12T15:00:00.000Z'))).toBe('CST');
    expect(zoneAbbrev(new Date('2027-07-04T17:00:00.000Z'))).toBe('CDT');
  });
});
