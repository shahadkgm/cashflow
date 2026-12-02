import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  khataEntryCreateSchema,
  khataEntryUpdateSchema,
  khataListQuerySchema,
  objectIdSchema,
} from '@/shared/schemas/finance'

export const getPartyLedgerFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => khataListQuerySchema.parse(input))
  .handler(async ({ data }) => {
    const { khataController } = await import('../controllers/khataController')
    return khataController.getLedger(data)
  })

export const createKhataEntryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => khataEntryCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { khataController } = await import('../controllers/khataController')
    return khataController.createEntry(data)
  })

export const updateKhataEntryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => khataEntryUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { khataController } = await import('../controllers/khataController')
    return khataController.updateEntry(data)
  })

export const deleteKhataEntryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { khataController } = await import('../controllers/khataController')
    return khataController.deleteEntry(data)
  })
