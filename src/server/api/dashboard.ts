import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  chartQuerySchema,
  objectIdSchema,
  reportsQuerySchema,
  unifiedTransactionsQuerySchema,
} from '@/shared/schemas/finance'

export const getDashboardSummaryFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { dashboardController } = await import(
      '../controllers/dashboardController'
    )
    return dashboardController.getDashboardSummary()
  },
)

export const getDashboardChartSeriesFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => chartQuerySchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const { dashboardController } = await import(
      '../controllers/dashboardController'
    )
    return dashboardController.getChartSeries(data)
  })

export const listUnifiedTransactionsFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) =>
    unifiedTransactionsQuerySchema.parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const { dashboardController } = await import(
      '../controllers/dashboardController'
    )
    return dashboardController.listUnifiedTransactions(data)
  })

export const deleteUnifiedTransactionFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z
      .object({
        source: z.enum(['khata', 'cashbook', 'income', 'expense']),
        id: objectIdSchema,
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { dashboardController } = await import(
      '../controllers/dashboardController'
    )
    return dashboardController.deleteUnifiedTransaction(data)
  })

export const getReportsOverviewFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => reportsQuerySchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const { dashboardController } = await import(
      '../controllers/dashboardController'
    )
    return dashboardController.getReportsOverview(data)
  })
