export function toKey(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export function addMonths(date: Date, amount: number): Date {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1)
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

export function isToday(date: Date): boolean {
  return isSameDay(date, new Date())
}

const longDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const weekdayFormatter = new Intl.DateTimeFormat('ru-RU', { weekday: 'long' })

const dayMonthFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'long',
})

const monthYearFormatter = new Intl.DateTimeFormat('ru-RU', {
  month: 'long',
  year: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric',
  month: 'short',
})

const monthShortFormatter = new Intl.DateTimeFormat('ru-RU', { month: 'short' })

export function formatLongDate(date: Date): string {
  const raw = longDateFormatter.format(date)
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

export function formatMonthYear(date: Date): string {
  const raw = monthYearFormatter.format(date)
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

export function formatShortDate(date: Date): string {
  return shortDateFormatter.format(date).replace('.', '')
}

export function formatWeekday(date: Date): string {
  const raw = weekdayFormatter.format(date)
  return raw.charAt(0).toUpperCase() + raw.slice(1)
}

export function formatDayMonth(date: Date): string {
  return dayMonthFormatter.format(date)
}

export function formatMonthShort(date: Date): string {
  return monthShortFormatter.format(date).replace('.', '')
}

export const WEEKDAYS_SHORT = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']

export function pluralize(
  count: number,
  one: string,
  few: string,
  many: string,
): string {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return one
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few
  return many
}

export function getMonthGrid(year: number, month: number): Date[] {
  const firstDay = new Date(year, month, 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const start = addDays(firstDay, -mondayOffset)
  return Array.from({ length: 42 }, (_, i) => addDays(start, i))
}
