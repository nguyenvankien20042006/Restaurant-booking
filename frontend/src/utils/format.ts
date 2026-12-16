export function formatVnd(amount: number | string, locale: 'vi' | 'en' = 'vi'): string {
  const formatter = new Intl.NumberFormat(locale === 'en' ? 'en' : 'vi-VN', {
    maximumFractionDigits: 4,
  })
  if (typeof amount === 'string') {
    const [whole, decimals = ''] = amount.split('.')
    const fraction = decimals.replace(/0+$/, '')
    const separator = locale === 'en' ? '.' : ','
    return `${formatter.format(BigInt(whole))}${fraction ? separator + fraction : ''} VND`
  }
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
