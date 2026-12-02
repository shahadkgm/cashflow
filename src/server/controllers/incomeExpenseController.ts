import { z } from 'zod'
import {
  expenseEntryCreateSchema,
  expenseEntryUpdateSchema,
  incomeEntryCreateSchema,
  incomeEntryUpdateSchema,
  incomeExpenseQuerySchema,
  objectIdSchema,
} from '@/shared/schemas/finance'
import { requireAuth } from '../auth/session'
import { toObjectId } from '../db/mongo'
import { normalizeControllerError } from '../errors'
import { incomeExpenseService } from '../services/incomeExpenseService'

export const incomeExpenseController = {
  async listIncome(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const query = incomeExpenseQuerySchema.parse(rawInput ?? {})
      return await incomeExpenseService.listIncome(session.ownerId, query)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async createIncome(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = incomeEntryCreateSchema.parse(rawInput)
      return await incomeExpenseService.createIncome(session.ownerId, {
        ...input,
        categoryId: input.categoryId ? toObjectId(input.categoryId) : null,
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async updateIncome(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = incomeEntryUpdateSchema.parse(rawInput)
      return await incomeExpenseService.updateIncome(
        session.ownerId,
        toObjectId(input.id),
        {
          ...input,
          categoryId: input.categoryId ? toObjectId(input.categoryId) : null,
        },
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async deleteIncome(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await incomeExpenseService.deleteIncome(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async listExpenses(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const query = incomeExpenseQuerySchema.parse(rawInput ?? {})
      return await incomeExpenseService.listExpenses(session.ownerId, query)
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async createExpense(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = expenseEntryCreateSchema.parse(rawInput)
      return await incomeExpenseService.createExpense(session.ownerId, {
        ...input,
        categoryId: input.categoryId ? toObjectId(input.categoryId) : null,
      })
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async updateExpense(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const input = expenseEntryUpdateSchema.parse(rawInput)
      return await incomeExpenseService.updateExpense(
        session.ownerId,
        toObjectId(input.id),
        {
          ...input,
          categoryId: input.categoryId ? toObjectId(input.categoryId) : null,
        },
      )
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async deleteExpense(rawInput: unknown) {
    try {
      const session = await requireAuth()
      const { id } = z.object({ id: objectIdSchema }).parse(rawInput)
      await incomeExpenseService.deleteExpense(session.ownerId, toObjectId(id))
      return { success: true as const }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
