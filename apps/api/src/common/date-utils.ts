export function parseDateOnlyOrThrow(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error('Invalid date format')
  }

  const [yearRaw, monthRaw, dayRaw] = value.split('-')
  const year = Number(yearRaw)
  const month = Number(monthRaw)
  const day = Number(dayRaw)

  return new Date(year, month - 1, day, 0, 0, 0, 0)
}

export function dayRangeLocal(value: string): { start: Date; end: Date } {
  const start = parseDateOnlyOrThrow(value)
  const end = new Date(start)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
}

export function endOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999)
}

export function dateKeyLocal(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function addDays(date: Date, amount: number): Date {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

export function enumerateDays(from: Date, to: Date): Date[] {
  const result: Date[] = []
  const current = startOfDay(from)
  const end = startOfDay(to)

  while (current.getTime() <= end.getTime()) {
    result.push(new Date(current))
    current.setDate(current.getDate() + 1)
  }

  return result
}

export function weekdayMonBased(date: Date): number {
  const jsDay = date.getDay()
  return jsDay === 0 ? 7 : jsDay
}

export function weekRangeFromMonday(monday: Date): { start: Date; end: Date } {
  const start = startOfDay(monday)
  const end = addDays(start, 6)
  end.setHours(23, 59, 59, 999)
  return { start, end }
}

export function isTimeFormatValid(value: string): boolean {
  return /^\d{2}:\d{2}$/.test(value)
}
