import { ObjectId } from 'mongodb'
import type {
  DashboardChartSeriesPoint,
  ReportsOverviewDTO,
} from '@/shared/types/finance'
import {
  formatMonthLabel,
  formatShortDate,
  getMonthRangeIST,
  getTodayISTDateKey,
  getWeekRangeIST,
  getYearRangeIST,
} from '@/shared/utils/date'
import { cashRepository } from '../repositories/cashRepository'
import { expenseRepository } from '../repositories/expenseRepository'
import { incomeRepository } from '../repositories/incomeRepository'
import { cashService } from './cashService'
import { partyService } from './partyService'

export const reportService = {
  resolveDateRange(params: {
    preset: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'
    startDateKey?: string
    endDateKey?: string
    todayKey?: string
  }): { startDateKey: string; endDateKey: string } {
    const todayKey = params.todayKey ?? getTodayISTDateKey()
    switch (params.preset) {
      case 'daily':
        return { startDateKey: todayKey, endDateKey: todayKey }
      case 'weekly':
        return getWeekRangeIST(todayKey)
      case 'monthly': {
        const range = getMonthRangeIST(todayKey)
        return { startDateKey: range.startDateKey, endDateKey: range.endDateKey }
      }
      case 'yearly':
        return getYearRangeIST(todayKey)
      case 'custom': {
        const start = params.startDateKey ?? getMonthRangeIST(todayKey).startDateKey
        const end = params.endDateKey ?? todayKey
        return start <= end
          ? { startDateKey: start, endDateKey: end }
          : { startDateKey: end, endDateKey: start }
      }
    }
  },

  async getOverview(
    ownerId: ObjectId,
    params: {
      preset: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom'
      startDateKey?: string
      endDateKey?: string
    },
  ): Promise<ReportsOverviewDTO> {
    const { startDateKey, endDateKey } = this.resolveDateRange(params)

    const [
      incomes,
      expenses,
      cashEntries,
      cashSummary,
      partyPortfolio,
    ] = await Promise.all([
      incomeRepository.listInDateRange(ownerId, startDateKey, endDateKey),
      expenseRepository.listInDateRange(ownerId, startDateKey, endDateKey),
      cashRepository.listInDateRange(ownerId, startDateKey, endDateKey),
      cashService.getSummary(ownerId),
      partyService.getAllActivePartySummaries(ownerId),
    ])

    const totalIncomePaise = incomes.reduce((sum, d) => sum + d.amountPaise, 0)
    const totalExpensePaise = expenses.reduce((sum, d) => sum + d.amountPaise, 0)
    const netProfitPaise = totalIncomePaise - totalExpensePaise

    let totalCashInPaise = 0
    let totalCashOutPaise = 0
    for (const c of cashEntries) {
      if (c.type === 'cash_in') totalCashInPaise += c.amountPaise
      else totalCashOutPaise += c.amountPaise
    }

    // Group income & expenses by category
    const incomeGroup = new Map<string, { amountPaise: number; count: number }>()
    for (const inc of incomes) {
      const prev = incomeGroup.get(inc.categoryName) ?? { amountPaise: 0, count: 0 }
      incomeGroup.set(inc.categoryName, {
        amountPaise: prev.amountPaise + inc.amountPaise,
        count: prev.count + 1,
      })
    }

    const expenseGroup = new Map<string, { amountPaise: number; count: number }>()
    for (const exp of expenses) {
      const prev = expenseGroup.get(exp.categoryName) ?? { amountPaise: 0, count: 0 }
      expenseGroup.set(exp.categoryName, {
        amountPaise: prev.amountPaise + exp.amountPaise,
        count: prev.count + 1,
      })
    }

    const incomeByCategory = Array.from(incomeGroup.entries())
      .map(([categoryName, data]) => ({
        categoryName,
        amountPaise: data.amountPaise,
        count: data.count,
        percentage:
          totalIncomePaise > 0
            ? Math.round((data.amountPaise / totalIncomePaise) * 1000) / 10
            : 0,
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise)

    const expenseByCategory = Array.from(expenseGroup.entries())
      .map(([categoryName, data]) => ({
        categoryName,
        amountPaise: data.amountPaise,
        count: data.count,
        percentage:
          totalExpensePaise > 0
            ? Math.round((data.amountPaise / totalExpensePaise) * 1000) / 10
            : 0,
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise)

    // Group trend points dynamically (by month if span > 45 days, else by day)
    const daySpan = daysBetween(startDateKey, endDateKey)
    const groupByMonth = daySpan > 45
    const trendMap = new Map<string, DashboardChartSeriesPoint>()

    const ensureBucket = (key: string): DashboardChartSeriesPoint => {
      let existing = trendMap.get(key)
      if (!existing) {
        existing = {
          periodKey: key,
          label: groupByMonth ? formatMonthLabel(key) : formatShortDate(key),
          incomePaise: 0,
          expensePaise: 0,
          cashInPaise: 0,
          cashOutPaise: 0,
          netCashFlowPaise: 0,
        }
        trendMap.set(key, existing)
      }
      return existing
    }

    for (const inc of incomes) {
      const bucket = ensureBucket(groupByMonth ? inc.dateKey.slice(0, 7) : inc.dateKey)
      bucket.incomePaise += inc.amountPaise
    }
    for (const exp of expenses) {
      const bucket = ensureBucket(groupByMonth ? exp.dateKey.slice(0, 7) : exp.dateKey)
      bucket.expensePaise += exp.amountPaise
    }
    for (const c of cashEntries) {
      const bucket = ensureBucket(groupByMonth ? c.dateKey.slice(0, 7) : c.dateKey)
      if (c.type === 'cash_in') bucket.cashInPaise += c.amountPaise
      else bucket.cashOutPaise += c.amountPaise
      bucket.netCashFlowPaise = bucket.cashInPaise - bucket.cashOutPaise
    }

    const periodTrend = Array.from(trendMap.values()).sort((a, b) =>
      a.periodKey.localeCompare(b.periodKey),
    )

    const partyOutstanding = partyPortfolio.parties
      .filter((p) => p.netBalancePaise !== 0)
      .sort((a, b) => Math.abs(b.netBalancePaise) - Math.abs(a.netBalancePaise))

    return {
      startDateKey,
      endDateKey,
      totalIncomePaise,
      totalExpensePaise,
      netProfitPaise,
      totalCashInPaise,
      totalCashOutPaise,
      netCashFlowPaise: totalCashInPaise - totalCashOutPaise,
      currentCashBalancePaise: cashSummary.currentCashBalancePaise,
      totalReceivablePaise: partyPortfolio.totalReceivablePaise,
      totalPayablePaise: partyPortfolio.totalPayablePaise,
      customerReceivablePaise: partyPortfolio.customerReceivablePaise,
      supplierPayablePaise: partyPortfolio.supplierPayablePaise,
      incomeByCategory,
      expenseByCategory,
      periodTrend,
      partyOutstanding,
    }
  },
}

function daysBetween(startDateKey: string, endDateKey: string): number {
  const start = Date.parse(`${startDateKey}T00:00:00Z`)
  const end = Date.parse(`${endDateKey}T00:00:00Z`)
  return Math.max(0, Math.round((end - start) / 86_400_000))
}
