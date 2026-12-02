import { APP_TIMEZONE, type ReminderStatus } from '../constants/finance'

const DATE_KEY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/

const istDateKeyFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: APP_TIMEZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const displayDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const shortDateFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: 'short',
})

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
})

const monthYearFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIMEZONE,
  month: 'short',
  year: 'numeric',
})

/**
 * Returns today's date in Asia/Kolkata as "YYYY-MM-DD".
 */
export function getTodayISTDateKey(now: Date = new Date()): string {
  return istDateKeyFormatter.format(now)
}

/**
 * Converts a Date object into an Asia/Kolkata "YYYY-MM-DD" string.
 */
export function toISTDateKey(date: Date): string {
  return istDateKeyFormatter.format(date)
}

/**
 * Validates that a string is a real calendar date formatted as "YYYY-MM-DD".
 */
export function isValidDateKey(value: string): boolean {
  const match = DATE_KEY_REGEX.exec(value)
  if (!match) return false
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return false
  const probe = new Date(Date.UTC(year, month - 1, day))
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  )
}

/**
 * Converts an IST "YYYY-MM-DD" string into a UTC Date at IST midnight (00:00:00+05:30).
 */
export function dateKeyToISTMidnightDate(dateKey: string): Date {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Invalid date key: ${dateKey}`)
  }
  return new Date(`${dateKey}T00:00:00.000+05:30`)
}

/**
 * Adds (or subtracts) calendar days to a "YYYY-MM-DD" key.
 */
export function addDaysToDateKey(dateKey: string, days: number): string {
  const match = DATE_KEY_REGEX.exec(dateKey)
  if (!match) throw new Error(`Invalid date key: ${dateKey}`)
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  dt.setUTCDate(dt.getUTCDate() + days)
  const y = dt.getUTCFullYear()
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0')
  const d = String(dt.getUTCDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Returns the [startDateKey, endDateKey] of the month containing `dateKey` (inclusive).
 */
export function getMonthRangeIST(dateKey: string = getTodayISTDateKey()): {
  startDateKey: string
  endDateKey: string
  monthKey: string
} {
  const match = DATE_KEY_REGEX.exec(dateKey)
  if (!match) throw new Error(`Invalid date key: ${dateKey}`)
  const year = Number(match[1])
  const month = Number(match[2])
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const monthStr = String(month).padStart(2, '0')
  return {
    startDateKey: `${year}-${monthStr}-01`,
    endDateKey: `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`,
    monthKey: `${year}-${monthStr}`,
  }
}

/**
 * Returns the previous calendar month's range relative to `dateKey`.
 */
export function getPreviousMonthRangeIST(dateKey: string = getTodayISTDateKey()): {
  startDateKey: string
  endDateKey: string
  monthKey: string
} {
  const match = DATE_KEY_REGEX.exec(dateKey)
  if (!match) throw new Error(`Invalid date key: ${dateKey}`)
  const year = Number(match[1])
  const month = Number(match[2])
  const prevYear = month === 1 ? year - 1 : year
  const prevMonth = month === 1 ? 12 : month - 1
  return getMonthRangeIST(`${prevYear}-${String(prevMonth).padStart(2, '0')}-01`)
}

/**
 * Returns Monday-Sunday week range in IST containing `dateKey`.
 */
export function getWeekRangeIST(dateKey: string = getTodayISTDateKey()): {
  startDateKey: string
  endDateKey: string
} {
  const match = DATE_KEY_REGEX.exec(dateKey)
  if (!match) throw new Error(`Invalid date key: ${dateKey}`)
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])))
  const dayOfWeek = dt.getUTCDay() // 0 = Sun, 1 = Mon ...
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek
  const startDateKey = addDaysToDateKey(dateKey, diffToMonday)
  const endDateKey = addDaysToDateKey(startDateKey, 6)
  return { startDateKey, endDateKey }
}

/**
 * Returns calendar year range [YYYY-01-01, YYYY-12-31].
 */
export function getYearRangeIST(dateKey: string = getTodayISTDateKey()): {
  startDateKey: string
  endDateKey: string
} {
  const year = dateKey.slice(0, 4)
  return {
    startDateKey: `${year}-01-01`,
    endDateKey: `${year}-12-31`,
  }
}

export function formatDisplayDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey
  return displayDateFormatter.format(dateKeyToISTMidnightDate(dateKey))
}

export function formatShortDate(dateKey: string): string {
  if (!isValidDateKey(dateKey)) return dateKey
  return shortDateFormatter.format(dateKeyToISTMidnightDate(dateKey))
}

export function formatMonthLabel(monthKey: string): string {
  const candidate = `${monthKey}-01`
  if (!isValidDateKey(candidate)) return monthKey
  return monthYearFormatter.format(dateKeyToISTMidnightDate(candidate))
}

const timeOnlyFormatter = new Intl.DateTimeFormat('en-IN', {
  timeZone: APP_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hour12: true,
})

/**
 * Formats dateKey as "05-Nov-2026" for PDF statements.
 */
export function formatPdfDate(dateKey: string): string {
  return formatDisplayDate(dateKey).replaceAll(' ', '-')
}

export function formatTimeIST(isoString: string): string {
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return ''
  return timeOnlyFormatter.format(parsed).toUpperCase()
}

export function formatDateTimeIST(isoString: string): string {
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return isoString
  return dateTimeFormatter.format(parsed)
}

/**
 * Computes reminder status relative to IST today.
 */
export function computeReminderStatus(
  dueDateKey: string,
  completedAt: string | null,
  todayKey: string = getTodayISTDateKey(),
): ReminderStatus {
  if (completedAt) return 'paid'
  if (dueDateKey < todayKey) return 'overdue'
  const soonThreshold = addDaysToDateKey(todayKey, 3)
  if (dueDateKey <= soonThreshold) return 'due_soon'
  return 'pending'
}
