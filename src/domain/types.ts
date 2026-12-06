export type Role = 'customer' | 'staff' | 'owner';

export interface Settings {
  stampsPerCard: number;
  maxStampsPerOrder: number;
  rewardName: string;
  rewardDescription: string;
  welcomeHeadline: string;
}

export interface Member {
  id: string;
  fullName: string;
  dateOfBirth: string;
  email: string;
  phone: string;
  memberCode: string;
  createdAt: string;
  emailOptIn: boolean;
  deletedAt: string | null;
  birthdayThisMonth?: boolean;
}

export interface Staff {
  id: string;
  fullName: string;
  workEmail: string;
  role: 'staff' | 'owner';
  active: boolean;
  createdAt: string;
  revokedAt: string | null;
}

export type StampEventKind = 'stamp' | 'undo' | 'reward_debit';

export interface StampEvent {
  id: string;
  memberId: string;
  staffId: string | null;
  kind: StampEventKind;
  delta: number;
  createdAt: string;
  undoesEventId: string | null;
}

export interface Special {
  id: string;
  title: string;
  description: string;
  imagePath: string | null;
  startsAt: string | null;
  endsAt: string | null;
  active: boolean;
  createdAt: string;
}

export type SpecialStatus = 'active' | 'upcoming' | 'ended' | 'withdrawn';

export interface SpecialDetail extends Special {
  status: SpecialStatus;
}

export type CodeKind = 'reward' | 'birthday' | 'special';

export interface Code {
  id: string;
  code: string;
  kind: CodeKind;
  memberId: string;
  specialId: string | null;
  createdAt: string;
  redeemedAt: string | null;
  redeemedByStaffId: string | null;
}

export interface Balance {
  currentStamps: number;
  totalEarned: number;
  rewardsAvailable: number;
}

export type ActivityKind = 'stamp' | 'undo' | 'reward' | 'special' | 'birthday';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  title: string;
  at: string;
  delta: number | null;
}

export interface MemberBrief {
  id: string;
  fullName: string;
  memberCode: string;
}

export interface MemberLookup {
  type: 'member';
  member: MemberBrief;
  balance: Balance;
  stampsPerCard: number;
  maxStampsPerOrder: number;
  toNextTreat: number;
}

export interface CodeLookup {
  type: 'code';
  code: Code;
  label: string;
  memberName: string;
  redeemed: boolean;
}

export type LookupResult = MemberLookup | CodeLookup;

export interface OwnerNumbers {
  members: number;
  newThisWeek: number;
  active30d: number;
  stampsToday: number;
  stamps7d: number;
  stamps30d: number;
  rewardsRedeemed: number;
  birthdaysRedeemed: number;
  specialsRedeemed: number;
}

export interface SessionInfo {
  token?: string;
  role: Role;
  member?: Member;
  staff?: { id: string; fullName: string; role: 'staff' | 'owner' };
}

export interface Database {
  meta: { brand: string; anchor: string; timezone: string; version: number };
  settings: Settings;
  staff: Staff[];
  members: Member[];
  specials: Special[];
  codes: Code[];
  stampEvents: StampEvent[];
}
