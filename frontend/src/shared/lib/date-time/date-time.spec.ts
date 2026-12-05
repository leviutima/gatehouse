import { describe, expect, it } from 'vitest'
import { formatDateTime } from './date-time.ts'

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
