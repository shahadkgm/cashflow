import { z } from 'zod'
import {
  chartQuerySchema,
  objectIdSchema,
  reportsQuerySchema,
  unifiedTransactionsQuerySchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { dashboardService } from '../services/dashboardService'
import { reportService } from '../services/reportService'
import { transactionService } from '../services/transactionService'

export const dashboardController = {
  async getDashboardSummary() {
    try {
      const session = await requireAuth()
      return await dashboardService.getSummary(session.ownerId)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async getChartSeries(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { granularity } = chartQuerySchema.parse(rawInput ?? {})
      return await dashboardService.getChartSeries(session.ownerId, granularity)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async listUnifiedTransactions(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const query = unifiedTransactionsQuerySchema.parse(rawInput ?? {})
      return await transactionService.listUnified(session.ownerId, query)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async deleteUnifiedTransaction(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { source, id } = z
        .object({
          source: z.enum(['khata', 'cashbook', 'income', 'expense']),
          id: objectIdSchema,
        })
        .parse(rawInput)
      await transactionService.deleteUnifiedTransaction(
        session.ownerId,
        source,
        toObjectId(id),
      )
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async getReportsOverview(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const query = reportsQuerySchema.parse(rawInput ?? {})
      return await reportService.getOverview(session.ownerId, query)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
