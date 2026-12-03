import { z } from 'zod'
import {
  noteOptionCreateSchema,
  noteOptionUpdateSchema,
  objectIdSchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { noteOptionService } from '../services/noteOptionService'

export const noteOptionController = {
  async list() {
    try {
      const session = await requireAuth()
      return await noteOptionService.listOptions(session.ownerId)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async create(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = noteOptionCreateSchema.parse(rawInput)
      return await noteOptionService.createOption(session.ownerId, input.label)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async update(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = noteOptionUpdateSchema.parse(rawInput)
      return await noteOptionService.updateOption(
        session.ownerId,
        toObjectId(input.id),
        input.label,
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async remove(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await noteOptionService.deleteOption(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
