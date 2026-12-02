import { z } from 'zod'
import {
  objectIdSchema,
  partyCreateSchema,
  partyListQuerySchema,
  partyUpdateSchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { partyService } from '../services/partyService'

export const partyController = {
  async list(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const filters = partyListQuerySchema.parse(rawInput ?? {})
      return await partyService.listPartiesWithBalances(session.ownerId, filters)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async getDetail(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { partyId } = z.object({ partyId: objectIdSchema }).parse(rawInput)
      return await partyService.getPartyDetail(session.ownerId, toObjectId(partyId))
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async create(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = partyCreateSchema.parse(rawInput)
      return await partyService.createParty(session.ownerId, input)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async update(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = partyUpdateSchema.parse(rawInput)
      return await partyService.updateParty(
        session.ownerId,
        toObjectId(input.id),
        input,
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async setArchived(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id, isArchived } = z
        .object({ id: objectIdSchema, isArchived: z.boolean() })
        .parse(rawInput)
      return await partyService.setArchived(
        session.ownerId,
        toObjectId(id),
        isArchived,
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async remove(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await partyService.deletePartySafely(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
