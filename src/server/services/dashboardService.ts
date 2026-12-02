import { ObjectId } from 'mongodb'
import type {
  ChartGranularity,
  DashboardChartSeriesPoint,
  DashboardSummaryDTO,
} from '@/shared/types/finance'
import {
  addDaysToDateKey,
  formatMonthLabel,
  formatShortDate,
  getMonthRangeIST,
  getPreviousMonthRangeIST,
  getTodayISTDateKey,
  getWeekRangeIST,
} from '@/shared/utils/date'
import { cashRepository } from '../repositories/cashRepository'
import { categoryRepository } from '../repositories/categoryRepository'
import { expenseRepository } from '../repositories/expenseRepository'
import { incomeRepository } from '../repositories/incomeRepository'
import { khataRepository } from '../repositories/khataRepository'
import { cashService } from './cashService'
import { partyService } from './partyService'
import { reminderService } from './reminderService'
import { transactionService } from './transactionService'

export const dashboardService = {
  async getSummary(
    ownerId: ObjectId,
    todayKey: string = getTodayISTDateKey(),
  ): Promise<DashboardSummaryDTO> {
    const yesterdayKey = addDaysToDateKey(todayKey, -1)
    const monthRange = getMonthRangeIST(todayKey)
    const prevMonthRange = getPreviousMonthRangeIST(todayKey)

    const [
      partyPortfolio,
      cashSummary,
      yesterdayCash,
      monthIncomePaise,
      monthExpensePaise,
      prevMonthIncomePaise,
      prevMonthExpensePaise,
      todayIncomeDocs,
      todayExpenseDocs,
      todayKhataDocs,
      monthExpenseDocs,
      expenseCategories,
      allReminders,
      recentPage,
    ] = await Promise.all([
      partyService.getAllActivePartySummaries(ownerId),
      cashService.getSummary(ownerId, todayKey),
      cashRepository.aggregateTotals(ownerId, {
        startDateKey: yesterdayKey,
        endDateKey: yesterdayKey,
      }),
      incomeRepository.sumInDateRange(
        ownerId,
        monthRange.startDateKey,
        monthRange.endDateKey,
      ),
      expenseRepository.sumInDateRange(
        ownerId,
        monthRange.startDateKey,
        monthRange.endDateKey,
      ),
      incomeRepository.sumInDateRange(
        ownerId,
        prevMonthRange.startDateKey,
        prevMonthRange.endDateKey,
      ),
      expenseRepository.sumInDateRange(
        ownerId,
        prevMonthRange.startDateKey,
        prevMonthRange.endDateKey,
      ),
      incomeRepository.listInDateRange(ownerId, todayKey, todayKey),
      expenseRepository.listInDateRange(ownerId, todayKey, todayKey),
      khataRepository.listByOwner(ownerId, {
        startDateKey: todayKey,
        endDateKey: todayKey,
      }),
      expenseRepository.listInDateRange(
        ownerId,
        monthRange.startDateKey,
        monthRange.endDateKey,
      ),
      categoryRepository.listByOwner(ownerId, 'expense'),
      reminderService.listReminders(ownerId, todayKey),
      transactionService.listUnified(ownerId, {
        source: 'all',
        flow: 'all',
        sortOrder: 'newest',
        page: 1,
        pageSize: 8,
      }),
    ])

    const netMonthlyBalancePaise = monthIncomePaise - monthExpensePaise
    const prevMonthNetBalancePaise = prevMonthIncomePaise - prevMonthExpensePaise

    const todayIncomePaise = todayIncomeDocs.reduce((acc, d) => acc + d.amountPaise, 0)
    const todayExpensePaise = todayExpenseDocs.reduce((acc, d) => acc + d.amountPaise, 0)
    let todayKhataGivenPaise = 0
    let todayKhataGotPaise = 0
    for (const k of todayKhataDocs) {
      if (k.type === 'you_gave') todayKhataGivenPaise += k.amountPaise
      else todayKhataGotPaise += k.amountPaise
    }

    const todayCashCount = await cashRepository.listByDate(ownerId, todayKey)

    const catColorMap = new Map(
      expenseCategories.map((c) => [c.name.toLowerCase(), c.color]),
    )
    const expenseByCat = new Map<string, number>()
    for (const exp of monthExpenseDocs) {
      expenseByCat.set(
        exp.categoryName,
        (expenseByCat.get(exp.categoryName) ?? 0) + exp.amountPaise,
      )
    }

    const fallbackColors = [
      '#5537EE',
      '#10B981',
      '#F97316',
      '#0EA5E9',
      '#EC4899',
      '#EAB308',
      '#8B5CF6',
      '#64748B',
    ]

    const expenseBreakdown = Array.from(expenseByCat.entries())
      .map(([categoryName, amountPaise], idx) => ({
        categoryName,
        color:
          catColorMap.get(categoryName.toLowerCase()) ??
          fallbackColors[idx % fallbackColors.length] ??
          '#64748B',
        amountPaise,
        percentage:
          monthExpensePaise > 0
            ? Math.round((amountPaise / monthExpensePaise) * 1000) / 10
            : 0,
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise)

    const topCustomersOutstanding = partyPortfolio.parties
      .filter((p) => p.type === 'customer' && p.netBalancePaise !== 0)
      .sort((a, b) => Math.abs(b.netBalancePaise) - Math.abs(a.netBalancePaise))
      .slice(0, 5)

    const topSuppliersOutstanding = partyPortfolio.parties
      .filter((p) => p.type === 'supplier' && p.netBalancePaise !== 0)
      .sort((a, b) => Math.abs(b.netBalancePaise) - Math.abs(a.netBalancePaise))
      .slice(0, 5)

    const upcomingReminders = allReminders
      .filter((r) => r.status !== 'paid')
      .slice(0, 5)

    const savingsRatePercent =
      monthIncomePaise > 0
        ? Math.round(((monthIncomePaise - monthExpensePaise) / monthIncomePaise) * 1000) /
          10
        : null

    return {
      totalReceivablePaise: partyPortfolio.totalReceivablePaise,
      totalPayablePaise: partyPortfolio.totalPayablePaise,
      todayCashInPaise: cashSummary.todayCashInPaise,
      todayCashOutPaise: cashSummary.todayCashOutPaise,
      currentCashBalancePaise: cashSummary.currentCashBalancePaise,
      monthIncomePaise,
      monthExpensePaise,
      netMonthlyBalancePaise,
      prevMonthIncomePaise,
      prevMonthExpensePaise,
      prevMonthNetBalancePaise,
      yesterdayCashInPaise: yesterdayCash.cashInPaise,
      yesterdayCashOutPaise: yesterdayCash.cashOutPaise,
      todaySummary: {
        dateKey: todayKey,
        cashInPaise: cashSummary.todayCashInPaise,
        cashOutPaise: cashSummary.todayCashOutPaise,
        incomePaise: todayIncomePaise,
        expensePaise: todayExpensePaise,
        khataGivenPaise: todayKhataGivenPaise,
        khataGotPaise: todayKhataGotPaise,
        transactionCount:
          todayCashCount.length +
          todayIncomeDocs.length +
          todayExpenseDocs.length +
          todayKhataDocs.length,
      },
      monthlySummary: {
        monthLabel: formatMonthLabel(monthRange.monthKey),
        incomePaise: monthIncomePaise,
        expensePaise: monthExpensePaise,
        netProfitPaise: netMonthlyBalancePaise,
        cashInPaise: cashSummary.monthCashInPaise,
        cashOutPaise: cashSummary.monthCashOutPaise,
        savingsRatePercent,
      },
      topCustomersOutstanding,
      topSuppliersOutstanding,
      upcomingReminders,
      recentTransactions: recentPage.items,
      expenseBreakdown,
      receivableVsPayable: {
        customerReceivablePaise: partyPortfolio.customerReceivablePaise,
        supplierPayablePaise: partyPortfolio.supplierPayablePaise,
        totalReceivablePaise: partyPortfolio.totalReceivablePaise,
        totalPayablePaise: partyPortfolio.totalPayablePaise,
      },
    }
  },

  async getChartSeries(
    ownerId: ObjectId,
    granularity: ChartGranularity,
    todayKey: string = getTodayISTDateKey(),
  ): Promise<DashboardChartSeriesPoint[]> {
    const buckets = buildPeriodBuckets(granularity, todayKey)
    const firstBucket = buckets[0]
    const lastBucket = buckets[buckets.length - 1]
    if (!firstBucket || !lastBucket) return []

    const [incomes, expenses, cashEntries] = await Promise.all([
      incomeRepository.listInDateRange(
        ownerId,
        firstBucket.startDateKey,
        lastBucket.endDateKey,
      ),
      expenseRepository.listInDateRange(
        ownerId,
        firstBucket.startDateKey,
        lastBucket.endDateKey,
      ),
      cashRepository.listInDateRange(
        ownerId,
        firstBucket.startDateKey,
        lastBucket.endDateKey,
      ),
    ])

    return buckets.map((bucket) => {
      let incomePaise = 0
      let expensePaise = 0
      let cashInPaise = 0
      let cashOutPaise = 0

      for (const item of incomes) {
        if (
          item.dateKey >= bucket.startDateKey &&
          item.dateKey <= bucket.endDateKey
        ) {
          incomePaise += item.amountPaise
        }
      }
      for (const item of expenses) {
        if (
          item.dateKey >= bucket.startDateKey &&
          item.dateKey <= bucket.endDateKey
        ) {
          expensePaise += item.amountPaise
        }
      }
      for (const item of cashEntries) {
        if (
          item.dateKey >= bucket.startDateKey &&
          item.dateKey <= bucket.endDateKey
        ) {
          if (item.type === 'cash_in') cashInPaise += item.amountPaise
          else cashOutPaise += item.amountPaise
        }
      }

      return {
        label: bucket.label,
        periodKey: bucket.periodKey,
        incomePaise,
        expensePaise,
        cashInPaise,
        cashOutPaise,
        netCashFlowPaise: cashInPaise - cashOutPaise,
      }
    })
  },
}

interface PeriodBucket {
  periodKey: string
  label: string
  startDateKey: string
  endDateKey: string
}

function buildPeriodBuckets(
  granularity: ChartGranularity,
  todayKey: string,
): PeriodBucket[] {
  if (granularity === 'daily') {
    // Last 14 days
    const buckets: PeriodBucket[] = []
    for (let i = 13; i >= 0; i--) {
      const key = addDaysToDateKey(todayKey, -i)
      buckets.push({
        periodKey: key,
        label: formatShortDate(key),
        startDateKey: key,
        endDateKey: key,
      })
    }
    return buckets
  }

  if (granularity === 'weekly') {
    // Last 8 weeks (Mon-Sun)
    const currentWeek = getWeekRangeIST(todayKey)
    const buckets: PeriodBucket[] = []
    for (let i = 7; i >= 0; i--) {
      const start = addDaysToDateKey(currentWeek.startDateKey, -i * 7)
      const end = addDaysToDateKey(start, 6)
      buckets.push({
        periodKey: start,
        label: formatShortDate(start),
        startDateKey: start,
        endDateKey: end,
      })
    }
    return buckets
  }

  if (granularity === 'monthly') {
    // Last 6 months
    const currentYear = Number(todayKey.slice(0, 4))
    const currentMonth = Number(todayKey.slice(5, 7))
    const buckets: PeriodBucket[] = []
    for (let i = 5; i >= 0; i--) {
      const totalMonths = currentYear * 12 + (currentMonth - 1) - i
      const y = Math.floor(totalMonths / 12)
      const m = (totalMonths % 12) + 1
      const monthKey = `${y}-${String(m).padStart(2, '0')}`
      const range = getMonthRangeIST(`${monthKey}-01`)
      buckets.push({
        periodKey: monthKey,
        label: formatMonthLabel(monthKey),
        startDateKey: range.startDateKey,
        endDateKey: range.endDateKey,
      })
    }
    return buckets
  }

  // yearly: last 5 calendar years
  const currentYear = Number(todayKey.slice(0, 4))
  const buckets: PeriodBucket[] = []
  for (let i = 4; i >= 0; i--) {
    const year = String(currentYear - i)
    buckets.push({
      periodKey: year,
      label: year,
      startDateKey: `${year}-01-01`,
      endDateKey: `${year}-12-31`,
    })
  }
  return buckets
}
