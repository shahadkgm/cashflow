import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  noteOptionCreateSchema,
  noteOptionUpdateSchema,
  objectIdSchema,
} from '@/shared/schemas/finance'

export const listNoteOptionsFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { noteOptionController } = await import(
      '../controllers/noteOptionController'
    )
    return noteOptionController.list()
  },
)

export const createNoteOptionFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => noteOptionCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { noteOptionController } = await import(
      '../controllers/noteOptionController'
    )
    return noteOptionController.create(data)
  })

export const updateNoteOptionFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => noteOptionUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { noteOptionController } = await import(
      '../controllers/noteOptionController'
    )
    return noteOptionController.update(data)
  })

export const deleteNoteOptionFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { noteOptionController } = await import(
      '../controllers/noteOptionController'
    )
    return noteOptionController.remove(data)
  })
