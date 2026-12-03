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
  paiseToRupeesString,
  rupeesToPaise,
} from '@/shared/utils/money'

describe('Money (3-Decimal Milli-Rupee) Precision & INR Formatting', () => {
  it('converts decimal rupees (up to 3 decimals) to exact integer units without IEEE-754 drift', () => {
    expect(rupeesToPaise('100.50')).toBe(100500)
    expect(rupeesToPaise('100.5')).toBe(100500)
    expect(rupeesToPaise('100.125')).toBe(100125)
    expect(rupeesToPaise('.125')).toBe(125)
    expect(rupeesToPaise('.50')).toBe(500)
    expect(rupeesToPaise('.5')).toBe(500)
    expect(rupeesToPaise('100.')).toBe(100000)
    expect(rupeesToPaise('19.99')).toBe(19990)
    expect(rupeesToPaise('₹ 1,25,000.75')).toBe(125000750)
    expect(rupeesToPaise('500')).toBe(500000)
    expect(rupeesToPaise('0.001')).toBe(1)
    expect(() => rupeesToPaise('10.1234')).toThrow()
    expect(() => rupeesToPaise('abc')).toThrow()
  })

  it('formats units in Indian numbering system with 2 or 3 decimals', () => {
    expect(formatINR(125000000)).toBe('₹1,25,000.00')
    expect(formatINR(100500)).toBe('₹100.50')
    expect(formatINR(100125)).toBe('₹100.125')
    expect(formatINR(-500000)).toBe('-₹500.00')
    expect(formatINR(500000, { showSign: true })).toBe('+₹500.00')
    expect(paiseToRupeesString(100500)).toBe('100.50')
    expect(paiseToRupeesString(100125)).toBe('100.125')
    expect(formatIndianNumberPlain(100000)).toBe('100')
    expect(formatIndianNumberPlain(100500)).toBe('100.50')
    expect(formatIndianNumberPlain(100125)).toBe('100.125')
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
