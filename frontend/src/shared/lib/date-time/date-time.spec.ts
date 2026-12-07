import { describe, expect, it } from 'vitest'
import { formatDateTime, formatShortInstant } from './date-time.ts'

describe('formatDateTime', () => {
  it('writes the date and the time of an ISO instant', () => {
    expect(
      formatDateTime('2026-12-05T14:03:27.000Z', {
        locale: 'en-US',
        timeZone: 'UTC',
      }),
    ).toBe('Dec 5, 2026, 2:03 PM')
  })

  it('follows the time zone it is given', () => {
    expect(
      formatDateTime('2026-12-05T14:03:27.000Z', {
        locale: 'en-US',
        timeZone: 'America/Sao_Paulo',
      }),
    ).toBe('Dec 5, 2026, 11:03 AM')
  })

  it.each(['', 'yesterday'])('writes nothing for %j', (iso) => {
    expect(formatDateTime(iso)).toBe('')
  })
})

describe('formatShortInstant', () => {
  const now = new Date('2026-12-07T13:00:00.000Z')

  it('writes only the time for an instant later today', () => {
    expect(
      formatShortInstant('2026-12-07T14:32:00.000Z', {
        locale: 'en-GB',
        timeZone: 'UTC',
        now,
      }),
    ).toBe('14:32')
  })

  it('adds the day for an instant on another day', () => {
    expect(
      formatShortInstant('2026-12-08T09:05:00.000Z', {
        locale: 'en-GB',
        timeZone: 'UTC',
        now,
      }),
    ).toBe('8 Dec, 9:05')
  })

  it('decides what today is in the time zone it is given', () => {
    expect(
      formatShortInstant('2026-12-08T01:00:00.000Z', {
        locale: 'en-GB',
        timeZone: 'America/Sao_Paulo',
        now,
      }),
    ).toBe('22:00')
  })

  it('writes nothing for an unreadable instant', () => {
    expect(formatShortInstant('later')).toBe('')
  })
})
