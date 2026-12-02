import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  cashEntryCreateSchema,
  cashEntryUpdateSchema,
  cashListQuerySchema,
  dateKeySchema,
  objectIdSchema,
} from '@/shared/schemas/finance'

export const getCashSummaryFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { cashController } = await import('../controllers/cashController')
    return cashController.getSummary()
  },
)

export const getDailyCashLedgerFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => z.object({ dateKey: dateKeySchema }).parse(input))
  .handler(async ({ data }) => {
    const { cashController } = await import('../controllers/cashController')
    return cashController.getDailyLedger(data)
  })

export const listCashEntriesFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => cashListQuerySchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const { cashController } = await import('../controllers/cashController')
    return cashController.listEntries(data)
  })

export const createCashEntryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => cashEntryCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { cashController } = await import('../controllers/cashController')
    return cashController.createEntry(data)
  })

export const updateCashEntryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => cashEntryUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { cashController } = await import('../controllers/cashController')
    return cashController.updateEntry(data)
  })

export const deleteCashEntryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { cashController } = await import('../controllers/cashController')
    return cashController.deleteEntry(data)
  })
