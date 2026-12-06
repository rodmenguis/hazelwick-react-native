import type {
  ActivityItem,
  Balance,
  Code,
  LookupResult,
  Member,
  MemberBrief,
  OwnerNumbers,
  Role,
  SessionInfo,
  Settings,
  Special,
  SpecialDetail,
} from '../domain/types';

export interface SessionRequest {
  role: Role;
  memberId?: string;
  staffId?: string;
}

/** Everything the screens know about the data layer. Screens never import an implementation. */
export interface Repository {
  readonly kind: 'local' | 'remote';

  // public
  getSettings(): Promise<Settings>;
  listMembers(): Promise<MemberBrief[]>;
  listActiveSpecials(): Promise<Special[]>;
  getSpecial(id: string): Promise<SpecialDetail>;
  startSession(req: SessionRequest): Promise<SessionInfo>;
  resetDemo(): Promise<void>;

  // customer
  getMember(memberId: string): Promise<Member>;
  getBalance(memberId: string): Promise<Balance>;
  getActivity(memberId: string, limit?: number): Promise<ActivityItem[]>;
  getCodes(memberId: string): Promise<Code[]>;
  getClaimedSpecialIds(memberId: string): Promise<string[]>;
  isBirthdayTreatAvailable(memberId: string): Promise<boolean>;
  redeemReward(memberId: string): Promise<Code>;
  claimBirthday(memberId: string): Promise<Code>;
  claimSpecial(memberId: string, specialId: string): Promise<Code>;

  // staff
  lookup(staffId: string, code: string): Promise<LookupResult>;
  creditStamps(args: { staffId: string; memberCode: string; qty: number; confirmCode?: string }): Promise<{
    balance: Balance;
    eventIds: string[];
    member: MemberBrief;
  }>;
  undoStamp(args: { staffId: string; memberCode: string; confirmCode: string }): Promise<{
    balance: Balance;
    undoneEventId: string;
  }>;
  redeemCode(staffId: string, code: string): Promise<{ code: Code; label: string; memberName: string }>;

  // owner
  getOwnerNumbers(staffId: string): Promise<OwnerNumbers>;
}
