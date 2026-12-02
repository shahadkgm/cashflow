import { z } from 'zod'
import {
  khataEntryCreateSchema,
  khataEntryUpdateSchema,
  khataListQuerySchema,
  objectIdSchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { khataService } from '../services/khataService'

export const khataController = {
  async getLedger(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const query = khataListQuerySchema.parse(rawInput)
      return await khataService.getPartyLedger(session.ownerId, {
        partyId: toObjectId(query.partyId),
        search: query.search,
        startDateKey: query.startDateKey,
        endDateKey: query.endDateKey,
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async createEntry(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = khataEntryCreateSchema.parse(rawInput)
      return await khataService.createEntry(session.ownerId, {
        ...input,
        partyId: toObjectId(input.partyId),
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async updateEntry(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = khataEntryUpdateSchema.parse(rawInput)
      return await khataService.updateEntry(session.ownerId, toObjectId(input.id), {
        ...input,
        partyId: toObjectId(input.partyId),
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async deleteEntry(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await khataService.deleteEntry(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
