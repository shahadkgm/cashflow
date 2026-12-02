const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const inrWholeFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

/**
 * Formats integer paise into Indian Rupee notation (e.g. 12500050 -> "₹1,25,000.50").
 */
export function formatINR(
  paise: number,
  options?: { showSign?: boolean; wholeOnly?: boolean },
): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0
  const absRupees = Math.abs(safePaise) / 100
  const formatted = options?.wholeOnly
    ? inrWholeFormatter.format(Math.round(absRupees))
    : inrFormatter.format(absRupees)

  if (safePaise < 0) {
    return `-${formatted}`
  }
  if (safePaise > 0 && options?.showSign) {
    return `+${formatted}`
  }
  return formatted
}

/**
 * Formats integer paise into plain Indian number grouping without currency symbol (e.g. for PDF tables).
 * Shows decimals only when paise remainder is non-zero.
 */
export function formatIndianNumberPlain(paise: number): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0
  const sign = safePaise < 0 ? '-' : ''
  const absPaise = Math.abs(safePaise)
  const hasFraction = absPaise % 100 !== 0
  const formatted = new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: hasFraction ? 2 : 0,
  }).format(absPaise / 100)
  return `${sign}${formatted}`
}

/**
 * Formats integer paise for compact chart axes (e.g. ₹1.2L, ₹45K).
 */
export function formatCompactINR(paise: number): string {
  const rupees = (Number.isFinite(paise) ? Math.trunc(paise) : 0) / 100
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
 * Converts integer paise to a clean decimal string for form inputs (e.g. 10050 -> "100.50").
 */
export function paiseToRupeesString(paise: number): string {
  const safePaise = Number.isFinite(paise) ? Math.trunc(paise) : 0
  const sign = safePaise < 0 ? '-' : ''
  const abs = Math.abs(safePaise)
  const rupees = Math.floor(abs / 100)
  const rem = abs % 100
  return `${sign}${rupees}.${String(rem).padStart(2, '0')}`
}

/**
 * Parses a decimal Rupee amount (string or number) into exact integer paise without IEEE-754 drift.
 * Throws an Error if invalid or exceeds safe integer bounds.
 */
export function rupeesToPaise(input: string | number): number {
  const raw = typeof input === 'number' ? String(input) : input.trim().replaceAll(',', '')
  if (!raw) {
    throw new Error('Amount is required')
  }
  const match = /^([+-])?(\d+)(?:\.(\d+))?$/.exec(raw)
  if (!match) {
    throw new Error('Invalid monetary amount format')
  }
  const sign = match[1] === '-' ? -1 : 1
  const wholePart = match[2] ?? '0'
  const fracPart = match[3] ?? ''
  if (fracPart.length > 2) {
    throw new Error('Amount can have at most 2 decimal places (paise)')
  }
  const paddedFrac = fracPart.padEnd(2, '0')
  const paise = sign * (Number(wholePart) * 100 + Number(paddedFrac))
  if (!Number.isSafeInteger(paise)) {
    throw new Error('Amount exceeds maximum supported value')
  }
  return paise
}

/**
 * Safely parses user decimal input to paise, returning null if invalid.
 */
export function tryRupeesToPaise(input: string | number): number | null {
  try {
    return rupeesToPaise(input)
  } catch {
    return null
  }
}
