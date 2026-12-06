export type ErrorToken =
  | 'NOT_ENOUGH_STAMPS'
  | 'NOT_BIRTHDAY_MONTH'
  | 'ALREADY_CLAIMED_THIS_YEAR'
  | 'SPECIAL_NOT_ACTIVE'
  | 'ALREADY_CLAIMED'
  | 'NOT_FOUND'
  | 'CONFIRM_REQUIRED'
  | 'NOTHING_TO_UNDO'
  | 'ALREADY_REDEEMED'
  | 'SPECIAL_ENDED'
  | 'RATE_LIMITED'
  | 'LOCKED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_INPUT'
  | 'NETWORK';

export const ERROR_MESSAGES: Record<ErrorToken, string> = {
  NOT_ENOUGH_STAMPS: 'You need a full card to redeem.',
  NOT_BIRTHDAY_MONTH: 'Your birthday treat is only available in your birthday month.',
  ALREADY_CLAIMED_THIS_YEAR: "You have already had this year's birthday treat.",
  SPECIAL_NOT_ACTIVE: 'This special is not running right now.',
  ALREADY_CLAIMED: 'You have already claimed this special.',
  NOT_FOUND: 'We could not find that code.',
  CONFIRM_REQUIRED: 'This member was stamped a moment ago. Enter your code to confirm.',
  NOTHING_TO_UNDO: 'There is no recent stamp to undo.',
  ALREADY_REDEEMED: 'That code has already been used.',
  SPECIAL_ENDED: 'That special has ended.',
  RATE_LIMITED: 'Slow down a little and try again.',
  LOCKED: 'Too many wrong codes. Try again in 15 minutes.',
  UNAUTHORIZED: 'Please sign in again.',
  FORBIDDEN: 'That is not available for this account.',
  INVALID_INPUT: 'Please check what you entered and try again.',
  NETWORK: 'We could not reach the server. Check the address in demo settings.',
};

export class AppError extends Error {
  readonly token: ErrorToken;

  constructor(token: ErrorToken, message?: string) {
    super(message ?? ERROR_MESSAGES[token]);
    this.name = 'AppError';
    this.token = token;
  }
}

export function isAppError(e: unknown): e is AppError {
  return e instanceof AppError;
}

export function friendlyMessage(e: unknown): string {
  if (isAppError(e)) return e.message;
  return 'Something went wrong. Please try again.';
}
