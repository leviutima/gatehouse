import type { User } from '../user-schema/user.schema.ts'

type LockFields = Pick<User, 'loginFailures' | 'lockedUntil'>

export type LockStatus =
  | { locked: true; until: string; remainingMinutes: number; failures: number }
  | { locked: false; failures: number }

export function lockRemainingMs(user: LockFields, now: Date): number {
  const until = user.lockedUntil ? new Date(user.lockedUntil).getTime() : Number.NaN
  const remaining = until - now.getTime()
  return Number.isFinite(remaining) && remaining > 0 ? remaining : 0
}

export function lockStatus(user: LockFields, now: Date): LockStatus {
  const remaining = lockRemainingMs(user, now)
  if (remaining === 0 || !user.lockedUntil) {
    return { locked: false, failures: user.loginFailures }
  }
  return {
    locked: true,
    until: user.lockedUntil,
    remainingMinutes: Math.ceil(remaining / 60_000),
    failures: user.loginFailures,
  }
}

export function isLocked(user: LockFields, now: Date): boolean {
  return lockStatus(user, now).locked
}
