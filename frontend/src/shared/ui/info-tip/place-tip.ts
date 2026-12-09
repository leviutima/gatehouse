export interface Box {
  top: number
  left: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

export interface TipPlacement {
  top: number
  left: number
  side: 'top' | 'bottom'
}

const GAP = 6
const MARGIN = 8

export function placeTip(anchor: Box, tip: Size, viewport: Size): TipPlacement {
  const below = anchor.top + anchor.height + GAP
  const above = anchor.top - GAP - tip.height
  const fitsBelow = below + tip.height <= viewport.height - MARGIN
  const side = fitsBelow || above < MARGIN ? 'bottom' : 'top'
  const centered = anchor.left + anchor.width / 2 - tip.width / 2
  const maxLeft = Math.max(MARGIN, viewport.width - MARGIN - tip.width)
  return {
    side,
    top: side === 'bottom' ? below : above,
    left: Math.min(Math.max(centered, MARGIN), maxLeft),
  }
}
