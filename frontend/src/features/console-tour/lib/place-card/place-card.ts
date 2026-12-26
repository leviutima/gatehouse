export interface Size {
  width: number
  height: number
}

export interface Box extends Size {
  top: number
  left: number
}

export interface CardPosition {
  top: number
  left: number
}

const GAP = 16
const MARGIN = 16
const NARROW_TARGET = 1 / 3

function clamp(value: number, size: number, room: number): number {
  return Math.max(MARGIN, Math.min(value, room - MARGIN - size))
}

export function keepOnScreen(position: CardPosition, card: Size, viewport: Size): CardPosition {
  return {
    top: clamp(position.top, card.height, viewport.height),
    left: clamp(position.left, card.width, viewport.width),
  }
}

export function placeCard(target: Box | null, card: Size, viewport: Size): CardPosition {
  if (!target) {
    return {
      top: Math.max(MARGIN, (viewport.height - card.height) / 2),
      left: Math.max(MARGIN, (viewport.width - card.width) / 2),
    }
  }
  const alignedTop = clamp(target.top, card.height, viewport.height)
  const alignedLeft = clamp(
    target.left + target.width / 2 - card.width / 2,
    card.width,
    viewport.width,
  )
  const right = { top: alignedTop, left: target.left + target.width + GAP }
  const left = { top: alignedTop, left: target.left - GAP - card.width }
  const below = { top: target.top + target.height + GAP, left: alignedLeft }
  const above = { top: target.top - GAP - card.height, left: alignedLeft }

  const fits = (position: CardPosition) =>
    position.top >= MARGIN &&
    position.left >= MARGIN &&
    position.top + card.height <= viewport.height - MARGIN &&
    position.left + card.width <= viewport.width - MARGIN

  const narrow = target.width < viewport.width * NARROW_TARGET
  const order = narrow ? [right, below, above, left] : [below, above, right, left]
  return (
    order.find(fits) ?? {
      top: Math.max(MARGIN, viewport.height - MARGIN - card.height),
      left: Math.max(MARGIN, viewport.width - MARGIN - card.width),
    }
  )
}
