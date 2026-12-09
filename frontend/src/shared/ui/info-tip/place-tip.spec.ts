import { describe, expect, it } from 'vitest'
import { placeTip } from './place-tip.ts'

const viewport = { width: 1024, height: 768 }
const tip = { width: 200, height: 60 }

describe('placeTip', () => {
  it('centres the tip below its button', () => {
    expect(placeTip({ top: 100, left: 400, width: 20, height: 20 }, tip, viewport)).toEqual({
      side: 'bottom',
      top: 126,
      left: 310,
    })
  })

  it('goes above the button when there is no room below', () => {
    expect(placeTip({ top: 720, left: 400, width: 20, height: 20 }, tip, viewport)).toEqual({
      side: 'top',
      top: 654,
      left: 310,
    })
  })

  it('stays below when there is no room above either', () => {
    const short = { width: 320, height: 100 }
    expect(placeTip({ top: 40, left: 100, width: 20, height: 20 }, tip, short).side).toBe(
      'bottom',
    )
  })

  it.each([
    ['the left edge', 0, 8],
    ['the right edge', 1010, 816],
  ])('keeps the tip inside %s of the viewport', (_edge, left, expected) => {
    expect(placeTip({ top: 100, left, width: 14, height: 20 }, tip, viewport).left).toBe(expected)
  })

  it('pins a tip wider than a phone screen to the left margin', () => {
    expect(
      placeTip({ top: 100, left: 150, width: 20, height: 20 }, { width: 400, height: 60 }, {
        width: 320,
        height: 640,
      }).left,
    ).toBe(8)
  })
})
