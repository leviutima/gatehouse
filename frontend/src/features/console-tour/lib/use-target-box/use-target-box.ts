import { useEffect, useState } from 'react'
import type { Box } from '../place-card/place-card.ts'

const WAIT_MS = 1_500
const SETTLE_MS = 2_500
const HEADER_HEIGHT = 64
const TARGET_TOP = 88
const CARD_ROOM = 300

type Found = { step: string; box: Box | null }

function isShown(element: Element): boolean {
  const { width, height } = element.getBoundingClientRect()
  return width > 0 && height > 0
}

function makeRoom(element: Element): void {
  const { top, bottom } = element.getBoundingClientRect()
  const hasRoom = top >= HEADER_HEIGHT && bottom + CARD_ROOM <= window.innerHeight
  if (!hasRoom && !element.closest('.sticky')) {
    window.scrollBy({ top: top - TARGET_TOP, behavior: 'instant' })
  }
}

function sameBox(a: Box | null, b: Box | null): boolean {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.top === b.top &&
      a.left === b.left &&
      a.width === b.width &&
      a.height === b.height)
  )
}

export function useTargetBox(step: string, target: string | undefined): Box | null | undefined {
  const [found, setFound] = useState<Found | null>(null)

  useEffect(() => {
    const show = (box: Box | null) =>
      setFound((last) => (last?.step === step && sameBox(last.box, box) ? last : { step, box }))
    if (!target) {
      show(null)
      return
    }
    const startedAt = performance.now()
    let frame = 0
    const follow = () => {
      const elapsed = performance.now() - startedAt
      const marked = [...document.querySelectorAll(`[data-tour="${target}"]`)]
      const element = marked.find(isShown)
      if (element) {
        if (elapsed < SETTLE_MS) {
          makeRoom(element)
        }
        const { top, left, width, height } = element.getBoundingClientRect()
        show({ top, left, width, height })
      } else if (marked.length > 0 || elapsed > WAIT_MS) {
        show(null)
      }
      frame = requestAnimationFrame(follow)
    }
    follow()
    return () => cancelAnimationFrame(frame)
  }, [step, target])

  return found?.step === step ? found.box : undefined
}
