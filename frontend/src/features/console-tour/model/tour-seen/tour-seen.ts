const TOUR_SEEN_KEY = 'gatehouse.tour-seen'

type SeenStorage = Pick<Storage, 'getItem' | 'setItem'>

export function isTourSeen(storage: () => SeenStorage): boolean {
  try {
    return storage().getItem(TOUR_SEEN_KEY) !== null
  } catch {
    return true
  }
}

export function markTourSeen(storage: () => SeenStorage): void {
  try {
    storage().setItem(TOUR_SEEN_KEY, 'yes')
  } catch {
    return
  }
}
