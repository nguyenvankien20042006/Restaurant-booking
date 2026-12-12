export function formatVnd(amount: number, locale: 'vi' | 'en' = 'vi'): string {
  const formatter = new Intl.NumberFormat(locale === 'en' ? 'en' : 'vi-VN', {
    maximumFractionDigits: 4,
  })
  return `${formatter.format(amount)} VND`
}

export function formatDateTimeVi(isoTimestamp: string): string {
  const date = new Date(isoTimestamp)
  if (Number.isNaN(date.getTime())) return isoTimestamp
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}
