import { describe, expect, it } from 'vitest'
import { keepOnScreen, placeCard } from './place-card.ts'

const viewport = { width: 1280, height: 800 }
const phone = { width: 390, height: 800 }
const card = { width: 360, height: 240 }

describe('keepOnScreen', () => {
  it('pulls back a card that grew past the edge', () => {
    expect(keepOnScreen({ top: 700, left: 16 }, card, viewport)).toEqual({ top: 544, left: 16 })
    expect(keepOnScreen({ top: 100, left: 100 }, card, viewport)).toEqual({ top: 100, left: 100 })
  })
})

describe('placeCard', () => {
  it('centres the card when there is nothing to point at', () => {
    expect(placeCard(null, card, viewport)).toEqual({ top: 280, left: 460 })
  })

  it('sits beside something narrow in the sidebar', () => {
    const target = { top: 60, left: 12, width: 230, height: 60 }

    expect(placeCard(target, card, viewport)).toEqual({ top: 60, left: 258 })
  })

  it('stays on the screen beside something at the bottom of the sidebar', () => {
    const target = { top: 740, left: 12, width: 230, height: 40 }

    expect(placeCard(target, card, viewport)).toEqual({ top: 544, left: 258 })
  })

  it('goes below something wide', () => {
    const target = { top: 100, left: 300, width: 900, height: 200 }

    expect(placeCard(target, card, viewport)).toEqual({ top: 316, left: 570 })
  })

  it('goes above something wide with no room below', () => {
    const target = { top: 500, left: 300, width: 900, height: 200 }

    expect(placeCard(target, card, viewport).top).toBe(244)
  })

  it('covers the corner of something that fills the screen', () => {
    const target = { top: 0, left: 0, width: 1280, height: 800 }

    expect(placeCard(target, card, viewport)).toEqual({ top: 544, left: 904 })
  })

  it('keeps a button near the right edge of a phone in view', () => {
    const target = { top: 120, left: 280, width: 100, height: 32 }

    expect(placeCard(target, { width: 358, height: 240 }, phone)).toEqual({ top: 168, left: 16 })
  })
})
