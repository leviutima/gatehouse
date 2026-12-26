import { Button } from '@leviutima/ds'
import { useRouter } from '@tanstack/react-router'
import { X } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { useUsersQuery } from '@/entities/user'
import { keepOnScreen, placeCard } from '../lib/place-card/place-card.ts'
import type { CardPosition } from '../lib/place-card/place-card.ts'
import { useTargetBox } from '../lib/use-target-box/use-target-box.ts'
import { TOUR_REALM, tourSteps } from '../model/tour-steps/tour-steps.ts'
import type { TourStep } from '../model/tour-steps/tour-steps.ts'

const steps: readonly TourStep[] = tourSteps
const SPOTLIGHT_PADDING = 6

interface ConsoleTourProps {
  username: string
  onClose(): void
}

export function ConsoleTour({ username, onClose }: ConsoleTourProps) {
  const { t, i18n } = useTranslation()
  const router = useRouter()
  const titleId = useId()
  const bodyId = useId()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const cardRef = useRef<HTMLDivElement>(null)
  const nextRef = useRef<HTMLButtonElement>(null)
  const [startHref] = useState(() => router.state.location.href)
  const [index, setIndex] = useState(0)
  const [position, setPosition] = useState<CardPosition | null>(null)
  const { data } = useUsersQuery(TOUR_REALM, { offset: 0, limit: 20, search: username })

  const step = steps[index]
  const first = index === 0
  const last = index === steps.length - 1
  const path = step.path?.({ userId: data?.users.find((user) => user.username === username)?.id })
  const box = useTargetBox(step.id, step.target)
  const placed = position !== null

  useEffect(() => {
    const dialog = dialogRef.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])

  useEffect(() => {
    if (placed) {
      nextRef.current?.focus()
    }
  }, [placed])

  useEffect(() => {
    if (path && router.state.location.pathname !== path) {
      router.history.replace(path)
    }
  }, [path, router])

  useLayoutEffect(() => {
    const card = cardRef.current
    if (!card) {
      return
    }
    const place = () => {
      const size = { width: card.offsetWidth, height: card.offsetHeight }
      const viewport = { width: window.innerWidth, height: window.innerHeight }
      setPosition((current) =>
        box === undefined
          ? current && keepOnScreen(current, size, viewport)
          : placeCard(box, size, viewport),
      )
    }
    place()
    window.addEventListener('resize', place)
    return () => window.removeEventListener('resize', place)
  }, [box, step.id, i18n.language])

  const leave = (href: string) => {
    router.history.replace(href)
    onClose()
  }
  const close = () => leave(startHref)
  const back = () => setIndex((current) => Math.max(0, current - 1))
  const next = () => (last ? close() : setIndex(index + 1))

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight' && !last) {
      next()
    }
    if (event.key === 'ArrowLeft') {
      back()
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      className="fixed inset-0 m-0 size-full max-h-none max-w-none overflow-hidden bg-transparent backdrop:bg-transparent"
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onKeyDown={onKeyDown}
    >
      {box ? (
        <div
          aria-hidden
          style={{
            top: box.top - SPOTLIGHT_PADDING,
            left: box.left - SPOTLIGHT_PADDING,
            width: box.width + SPOTLIGHT_PADDING * 2,
            height: box.height + SPOTLIGHT_PADDING * 2,
          }}
          className="fixed rounded-lg shadow-[0_0_0_200vmax_rgb(0_0_0/0.55)] outline-2 outline-white/80"
        />
      ) : (
        <div aria-hidden className="fixed inset-0 bg-black/55" />
      )}
      <div
        ref={cardRef}
        style={{
          top: position?.top ?? 0,
          left: position?.left ?? 0,
          visibility: placed ? 'visible' : 'hidden',
        }}
        className="fixed flex max-h-[calc(100dvh-2rem)] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-y-auto rounded-xl border border-border bg-background text-foreground shadow-2xl transition-[top,left] duration-200 ease-out motion-reduce:transition-none"
      >
        <div className="flex items-center justify-between gap-3 pt-3 pr-3 pl-5">
          <p className="text-xs text-muted-foreground tabular-nums">
            {t('tour.progress', { step: index + 1, total: steps.length })}
          </p>
          <Button variant="ghost" size="sm" aria-label={t('tour.close')} onClick={close}>
            <X className="size-4" />
          </Button>
        </div>
        <div aria-live="polite" className="px-5 pt-1 pb-5">
          <h2 id={titleId} className="text-base font-semibold">
            {t(`tour.steps.${step.id}.title`)}
          </h2>
          <p
            id={bodyId}
            className="mt-2 text-sm leading-6 whitespace-pre-line text-muted-foreground"
          >
            {t(`tour.steps.${step.id}.body`)}
            {step.target && box === null && `\n\n${t('tour.smallScreen')}`}
          </p>
        </div>
        <div aria-hidden className="h-0.5 shrink-0 bg-subtle-hover">
          <div
            style={{ width: `${((index + 1) / steps.length) * 100}%` }}
            className="h-full bg-foreground transition-[width] duration-200 motion-reduce:transition-none"
          />
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3">
          <span className="mr-auto">
            <Button variant="ghost" size="sm" onClick={first ? close : back}>
              {first ? t('tour.notNow') : t('tour.back')}
            </Button>
          </span>
          {last && (
            <Button variant="secondary" size="sm" onClick={() => leave('/realms/new')}>
              {t('tour.createRealm')}
            </Button>
          )}
          <Button ref={nextRef} size="sm" onClick={next}>
            {first ? t('tour.begin') : last ? t('tour.done') : t('tour.next')}
          </Button>
        </div>
      </div>
    </dialog>
  )
}
