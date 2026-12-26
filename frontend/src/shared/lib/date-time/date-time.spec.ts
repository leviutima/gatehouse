import { describe, expect, it } from 'vitest'
import { formatDate, formatDateTime, formatShortInstant } from './date-time.ts'

describe('formatDate', () => {
  it('writes only the day, in the given time zone', () => {
    const iso = '2026-12-26T01:30:00.000Z'

    expect(formatDate(iso, { locale: 'pt-BR', timeZone: 'America/Sao_Paulo' })).toBe(
      '25 de dezembro de 2026',
    )
    expect(formatDate('nope')).toBe('')
  })
})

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

  it('writes the date the Brazilian way in Portuguese', () => {
    expect(
      formatDateTime('2026-12-05T14:03:27.000Z', {
        locale: 'pt-BR',
        timeZone: 'UTC',
      }),
    ).toBe('5 de dez. de 2026, 14:03')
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
    ).toBe('8 Dec, 09:05')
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

  it('writes the day the Brazilian way in Portuguese', () => {
    expect(
      formatShortInstant('2026-12-08T09:05:00.000Z', {
        locale: 'pt-BR',
        timeZone: 'UTC',
        now,
      }),
    ).toBe('8 de dez., 09:05')
  })

  it('keeps a twelve-hour clock where the locale uses one', () => {
    expect(
      formatShortInstant('2026-12-08T09:05:00.000Z', {
        locale: 'en-US',
        timeZone: 'UTC',
        now,
      }),
    ).toBe('Dec 8, 9:05 AM')
  })

  it('writes nothing for an unreadable instant', () => {
    expect(formatShortInstant('later')).toBe('')
  })
})
