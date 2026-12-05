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
