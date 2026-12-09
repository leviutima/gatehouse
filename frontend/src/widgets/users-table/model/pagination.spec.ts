import { describe, expect, it } from 'vitest'
import { pagination } from './pagination.ts'

describe('pagination', () => {
  it('counts the pages a total fills', () => {
    expect(pagination(2, 120, 50)).toEqual({
      page: 2,
      pages: 3,
      hasPrevious: true,
      hasNext: true,
    })
  })

  it('has a single page when everything fits', () => {
    expect(pagination(1, 50, 50)).toEqual({
      page: 1,
      pages: 1,
      hasPrevious: false,
      hasNext: false,
    })
  })

  it('still has one page when there is nothing', () => {
    expect(pagination(1, 0, 50).pages).toBe(1)
  })

  it('has no next page on the last one', () => {
    expect(pagination(3, 101, 50)).toMatchObject({ pages: 3, hasNext: false })
  })
})
