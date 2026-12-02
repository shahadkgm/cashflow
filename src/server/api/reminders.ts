import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  objectIdSchema,
  reminderCreateSchema,
  reminderUpdateSchema,
} from '@/shared/schemas/finance'

export const listRemindersFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { reminderController } = await import(
      '../controllers/reminderController'
    )
    return reminderController.list()
  },
)

export const createReminderFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => reminderCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { reminderController } = await import(
      '../controllers/reminderController'
    )
    return reminderController.create(data)
  })

export const updateReminderFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => reminderUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { reminderController } = await import(
      '../controllers/reminderController'
    )
    return reminderController.update(data)
  })

export const setReminderCompletedFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) =>
    z.object({ id: objectIdSchema, completed: z.boolean() }).parse(input),
  )
  .handler(async ({ data }) => {
    const { reminderController } = await import(
      '../controllers/reminderController'
    )
    return reminderController.setCompleted(data)
  })

export const deleteReminderFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { reminderController } = await import(
      '../controllers/reminderController'
    )
    return reminderController.remove(data)
  })
