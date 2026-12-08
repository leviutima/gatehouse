import { describe, expect, it } from 'vitest'
import { matchesQuery } from './text-filter.ts'

describe('matchesQuery', () => {
  it('matches everything when the query is blank', () => {
    expect(matchesQuery('   ', ['alice'])).toBe(true)
  })

  it('matches any value, ignoring case and surrounding spaces', () => {
    expect(matchesQuery(' ALI ', ['bob', 'alice@example.com'])).toBe(true)
  })

  it('skips missing values and reports no match', () => {
    expect(matchesQuery('carol', [undefined, null, 'alice'])).toBe(false)
  })
})
