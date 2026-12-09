import { Info } from 'lucide-react'
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { PointerEvent, ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { placeTip } from './place-tip.ts'
import type { TipPlacement } from './place-tip.ts'

interface InfoTipProps {
  label: string
  children: ReactNode
}

const CLOSE_DELAY_MS = 120

export function InfoTip({ label, children }: InfoTipProps) {
  const { t } = useTranslation()
  const tipId = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tipRef = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<number | undefined>(undefined)
  const [open, setOpen] = useState(false)
  const [pinned, setPinned] = useState(false)
  const [placement, setPlacement] = useState<TipPlacement | null>(null)

  const cancelClose = () => window.clearTimeout(closeTimer.current)

  const show = () => {
    cancelClose()
    setOpen(true)
  }

  const hide = useCallback(() => {
    window.clearTimeout(closeTimer.current)
    setOpen(false)
    setPinned(false)
    setPlacement(null)
  }, [])

  const hideSoon = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || pinned) {
      return
    }
    cancelClose()
    closeTimer.current = window.setTimeout(hide, CLOSE_DELAY_MS)
  }

  const showOnHover = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      show()
    }
  }

  useLayoutEffect(() => {
    if (!open) {
      return
    }
    const place = () => {
      const button = buttonRef.current
      const tip = tipRef.current
      if (!button || !tip) {
        return
      }
      const anchor = button.getBoundingClientRect()
      setPlacement(
        placeTip(
          { top: anchor.top, left: anchor.left, width: anchor.width, height: anchor.height },
          { width: tip.offsetWidth, height: tip.offsetHeight },
          { width: window.innerWidth, height: window.innerHeight },
        ),
      )
    }
    place()
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
    }
  }, [open])

  useEffect(() => {
    if (!open) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        hide()
      }
    }
    const onPointerDown = (event: globalThis.PointerEvent) => {
      const target = event.target as Node
      if (!buttonRef.current?.contains(target) && !tipRef.current?.contains(target)) {
        hide()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [open, hide])

  useEffect(() => () => window.clearTimeout(closeTimer.current), [])

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-label={t('common.moreAbout', { label })}
        aria-describedby={tipId}
        className="inline-grid size-5 shrink-0 place-items-center rounded-sm align-middle text-muted-foreground transition-colors hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-foreground"
        onPointerEnter={showOnHover}
        onPointerLeave={hideSoon}
        onFocus={show}
        onBlur={hide}
        onClick={() => {
          if (open && pinned) {
            hide()
            return
          }
          setPinned(true)
          show()
        }}
      >
        <Info aria-hidden className="size-3.5" strokeWidth={2} />
      </button>
      {createPortal(
        <div
          ref={tipRef}
          id={tipId}
          role="tooltip"
          hidden={!open}
          onPointerEnter={showOnHover}
          onPointerLeave={hideSoon}
          style={{
            top: placement?.top ?? 0,
            left: placement?.left ?? 0,
            visibility: placement ? 'visible' : 'hidden',
          }}
          className="fixed z-50 w-max max-w-[min(20rem,calc(100vw-1rem))] rounded-md bg-foreground px-3 py-2 text-left text-xs leading-5 font-normal text-background"
        >
          {children}
        </div>,
        document.body,
      )}
    </>
  )
}
