export const AMOUNT_SCALE = 10000 as const

const inrFourDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 4,
  maximumFractionDigits: 4,
})

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/**
 * Formats integer 1/10,000-rupee units (1 INR = 10,000 units) into Indian Rupee notation
 * with fixed 4 decimal places (e.g. 1005000 -> "₹100.5000", 1001234 -> "₹100.1234").
 */
export function formatINR(
  units: number,
  options?: { showSign?: boolean; wholeOnly?: boolean },
): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const absUnits = Math.abs(safeUnits)
  const absRupees = absUnits / AMOUNT_SCALE

  const formatted = options?.wholeOnly
    ? inrWholeFormatter.format(Math.round(absRupees))
    : inrFourDecimalFormatter.format(absRupees)

  if (safeUnits < 0) {
    return `-${formatted}`
  }
  if (safeUnits > 0 && options?.showSign) {
    return `+${formatted}`
  }
  return formatted
}

/**
 * Formats integer units (1 INR = 10,000 units) into plain Indian number grouping without currency symbol,
 * always showing 4 decimal places without trimming trailing zeros.
 */
export function formatIndianNumberPlain(units: number): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const sign = safeUnits < 0 ? '-' : ''
  const absUnits = Math.abs(safeUnits)
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(absUnits / AMOUNT_SCALE)
  return `${sign}${formatted}`
}

/**
 * Formats integer units for compact chart axes (e.g. ₹1.2L, ₹45K).
 */
export function formatCompactINR(units: number): string {
  const rupees = (Number.isFinite(units) ? Math.trunc(units) : 0) / AMOUNT_SCALE
  const abs = Math.abs(rupees)
  const sign = rupees < 0 ? '-' : ''
  if (abs >= 10_000_000) {
    return `${sign}₹${(abs / 10_000_000).toFixed(1)}Cr`
  }
  if (abs >= 100_000) {
    return `${sign}₹${(abs / 100_000).toFixed(1)}L`
  }
  if (abs >= 1_000) {
    return `${sign}₹${(abs / 1_000).toFixed(1)}K`
  }
  return `${sign}₹${Math.round(abs)}`
}

/**
 * Converts integer units (1 INR = 10,000 units) to a 4-decimal string for form inputs
 * without trimming trailing zeros (e.g. 1001234 -> "100.1234", 1005000 -> "100.5000").
 */
export function paiseToRupeesString(units: number): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const sign = safeUnits < 0 ? '-' : ''
  const abs = Math.abs(safeUnits)
  const rupees = Math.floor(abs / AMOUNT_SCALE)
  const rem = abs % AMOUNT_SCALE
  return `${sign}${rupees}.${String(rem).padStart(4, '0')}`
}

/**
 * Parses a decimal Rupee amount (string or number) into exact integer units (1 INR = 10,000)
 * without IEEE-754 drift. Supports up to 4 decimal places (e.g. "100.1234", ".50", "100.").
 */
export function rupeesToPaise(input: string | number): number {
  const raw =
    typeof input === 'number'
      ? String(input)
      : input.trim().replaceAll('₹', '').replaceAll(',', '').replaceAll(/\s+/g, '')
  if (!raw) {
    throw new Error('Amount is required')
  }
  const match = /^([+-])?(?:(\d+)(?:\.(\d*))?|\.(\d+))$/.exec(raw)
  if (!match) {
    throw new Error('Invalid monetary amount format (e.g. 100.1234)')
  }
  const sign = match[1] === '-' ? -1 : 1
  const wholePart = match[2] ?? '0'
  const fracPart = match[3] ?? match[4] ?? ''
  if (fracPart.length > 4) {
    throw new Error('Amount can have at most 4 decimal places')
  }
  const paddedFrac = fracPart.padEnd(4, '0')
  const units = sign * (Number(wholePart) * AMOUNT_SCALE + Number(paddedFrac))
  if (!Number.isSafeInteger(units)) {
    throw new Error('Amount exceeds maximum supported value')
  }
  return units
}

/**
 * Safely parses user decimal input to integer units, returning null if invalid.
 */
export function tryRupeesToPaise(input: string | number): number | null {
  try {
    return rupeesToPaise(input)
  } catch {
    return null
  }
}
