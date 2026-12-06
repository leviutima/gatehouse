import { describe, expect, it } from 'vitest'
import { countLabel, matchesQuery } from './text-filter.ts'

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

describe('countLabel', () => {
  it('uses the singular for one item', () => {
    expect(countLabel(1, 'user')).toBe('1 user')
  })

  it('uses the plural otherwise', () => {
    expect(countLabel(0, 'user')).toBe('0 users')
    expect(countLabel(3, 'match', 'matches')).toBe('3 matches')
  })
})
