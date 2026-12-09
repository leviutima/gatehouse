const units = [
  { seconds: 86_400, unit: 'day' },
  { seconds: 3_600, unit: 'hour' },
  { seconds: 60, unit: 'minute' },
  { seconds: 1, unit: 'second' },
] as const

export function formatDuration(totalSeconds: number, locale?: string): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return ''
  }
  const parts: string[] = []
  let rest = Math.floor(totalSeconds)
  for (const { seconds, unit } of units) {
    const amount = Math.floor(rest / seconds)
    if (amount > 0) {
      parts.push(
        new Intl.NumberFormat(locale, {
          style: 'unit',
          unit,
          unitDisplay: 'short',
        }).format(amount),
      )
      rest -= amount * seconds
    }
  }
  return parts.join(' ')
}

export function secondsToMinutes(seconds: number): number {
  return seconds / 60
}

export function minutesToSeconds(minutes: number): number {
  return Math.round(minutes * 60)
}
