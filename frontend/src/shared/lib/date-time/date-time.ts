interface DateTimeOptions {
  locale?: string
  timeZone?: string
}

export function formatDateTime(
  iso: string,
  { locale, timeZone }: DateTimeOptions = {},
): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone,
  }).format(date)
}

export function formatDate(iso: string, { locale, timeZone }: DateTimeOptions = {}): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone }).format(date)
}

interface ShortInstantOptions extends DateTimeOptions {
  now?: Date
}

export function formatShortInstant(
  iso: string,
  { locale, timeZone, now = new Date() }: ShortInstantOptions = {},
): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) {
    return ''
  }
  const day = new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeZone })
  const sameDay = day.format(date) === day.format(now)
  const { hourCycle } = new Intl.DateTimeFormat(locale, {
    hour: 'numeric',
    timeZone,
  }).resolvedOptions()
  const twentyFourHours = hourCycle === 'h23' || hourCycle === 'h24'
  return new Intl.DateTimeFormat(locale, {
    ...(sameDay ? {} : { month: 'short', day: 'numeric' }),
    hour: twentyFourHours ? '2-digit' : 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(date)
}
