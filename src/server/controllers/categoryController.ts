import { z } from 'zod'
import { CATEGORY_SCOPES } from '@/shared/constants/finance'
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  objectIdSchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { categoryService } from '../services/categoryService'

export const categoryController = {
  async list(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { scope } = z
        .object({ scope: z.enum(CATEGORY_SCOPES).optional() })
        .parse(rawInput ?? {})
      return await categoryService.listCategories(session.ownerId, scope)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async create(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = categoryCreateSchema.parse(rawInput)
      return await categoryService.createCategory(session.ownerId, input)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async update(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = categoryUpdateSchema.parse(rawInput)
      return await categoryService.updateCategory(
        session.ownerId,
        toObjectId(input.id),
        input,
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async remove(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await categoryService.deleteCategory(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
