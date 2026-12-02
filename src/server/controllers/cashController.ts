import { z } from 'zod'
import {
  cashEntryCreateSchema,
  cashEntryUpdateSchema,
  cashListQuerySchema,
  dateKeySchema,
  objectIdSchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { cashService } from '../services/cashService'

export const cashController = {
  async getSummary() {
    try {
      const session = await requireAuth()
      return await cashService.getSummary(session.ownerId)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async getDailyLedger(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { dateKey } = z.object({ dateKey: dateKeySchema }).parse(rawInput)
      return await cashService.getDailyLedger(session.ownerId, dateKey)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async listEntries(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const query = cashListQuerySchema.parse(rawInput ?? {})
      return await cashService.listEntries(session.ownerId, query)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async createEntry(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = cashEntryCreateSchema.parse(rawInput)
      return await cashService.createEntry(session.ownerId, {
        ...input,
        categoryId: input.categoryId ? toObjectId(input.categoryId) : null,
        partyId: input.partyId ? toObjectId(input.partyId) : null,
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async updateEntry(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = cashEntryUpdateSchema.parse(rawInput)
      return await cashService.updateEntry(session.ownerId, toObjectId(input.id), {
        ...input,
        categoryId: input.categoryId ? toObjectId(input.categoryId) : null,
        partyId: input.partyId ? toObjectId(input.partyId) : null,
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async deleteEntry(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await cashService.deleteEntry(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
