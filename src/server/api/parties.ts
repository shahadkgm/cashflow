import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  objectIdSchema,
  partyCreateSchema,
  partyListQuerySchema,
  partyUpdateSchema,
} from '@/shared/schemas/finance'

export const listPartiesFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => partyListQuerySchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const { partyController } = await import('../controllers/partyController')
    return partyController.list(data)
  })

export const getPartyDetailFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) =>
    z.object({ partyId: objectIdSchema }).parse(input),
  )
  .handler(async ({ data }) => {
    const { partyController } = await import('../controllers/partyController')
    return partyController.getDetail(data)
  })

export const createPartyFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => partyCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { partyController } = await import('../controllers/partyController')
    return partyController.create(data)
  })

export const updatePartyFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => partyUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { partyController } = await import('../controllers/partyController')
    return partyController.update(data)
  })

export const setPartyArchivedFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z.object({ id: objectIdSchema, isArchived: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { partyController } = await import('../controllers/partyController')
    return partyController.setArchived(data)
  })

export const deletePartyFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { partyController } = await import('../controllers/partyController')
    return partyController.remove(data)
  })
