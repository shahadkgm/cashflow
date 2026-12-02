import { z } from 'zod'
import {
  objectIdSchema,
  reminderCreateSchema,
  reminderUpdateSchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { reminderService } from '../services/reminderService'

export const reminderController = {
  async list() {
    try {
      const session = await requireAuth()
      return await reminderService.listReminders(session.ownerId)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async create(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = reminderCreateSchema.parse(rawInput)
      return await reminderService.createReminder(session.ownerId, {
        ...input,
        partyId: toObjectId(input.partyId),
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async update(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = reminderUpdateSchema.parse(rawInput)
      return await reminderService.updateReminder(
        session.ownerId,
        toObjectId(input.id),
        {
          ...input,
          partyId: toObjectId(input.partyId),
        },
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async setCompleted(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id, completed } = z
        .object({ id: objectIdSchema, completed: z.boolean() })
        .parse(rawInput)
      return await reminderService.setCompleted(
        session.ownerId,
        toObjectId(id),
        completed,
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async remove(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await reminderService.deleteReminder(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
