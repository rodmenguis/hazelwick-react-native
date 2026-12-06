import { AppError, ERROR_MESSAGES, type ErrorToken } from '../domain/errors';
import { birthdayClaimedThisYear, isBirthdayMonth } from '../domain/rules';
import type {
  ActivityItem,
  Balance,
  Code,
  Database,
  LookupResult,
  Member,
  MemberBrief,
  OwnerNumbers,
  SessionInfo,
  Settings,
  Special,
  SpecialDetail,
} from '../domain/types';
import type { Repository, SessionRequest } from './repository';

type Identity = { role: 'customer'; memberId: string } | { role: 'staff' | 'owner'; staffId: string };

export interface RemoteRepositoryOptions {
  baseUrl: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

/**
 * Calls the endpoints described in API.md. It is only constructed when the user turns
 * "Use server" on in demo settings, so the default build never touches the network.
 */
export class RemoteRepository implements Repository {
  readonly kind = 'remote' as const;
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly tokens = new Map<string, string>();

  constructor(opts: RemoteRepositoryOptions) {
    this.baseUrl = opts.baseUrl.trim().replace(/\/+$/, '');
    this.fetchImpl = opts.fetchImpl ?? ((...args) => fetch(...args));
    this.timeoutMs = opts.timeoutMs ?? 10000;
  }

  // ---- transport

  private async request<T>(method: string, path: string, opts: { token?: string; body?: unknown } = {}): Promise<T> {
    if (!this.baseUrl) throw new AppError('NETWORK');
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), this.timeoutMs) : null;
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}/api${path}`, {
        method,
        headers: {
          Accept: 'application/json',
          ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(opts.token ? { Authorization: `Bearer ${opts.token}` } : {}),
        },
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        signal: controller?.signal,
      });
    } catch {
      throw new AppError('NETWORK');
    } finally {
      if (timer) clearTimeout(timer);
    }
    let payload: unknown = null;
    try {
      payload = await res.json();
    } catch {
      payload = null;
    }
    if (!res.ok) {
      const p = payload as { error?: string; message?: string } | null;
      const token = (p?.error && p.error in ERROR_MESSAGES ? p.error : 'INVALID_INPUT') as ErrorToken;
      throw new AppError(token, p?.message);
    }
    return payload as T;
  }

  private async tokenFor(id: Identity): Promise<string> {
    const key = id.role === 'customer' ? `c:${id.memberId}` : `${id.role}:${id.staffId}`;
    const cached = this.tokens.get(key);
    if (cached) return cached;
    const body =
      id.role === 'customer' ? { role: 'customer', memberId: id.memberId } : { role: id.role, staffId: id.staffId };
    const s = await this.request<SessionInfo>('POST', '/session', { body });
    if (!s.token) throw new AppError('UNAUTHORIZED');
    this.tokens.set(key, s.token);
    return s.token;
  }

  private async asMember<T>(memberId: string, method: string, path: string, body?: unknown): Promise<T> {
    return this.request<T>(method, path, { token: await this.tokenFor({ role: 'customer', memberId }), body });
  }

  private async asStaff<T>(staffId: string, method: string, path: string, body?: unknown, role: 'staff' | 'owner' = 'staff'): Promise<T> {
    return this.request<T>(method, path, { token: await this.tokenFor({ role, staffId }), body });
  }

  // ---- public

  getSettings() {
    return this.request<Settings>('GET', '/settings');
  }
  listMembers() {
    return this.request<MemberBrief[]>('GET', '/demo/members');
  }
  listActiveSpecials() {
    return this.request<Special[]>('GET', '/specials');
  }
  getSpecial(id: string) {
    return this.request<SpecialDetail>('GET', `/specials/${encodeURIComponent(id)}`);
  }
  async startSession(req: SessionRequest): Promise<SessionInfo> {
    const s = await this.request<SessionInfo>('POST', '/session', { body: req });
    if (s.token) {
      const key = req.role === 'customer' ? `c:${req.memberId}` : `${req.role}:${s.staff?.id ?? req.staffId}`;
      this.tokens.set(key, s.token);
    }
    return s;
  }
  async resetDemo() {
    await this.request<{ ok: boolean }>('POST', '/demo/reset');
    this.tokens.clear();
  }

  // ---- customer

  getMember(memberId: string) {
    return this.asMember<Member>(memberId, 'GET', '/me');
  }
  getBalance(memberId: string) {
    return this.asMember<Balance>(memberId, 'GET', '/me/balance');
  }
  getActivity(memberId: string, limit = 5) {
    return this.asMember<ActivityItem[]>(memberId, 'GET', `/me/activity?limit=${limit}`);
  }
  getCodes(memberId: string) {
    return this.asMember<Code[]>(memberId, 'GET', '/me/codes');
  }
  async getClaimedSpecialIds(memberId: string) {
    const r = await this.asMember<{ specialIds: string[] }>(memberId, 'GET', '/me/claims');
    return r.specialIds;
  }
  async isBirthdayTreatAvailable(memberId: string) {
    // The API has no dedicated endpoint, so derive it from the member and their codes.
    const [member, codes] = await Promise.all([this.getMember(memberId), this.getCodes(memberId)]);
    const now = new Date();
    if (!isBirthdayMonth(member, now)) return false;
    const db = { codes } as unknown as Database;
    return !birthdayClaimedThisYear(db, memberId, now);
  }
  redeemReward(memberId: string) {
    return this.asMember<Code>(memberId, 'POST', '/me/rewards/redeem');
  }
  claimBirthday(memberId: string) {
    return this.asMember<Code>(memberId, 'POST', '/me/birthday');
  }
  claimSpecial(memberId: string, specialId: string) {
    return this.asMember<Code>(memberId, 'POST', `/specials/${encodeURIComponent(specialId)}/claim`);
  }

  // ---- staff

  lookup(staffId: string, code: string) {
    return this.asStaff<LookupResult>(staffId, 'GET', `/till/lookup?code=${encodeURIComponent(code)}`, undefined, this.roleOf(staffId));
  }
  creditStamps(a: { staffId: string; memberCode: string; qty: number; confirmCode?: string }) {
    return this.asStaff<{ balance: Balance; eventIds: string[]; member: MemberBrief }>(
      a.staffId,
      'POST',
      '/till/stamps',
      { memberCode: a.memberCode, qty: a.qty, confirmCode: a.confirmCode },
      this.roleOf(a.staffId),
    );
  }
  undoStamp(a: { staffId: string; memberCode: string; confirmCode: string }) {
    return this.asStaff<{ balance: Balance; undoneEventId: string }>(
      a.staffId,
      'POST',
      '/till/undo',
      { memberCode: a.memberCode, confirmCode: a.confirmCode },
      this.roleOf(a.staffId),
    );
  }
  redeemCode(staffId: string, code: string) {
    return this.asStaff<{ code: Code; label: string; memberName: string }>(
      staffId,
      'POST',
      '/till/redeem',
      { code },
      this.roleOf(staffId),
    );
  }

  // ---- owner

  getOwnerNumbers(staffId: string) {
    return this.asStaff<OwnerNumbers>(staffId, 'GET', '/owner/numbers', undefined, 'owner');
  }

  /** The demo staff ids are fixed by API.md: stf_001 is the owner, the rest are staff. */
  private roleOf(staffId: string): 'staff' | 'owner' {
    return staffId === 'stf_001' ? 'owner' : 'staff';
  }
}
