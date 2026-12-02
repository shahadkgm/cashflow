import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import {
  expenseEntryCreateSchema,
  expenseEntryUpdateSchema,
  incomeEntryCreateSchema,
  incomeEntryUpdateSchema,
  incomeExpenseQuerySchema,
  objectIdSchema,
} from '@/shared/schemas/finance'

export const listIncomeFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => incomeExpenseQuerySchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.listIncome(data)
  })

export const createIncomeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => incomeEntryCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.createIncome(data)
  })

export const updateIncomeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => incomeEntryUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.updateIncome(data)
  })

export const deleteIncomeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.deleteIncome(data)
  })

export const listExpensesFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) => incomeExpenseQuerySchema.parse(input ?? {}))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.listExpenses(data)
  })

export const createExpenseFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => expenseEntryCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.createExpense(data)
  })

export const updateExpenseFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => expenseEntryUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.updateExpense(data)
  })

export const deleteExpenseFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { incomeExpenseController } = await import(
      '../controllers/incomeExpenseController'
    )
    return incomeExpenseController.deleteExpense(data)
  })
