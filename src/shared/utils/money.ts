export const AMOUNT_SCALE = 1000 as const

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

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/**
 * Formats integer milli-rupee units (1 INR = 1000 units) into Indian Rupee notation.
 * Shows 3 decimals when the 3rd decimal digit is non-zero (e.g. 100125 -> "₹100.125"),
 * otherwise formats cleanly with 2 decimals (e.g. 125000500 -> "₹1,25,000.50").
 */
export function formatINR(
  units: number,
  options?: { showSign?: boolean; wholeOnly?: boolean },
): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const absUnits = Math.abs(safeUnits)
  const absRupees = absUnits / AMOUNT_SCALE
  const hasThirdDecimal = absUnits % 10 !== 0

  const formatted = options?.wholeOnly
    ? inrWholeFormatter.format(Math.round(absRupees))
    : hasThirdDecimal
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
 * Formats integer units (1 INR = 1000 units) into plain Indian number grouping without currency symbol.
 * Shows 0, 2, or 3 decimals depending on precision needed.
 */
export function formatIndianNumberPlain(units: number): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const sign = safeUnits < 0 ? '-' : ''
  const absUnits = Math.abs(safeUnits)
  const digits =
    absUnits % AMOUNT_SCALE === 0 ? 0 : absUnits % 10 === 0 ? 2 : 3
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
 * Converts integer units (1 INR = 1000 units) to a clean decimal string for form inputs.
 * E.g. 100125 -> "100.125", 100500 -> "100.50", 100000 -> "100.00".
 */
export function paiseToRupeesString(units: number): string {
  const safeUnits = Number.isFinite(units) ? Math.trunc(units) : 0
  const sign = safeUnits < 0 ? '-' : ''
  const abs = Math.abs(safeUnits)
  const rupees = Math.floor(abs / AMOUNT_SCALE)
  const rem = abs % AMOUNT_SCALE
  if (rem % 10 !== 0) {
    return `${sign}${rupees}.${String(rem).padStart(3, '0')}`
  }
  return `${sign}${rupees}.${String(Math.floor(rem / 10)).padStart(2, '0')}`
}

/**
 * Parses a decimal Rupee amount (string or number) into exact integer milli-rupee units (1 INR = 1000)
 * without IEEE-754 drift. Supports up to 3 decimal places (e.g. "100.125", ".50", "100.").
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
    throw new Error('Invalid monetary amount format (e.g. 100.125)')
  }
  const sign = match[1] === '-' ? -1 : 1
  const wholePart = match[2] ?? '0'
  const fracPart = match[3] ?? match[4] ?? ''
  if (fracPart.length > 3) {
    throw new Error('Amount can have at most 3 decimal places')
  }
  const paddedFrac = fracPart.padEnd(3, '0')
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
