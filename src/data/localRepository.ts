import { AppError } from '../domain/errors';
import * as rules from '../domain/rules';
import { prepareSeed } from '../domain/seed';
import type { Database, SessionInfo } from '../domain/types';
import type { Repository, SessionRequest } from './repository';

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export const DB_KEY = 'hpr.db.v1';

export interface LocalRepositoryOptions {
  seed: Database;
  store: KeyValueStore;
  now?: () => Date;
  random?: () => number;
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/**
 * Runs the whole app offline. The working database lives in memory, is saved to the
 * key-value store after every change, and is rebuilt from the bundled seed on reset.
 */
export class LocalRepository implements Repository {
  readonly kind = 'local' as const;
  private db: Database | null = null;
  private readonly seed: Database;
  private readonly store: KeyValueStore;
  private readonly clock: () => Date;
  private readonly random?: () => number;
  private loading: Promise<Database> | null = null;

  constructor(opts: LocalRepositoryOptions) {
    this.seed = opts.seed;
    this.store = opts.store;
    this.clock = opts.now ?? (() => new Date());
    this.random = opts.random;
  }

  private async ensure(): Promise<Database> {
    if (this.db) return this.db;
    if (!this.loading) {
      this.loading = (async () => {
        let loaded: Database | null = null;
        try {
          const raw = await this.store.getItem(DB_KEY);
          if (raw) loaded = JSON.parse(raw) as Database;
        } catch {
          loaded = null;
        }
        if (!loaded || !Array.isArray(loaded.members)) {
          loaded = prepareSeed(this.seed, this.clock());
          await this.persist(loaded);
        }
        this.db = loaded;
        return loaded;
      })();
    }
    return this.loading;
  }

  private async persist(db: Database): Promise<void> {
    await this.store.setItem(DB_KEY, JSON.stringify(db));
  }

  private async read<T>(fn: (ctx: rules.RuleContext) => T): Promise<T> {
    const db = await this.ensure();
    return clone(fn({ db, now: this.clock(), random: this.random }));
  }

  private async write<T>(fn: (ctx: rules.RuleContext) => T): Promise<T> {
    const db = await this.ensure();
    const result = fn({ db, now: this.clock(), random: this.random });
    await this.persist(db);
    return clone(result);
  }

  // ---- public

  getSettings() {
    return this.read((c) => c.db.settings);
  }
  listMembers() {
    return this.read((c) => c.db.members.filter((m) => m.deletedAt === null).map(rules.brief));
  }
  listActiveSpecials() {
    return this.read((c) => rules.activeSpecials(c.db, c.now));
  }
  getSpecial(id: string) {
    return this.read((c) => rules.specialDetail(c.db, id, c.now));
  }

  async startSession(req: SessionRequest): Promise<SessionInfo> {
    const db = await this.ensure();
    if (req.role === 'customer') {
      if (!req.memberId) throw new AppError('INVALID_INPUT');
      return { role: 'customer', member: clone(rules.findMember(db, req.memberId)) };
    }
    const id = req.staffId ?? (req.role === 'owner' ? 'stf_001' : 'stf_002');
    const s = db.staff.find((x) => x.id === id);
    if (!s || !s.active || s.role !== req.role) throw new AppError('FORBIDDEN');
    return { role: req.role, staff: { id: s.id, fullName: s.fullName, role: s.role } };
  }

  async resetDemo() {
    const fresh = prepareSeed(this.seed, this.clock());
    await this.persist(fresh);
    this.db = fresh;
    this.loading = null;
  }

  // ---- customer

  getMember(memberId: string) {
    return this.read((c) => rules.findMember(c.db, memberId));
  }
  getBalance(memberId: string) {
    return this.read((c) => {
      rules.findMember(c.db, memberId);
      return rules.computeBalance(c.db, memberId);
    });
  }
  getActivity(memberId: string, limit = 5) {
    return this.read((c) => rules.activityFor(c.db, memberId, limit));
  }
  getCodes(memberId: string) {
    return this.read((c) => rules.codesFor(c.db, memberId));
  }
  getClaimedSpecialIds(memberId: string) {
    return this.read((c) => rules.claimedSpecialIds(c.db, memberId));
  }
  isBirthdayTreatAvailable(memberId: string) {
    return this.read((c) => rules.birthdayAvailable(c.db, memberId, c.now));
  }
  redeemReward(memberId: string) {
    return this.write((c) => rules.redeemReward(c, memberId));
  }
  claimBirthday(memberId: string) {
    return this.write((c) => rules.claimBirthday(c, memberId));
  }
  claimSpecial(memberId: string, specialId: string) {
    return this.write((c) => rules.claimSpecial(c, memberId, specialId));
  }

  // ---- staff

  lookup(_staffId: string, code: string) {
    return this.read((c) => rules.lookup(c.db, code));
  }
  creditStamps(a: { staffId: string; memberCode: string; qty: number; confirmCode?: string }) {
    return this.write((c) => rules.creditStamps(c, a.staffId, a.memberCode, a.qty, a.confirmCode));
  }
  undoStamp(a: { staffId: string; memberCode: string; confirmCode: string }) {
    return this.write((c) => rules.undoStamp(c, a.staffId, a.memberCode, a.confirmCode));
  }
  redeemCode(staffId: string, code: string) {
    return this.write((c) => rules.redeemCode(c, staffId, code));
  }

  // ---- owner

  getOwnerNumbers(staffId: string) {
    return this.read((c) => {
      const s = c.db.staff.find((x) => x.id === staffId);
      if (!s || !s.active || s.role !== 'owner') throw new AppError('FORBIDDEN');
      return rules.ownerNumbers(c.db, c.now);
    });
  }
}
