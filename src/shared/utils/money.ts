export const AMOUNT_SCALE = 10000 as const

const inrTwoDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const inrThreeDecimalFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
})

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
 * Formats integer 1/10,000-rupee units (1 INR = 10,000 units) into Indian Rupee notation.
 * Shows 4 decimals when the 4th digit is non-zero, 3 decimals when the 3rd is non-zero,
 * and 2 decimals otherwise, or respects `minDecimals` (2..4) to preserve trailing zeros.
 */
export function formatINR(
  units: number,
  options?: { showSign?: boolean; wholeOnly?: boolean; minDecimals?: number },
): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const absUnits = Math.abs(safeUnits)
  const absRupees = absUnits / AMOUNT_SCALE
  const hasFourthDecimal = absUnits % 10 !== 0
  const hasThirdDecimal = absUnits % 100 !== 0
  const needed = hasFourthDecimal ? 4 : hasThirdDecimal ? 3 : 2
  const digits = Math.min(4, Math.max(needed, options?.minDecimals ?? 2))

  const formatted = options?.wholeOnly
    ? inrWholeFormatter.format(Math.round(absRupees))
    : digits === 4
      ? inrFourDecimalFormatter.format(absRupees)
      : digits === 3
        ? inrThreeDecimalFormatter.format(absRupees)
        : inrTwoDecimalFormatter.format(absRupees)

  if (safeUnits < 0) {
    return `-${formatted}`
  }
  if (safeUnits > 0 && options?.showSign) {
    return `+${formatted}`
  }
  return formatted
}

/**
 * Formats integer units (1 INR = 10,000 units) into plain Indian number grouping without currency symbol.
 * Shows 0, 2, 3, or 4 decimals depending on precision needed (or `minDecimals`).
 */
export function formatIndianNumberPlain(
  units: number,
  options?: { minDecimals?: number },
): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const sign = safeUnits < 0 ? '-' : ''
  const absUnits = Math.abs(safeUnits)
  const needed =
    absUnits % AMOUNT_SCALE === 0
      ? 0
      : absUnits % 10 !== 0
        ? 4
        : absUnits % 100 !== 0
          ? 3
          : 2
  const digits = Math.min(4, Math.max(needed, options?.minDecimals ?? 0))
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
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
 * Returns the number of decimal places (clamped to 2..4) typed in a rupee input string.
 * E.g. "12.600" -> 3, "12.65" -> 2, ".1300" -> 4, "100" -> 2.
 */
export function getInputDecimalPlaces(input: string): number {
  const cleaned = input.trim().replaceAll('₹', '').replaceAll(',', '').replaceAll(/\s+/g, '')
  const dotIdx = cleaned.indexOf('.')
  if (dotIdx < 0) return 2
  const fracLen = cleaned.length - dotIdx - 1
  return Math.min(4, Math.max(2, fracLen))
}

/**
 * Converts integer units (1 INR = 10,000 units) to a clean decimal string for form inputs.
 * E.g. 1001234 -> "100.1234", 1001250 -> "100.125", 1005000 -> "100.50", or respects `minDecimals`.
 */
export function paiseToRupeesString(units: number, minDecimals = 2): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const sign = safeUnits < 0 ? '-' : ''
  const abs = Math.abs(safeUnits)
  const rupees = Math.floor(abs / AMOUNT_SCALE)
  const rem = abs % AMOUNT_SCALE
  const needed = rem % 10 !== 0 ? 4 : rem % 100 !== 0 ? 3 : 2
  const digits = Math.min(4, Math.max(needed, minDecimals))
  if (digits === 4) {
    return `${sign}${rupees}.${String(rem).padStart(4, '0')}`
  }
  if (digits === 3) {
    return `${sign}${rupees}.${String(Math.floor(rem / 10)).padStart(3, '0')}`
  }
  return `${sign}${rupees}.${String(Math.floor(rem / 100)).padStart(2, '0')}`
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
