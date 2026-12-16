export function formatVnd(amount: number, locale: 'vi' | 'en' = 'vi'): string {
  const formatter = new Intl.NumberFormat(locale === 'en' ? 'en' : 'vi-VN', {
    maximumFractionDigits: 4,
  })
  return `${formatter.format(amount)} VND`
}

export function formatDateTimeVi(isoTimestamp: string, timeZone?: string): string {
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return isoTimestamp
  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone, day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  })
  const parts = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]))
  return `${parts.day}/${parts.month}/${parts.year} ${parts.hour}:${parts.minute}`
}
