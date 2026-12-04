import { describe, expect, it } from 'vitest'
import { computePartyNetBalancePaise } from '@/server/services/partyService'
import { buildCsvString } from '@/shared/utils/csv'
import {
  addDaysToDateKey,
  computeReminderStatus,
  getMonthRangeIST,
  getWeekRangeIST,
  isValidDateKey,
} from '@/shared/utils/date'
import {
  formatIndianNumberPlain,
  formatINR,
  getInputDecimalPlaces,
  paiseToRupeesString,
  rupeesToPaise,
} from '@/shared/utils/money'

describe('Money (4-Decimal) Precision & INR Formatting', () => {
  it('converts decimal rupees (up to 4 decimals) to exact integer units without IEEE-754 drift', () => {
    expect(rupeesToPaise('100.50')).toBe(1005000)
    expect(rupeesToPaise('100.5')).toBe(1005000)
    expect(rupeesToPaise('100.125')).toBe(1001250)
    expect(rupeesToPaise('100.1234')).toBe(1001234)
    expect(rupeesToPaise('.1234')).toBe(1234)
    expect(rupeesToPaise('.50')).toBe(5000)
    expect(rupeesToPaise('.5')).toBe(5000)
    expect(rupeesToPaise('100.')).toBe(1000000)
    expect(rupeesToPaise('19.99')).toBe(199900)
    expect(rupeesToPaise('₹ 1,25,000.75')).toBe(1250007500)
    expect(rupeesToPaise('500')).toBe(5000000)
    expect(rupeesToPaise('0.0001')).toBe(1)
    expect(() => rupeesToPaise('10.12345')).toThrow()
    expect(() => rupeesToPaise('abc')).toThrow()
  })

  it('formats units in Indian numbering system with 2, 3, or 4 decimals', () => {
    expect(formatINR(1250000000)).toBe('₹1,25,000.00')
    expect(formatINR(1005000)).toBe('₹100.50')
    expect(formatINR(1001250)).toBe('₹100.125')
    expect(formatINR(1001234)).toBe('₹100.1234')
    expect(formatINR(-5000000)).toBe('-₹500.00')
    expect(formatINR(5000000, { showSign: true })).toBe('+₹500.00')
    expect(paiseToRupeesString(1005000)).toBe('100.50')
    expect(paiseToRupeesString(1001250)).toBe('100.125')
    expect(paiseToRupeesString(1001234)).toBe('100.1234')
    expect(formatIndianNumberPlain(1000000)).toBe('100')
    expect(formatIndianNumberPlain(1005000)).toBe('100.50')
    expect(formatIndianNumberPlain(1001250)).toBe('100.125')
    expect(formatIndianNumberPlain(1001234)).toBe('100.1234')
    expect(getInputDecimalPlaces('12.600')).toBe(3)
    expect(getInputDecimalPlaces('12.650')).toBe(3)
    expect(getInputDecimalPlaces('12.65')).toBe(2)
    expect(getInputDecimalPlaces('.1300')).toBe(4)
    expect(formatINR(126000, { minDecimals: 3 })).toBe('₹12.600')
    expect(formatINR(126500, { minDecimals: 3 })).toBe('₹12.650')
    expect(formatINR(1300, { minDecimals: 4 })).toBe('₹0.1300')
    expect(paiseToRupeesString(126000, 3)).toBe('12.600')
  })
})

describe('IST Date Utilities & Reminder Status', () => {
  it('validates calendar dates and computes month/week boundaries', () => {
    expect(isValidDateKey('2026-02-28')).toBe(true)
    expect(isValidDateKey('2026-02-29')).toBe(false)
    expect(addDaysToDateKey('2026-12-01', 5)).toBe('2026-12-06')
    expect(getMonthRangeIST('2026-02-15')).toEqual({
      startDateKey: '2026-02-01',
      endDateKey: '2026-02-28',
      monthKey: '2026-02',
    })
    expect(getWeekRangeIST('2026-12-02')).toEqual({
      startDateKey: '2026-11-30',
      endDateKey: '2026-12-06',
    })
  })

  it('computes reminder status accurately', () => {
    expect(computeReminderStatus('2026-11-30', null, '2026-12-01')).toBe('overdue')
    expect(computeReminderStatus('2026-12-03', null, '2026-12-01')).toBe('due_soon')
    expect(computeReminderStatus('2026-12-10', null, '2026-12-01')).toBe('pending')
    expect(
      computeReminderStatus('2026-11-01', '2026-12-01T10:00:00Z', '2026-12-01'),
    ).toBe('paid')
  })
})

describe('Party Balance Formula & CSV Export Safety', () => {
  it('computes Tally Cash In minus Cash Out balances consistently', () => {
    expect(
      computePartyNetBalancePaise({
        openingBalancePaise: 50000,
        openingBalanceDirection: 'you_got',
        totalYouGavePaise: 30000,
        totalYouGotPaise: 100000,
      }),
    ).toBe(120000)

    expect(
      computePartyNetBalancePaise({
        openingBalancePaise: 20000,
        openingBalanceDirection: 'you_gave',
        totalYouGavePaise: 90000,
        totalYouGotPaise: 10000,
      }),
    ).toBe(-100000)
  })

  it('prevents CSV formula injection', () => {
    const csv = buildCsvString(['Note'], [['=SUM(A1:A2)']])
    expect(csv).toContain(`"'=SUM(A1:A2)"`)
  })
})
