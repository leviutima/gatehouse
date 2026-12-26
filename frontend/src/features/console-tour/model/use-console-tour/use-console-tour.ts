import { useCallback, useState } from 'react'
import { isTourSeen, markTourSeen } from '../tour-seen/tour-seen.ts'

const storage = () => window.localStorage

export function useConsoleTour() {
  const [open, setOpen] = useState(() => !isTourSeen(storage))

  const start = useCallback(() => setOpen(true), [])
  const close = useCallback(() => {
    markTourSeen(storage)
    setOpen(false)
  }, [])

  return { open, start, close }
}
