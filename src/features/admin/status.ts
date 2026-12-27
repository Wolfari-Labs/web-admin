import type { AdminOverview, AuditAction, TripStatus, UserStatus } from './admin-repository';

/**
 * One colour per meaning on every page: green works, red is broken or blocked, amber needs a look,
 * blue waits, violet is a special case, grey is finished or switched off.
 */
export type Tone = 'success' | 'danger' | 'warning' | 'info' | 'special' | 'neutral';

export const USER_TONE = {
  ACTIVE: 'success',
  LOCKED: 'danger',
  DELETION_PENDING: 'warning',
  ANONYMIZED: 'neutral',
} as const satisfies Record<UserStatus, Tone>;

export const TRIP_TONE = {
  ACTIVE: 'success',
  ARCHIVED: 'info',
  DELETED: 'danger',
} as const satisfies Record<TripStatus, Tone>;

export const FUND_TONE = {
  NONE: 'neutral',
  OPEN: 'success',
  CLOSING: 'warning',
  CLOSED: 'info',
  UNAVAILABLE: 'danger',
} as const satisfies Record<string, Tone>;

export const SERVICE_TONE = {
  up: 'success',
  down: 'danger',
  unknown: 'warning',
} as const satisfies Record<AdminOverview['services']['identity'], Tone>;

export const WORK_TONE = {
  FAILED: 'danger',
  NEEDS_REVIEW: 'danger',
  RETRYING: 'warning',
  PENDING_RECOVERY: 'warning',
  PENDING: 'info',
  WAITING: 'info',
  PROCESSING: 'info',
  SKIPPED: 'neutral',
  SENT: 'success',
} as const satisfies Record<string, Tone>;

const ACTION_TONE: Partial<Record<AuditAction, Tone>> = {
  USER_LOCKED: 'danger',
  USER_UNLOCKED: 'success',
  USER_SESSIONS_REVOKED: 'warning',
  ADMIN_GRANTED: 'special',
  ADMIN_REVOKED: 'special',
};
/** Everything that only looks or runs again is blue. */
export const actionTone = (action: AuditAction): Tone => ACTION_TONE[action] ?? 'info';

export const TONE_TEXT: Record<Tone, string> = {
  success: 'text-success',
  danger: 'text-danger',
  warning: 'text-warning',
  info: 'text-info',
  special: 'text-special',
  neutral: 'text-muted-foreground',
};

export const DOT: Record<Tone, string> = {
  success: 'bg-success',
  danger: 'bg-danger',
  warning: 'bg-warning',
  info: 'bg-info',
  special: 'bg-special',
  neutral: 'bg-muted-foreground',
};
