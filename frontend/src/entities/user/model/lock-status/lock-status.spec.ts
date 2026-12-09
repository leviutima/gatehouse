import { describe, expect, it } from 'vitest'
import { isLocked, lockRemainingMs, lockStatus } from './lock-status.ts'

const now = new Date('2026-12-07T14:00:00.000Z')

describe('lockStatus', () => {
  it('is locked while the lockout ends in the future', () => {
    expect(
      lockStatus({ loginFailures: 5, lockedUntil: '2026-12-07T14:32:00.000Z' }, now),
    ).toEqual({
      locked: true,
      until: '2026-12-07T14:32:00.000Z',
      remainingMinutes: 32,
      failures: 5,
    })
  })

  it('rounds the minutes left up, so the last seconds still read as one minute', () => {
    const status = lockStatus(
      { loginFailures: 5, lockedUntil: '2026-12-07T14:00:10.000Z' },
      now,
    )

    expect(status.locked && status.remainingMinutes).toBe(1)
  })

  it.each([
    ['has no lockout', null],
    ['ended in the past', '2026-12-07T13:59:59.000Z'],
    ['ends right now', '2026-12-07T14:00:00.000Z'],
    ['has an unreadable end', 'soon'],
  ])('is not locked when the lockout %s', (_name, lockedUntil) => {
    expect(lockStatus({ loginFailures: 3, lockedUntil }, now)).toEqual({
      locked: false,
      failures: 3,
    })
  })
})

describe('isLocked and lockRemainingMs', () => {
  it('follow the same rule as lockStatus', () => {
    const locked = { loginFailures: 5, lockedUntil: '2026-12-07T14:00:30.000Z' }
    const expired = { loginFailures: 5, lockedUntil: '2026-12-07T13:00:00.000Z' }

    expect(isLocked(locked, now)).toBe(true)
    expect(lockRemainingMs(locked, now)).toBe(30_000)
    expect(isLocked(expired, now)).toBe(false)
    expect(lockRemainingMs(expired, now)).toBe(0)
  })
})
