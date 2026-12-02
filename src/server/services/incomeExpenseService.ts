import { ObjectId } from 'mongodb'
import type { RecurringInterval } from '@/shared/constants/finance'
import type {
  ExpenseEntryDTO,
  IncomeEntryDTO,
  PaginatedResult,
} from '@/shared/types/finance'
import {
  getMonthRangeIST,
  getTodayISTDateKey,
  getYearRangeIST,
} from '@/shared/utils/date'
import { NotFoundError } from '../errors'
import { cashRepository } from '../repositories/cashRepository'
import { expenseRepository } from '../repositories/expenseRepository'
import { incomeRepository } from '../repositories/incomeRepository'
import { toExpenseEntryDTO, toIncomeEntryDTO } from './mappers'

export interface IncomeListResponse extends PaginatedResult<IncomeEntryDTO> {
  monthlyTotalPaise: number
  yearlyTotalPaise: number
}

export interface ExpenseListResponse extends PaginatedResult<ExpenseEntryDTO> {
  monthlyTotalPaise: number
  yearlyTotalPaise: number
  highestSpendingCategories: Array<{
    categoryName: string
    amountPaise: number
    percentage: number
  }>
}

export const incomeExpenseService = {
  async listIncome(
    ownerId: ObjectId,
    filters: {
      search?: string
      categoryName?: string
      startDateKey?: string
      endDateKey?: string
      page: number
      pageSize: number
    },
  ): Promise<IncomeListResponse> {
    const todayKey = getTodayISTDateKey()
    const monthRange = getMonthRangeIST(todayKey)
    const yearRange = getYearRangeIST(todayKey)

    const [{ items, total }, monthlyTotalPaise, yearlyTotalPaise] = await Promise.all([
      incomeRepository.listByOwner(ownerId, filters),
      incomeRepository.sumInDateRange(
        ownerId,
        monthRange.startDateKey,
        monthRange.endDateKey,
      ),
      incomeRepository.sumInDateRange(
        ownerId,
        yearRange.startDateKey,
        yearRange.endDateKey,
      ),
    ])

    return {
      items: items.map(toIncomeEntryDTO),
      total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
      monthlyTotalPaise,
      yearlyTotalPaise,
    }
  },

  async createIncome(
    ownerId: ObjectId,
    input: {
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      syncToCashBook: boolean
    },
  ): Promise<IncomeEntryDTO> {
    const incomeDoc = await incomeRepository.create(ownerId, {
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      description: input.description,
      linkedCashEntryId: null,
    })

    let linkedCashEntryId: ObjectId | null = null
    if (input.syncToCashBook) {
      try {
        const cashDoc = await cashRepository.create(ownerId, {
          type: 'cash_in',
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          description: input.description || `Income: ${input.categoryName}`,
          partyId: null,
          linkedSourceType: 'income',
          linkedSourceId: incomeDoc._id,
        })
        linkedCashEntryId = cashDoc._id
        await incomeRepository.update(ownerId, incomeDoc._id, {
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          description: input.description,
          linkedCashEntryId,
        })
      } catch (err) {
        await incomeRepository.deleteById(ownerId, incomeDoc._id)
        throw err
      }
    }

    return toIncomeEntryDTO({ ...incomeDoc, linkedCashEntryId })
  },

  async updateIncome(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      syncToCashBook: boolean
    },
  ): Promise<IncomeEntryDTO> {
    const existing = await incomeRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('Income entry not found')
    }

    let nextLinkedCashId = existing.linkedCashEntryId
    if (input.syncToCashBook) {
      if (existing.linkedCashEntryId) {
        const updatedCash = await cashRepository.update(
          ownerId,
          existing.linkedCashEntryId,
          {
            type: 'cash_in',
            amountPaise: input.amountPaise,
            dateKey: input.dateKey,
            categoryId: input.categoryId,
            categoryName: input.categoryName,
            description: input.description || `Income: ${input.categoryName}`,
            partyId: null,
            linkedSourceType: 'income',
            linkedSourceId: existing._id,
          },
        )
        if (!updatedCash) {
          const recreated = await cashRepository.create(ownerId, {
            type: 'cash_in',
            amountPaise: input.amountPaise,
            dateKey: input.dateKey,
            categoryId: input.categoryId,
            categoryName: input.categoryName,
            description: input.description || `Income: ${input.categoryName}`,
            partyId: null,
            linkedSourceType: 'income',
            linkedSourceId: existing._id,
          })
          nextLinkedCashId = recreated._id
        }
      } else {
        const createdCash = await cashRepository.create(ownerId, {
          type: 'cash_in',
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          description: input.description || `Income: ${input.categoryName}`,
          partyId: null,
          linkedSourceType: 'income',
          linkedSourceId: existing._id,
        })
        nextLinkedCashId = createdCash._id
      }
    } else if (existing.linkedCashEntryId) {
      await cashRepository.deleteById(ownerId, existing.linkedCashEntryId)
      nextLinkedCashId = null
    }

    const updated = await incomeRepository.update(ownerId, id, {
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      description: input.description,
      linkedCashEntryId: nextLinkedCashId,
    })
    if (!updated) {
      throw new NotFoundError('Income entry not found')
    }
    return toIncomeEntryDTO(updated)
  },

  async deleteIncome(ownerId: ObjectId, id: ObjectId): Promise<void> {
    const existing = await incomeRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('Income entry not found')
    }
    if (existing.linkedCashEntryId) {
      await cashRepository.deleteById(ownerId, existing.linkedCashEntryId)
    }
    await incomeRepository.deleteById(ownerId, id)
  },

  async listExpenses(
    ownerId: ObjectId,
    filters: {
      search?: string
      categoryName?: string
      startDateKey?: string
      endDateKey?: string
      page: number
      pageSize: number
    },
  ): Promise<ExpenseListResponse> {
    const todayKey = getTodayISTDateKey()
    const monthRange = getMonthRangeIST(todayKey)
    const yearRange = getYearRangeIST(todayKey)

    const [{ items, total }, monthlyTotalPaise, yearlyTotalPaise, monthDocs] =
      await Promise.all([
        expenseRepository.listByOwner(ownerId, filters),
        expenseRepository.sumInDateRange(
          ownerId,
          monthRange.startDateKey,
          monthRange.endDateKey,
        ),
        expenseRepository.sumInDateRange(
          ownerId,
          yearRange.startDateKey,
          yearRange.endDateKey,
        ),
        expenseRepository.listInDateRange(
          ownerId,
          monthRange.startDateKey,
          monthRange.endDateKey,
        ),
      ])

    const byCategory = new Map<string, number>()
    for (const doc of monthDocs) {
      byCategory.set(
        doc.categoryName,
        (byCategory.get(doc.categoryName) ?? 0) + doc.amountPaise,
      )
    }

    const highestSpendingCategories = Array.from(byCategory.entries())
      .map(([categoryName, amountPaise]) => ({
        categoryName,
        amountPaise,
        percentage:
          monthlyTotalPaise > 0
            ? Math.round((amountPaise / monthlyTotalPaise) * 1000) / 10
            : 0,
      }))
      .sort((a, b) => b.amountPaise - a.amountPaise)
      .slice(0, 5)

    return {
      items: items.map(toExpenseEntryDTO),
      total,
      page: filters.page,
      pageSize: filters.pageSize,
      totalPages: Math.max(1, Math.ceil(total / filters.pageSize)),
      monthlyTotalPaise,
      yearlyTotalPaise,
      highestSpendingCategories,
    }
  },

  async createExpense(
    ownerId: ObjectId,
    input: {
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      isRecurring: boolean
      recurringInterval: RecurringInterval | null
      syncToCashBook: boolean
    },
  ): Promise<ExpenseEntryDTO> {
    const expenseDoc = await expenseRepository.create(ownerId, {
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      description: input.description,
      isRecurring: input.isRecurring,
      recurringInterval: input.recurringInterval,
      linkedCashEntryId: null,
    })

    let linkedCashEntryId: ObjectId | null = null
    if (input.syncToCashBook) {
      try {
        const cashDoc = await cashRepository.create(ownerId, {
          type: 'cash_out',
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          description: input.description || `Expense: ${input.categoryName}`,
          partyId: null,
          linkedSourceType: 'expense',
          linkedSourceId: expenseDoc._id,
        })
        linkedCashEntryId = cashDoc._id
        await expenseRepository.update(ownerId, expenseDoc._id, {
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          description: input.description,
          isRecurring: input.isRecurring,
          recurringInterval: input.recurringInterval,
          linkedCashEntryId,
        })
      } catch (err) {
        await expenseRepository.deleteById(ownerId, expenseDoc._id)
        throw err
      }
    }

    return toExpenseEntryDTO({ ...expenseDoc, linkedCashEntryId })
  },

  async updateExpense(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      isRecurring: boolean
      recurringInterval: RecurringInterval | null
      syncToCashBook: boolean
    },
  ): Promise<ExpenseEntryDTO> {
    const existing = await expenseRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('Expense entry not found')
    }

    let nextLinkedCashId = existing.linkedCashEntryId
    if (input.syncToCashBook) {
      if (existing.linkedCashEntryId) {
        const updatedCash = await cashRepository.update(
          ownerId,
          existing.linkedCashEntryId,
          {
            type: 'cash_out',
            amountPaise: input.amountPaise,
            dateKey: input.dateKey,
            categoryId: input.categoryId,
            categoryName: input.categoryName,
            description: input.description || `Expense: ${input.categoryName}`,
            partyId: null,
            linkedSourceType: 'expense',
            linkedSourceId: existing._id,
          },
        )
        if (!updatedCash) {
          const recreated = await cashRepository.create(ownerId, {
            type: 'cash_out',
            amountPaise: input.amountPaise,
            dateKey: input.dateKey,
            categoryId: input.categoryId,
            categoryName: input.categoryName,
            description: input.description || `Expense: ${input.categoryName}`,
            partyId: null,
            linkedSourceType: 'expense',
            linkedSourceId: existing._id,
          })
          nextLinkedCashId = recreated._id
        }
      } else {
        const createdCash = await cashRepository.create(ownerId, {
          type: 'cash_out',
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName,
          description: input.description || `Expense: ${input.categoryName}`,
          partyId: null,
          linkedSourceType: 'expense',
          linkedSourceId: existing._id,
        })
        nextLinkedCashId = createdCash._id
      }
    } else if (existing.linkedCashEntryId) {
      await cashRepository.deleteById(ownerId, existing.linkedCashEntryId)
      nextLinkedCashId = null
    }

    const updated = await expenseRepository.update(ownerId, id, {
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName,
      description: input.description,
      isRecurring: input.isRecurring,
      recurringInterval: input.recurringInterval,
      linkedCashEntryId: nextLinkedCashId,
    })
    if (!updated) {
      throw new NotFoundError('Expense entry not found')
    }
    return toExpenseEntryDTO(updated)
  },

  async deleteExpense(ownerId: ObjectId, id: ObjectId): Promise<void> {
    const existing = await expenseRepository.findById(ownerId, id)
    if (!existing) {
      throw new NotFoundError('Expense entry not found')
    }
    if (existing.linkedCashEntryId) {
      await cashRepository.deleteById(ownerId, existing.linkedCashEntryId)
    }
    await expenseRepository.deleteById(ownerId, id)
  },
}
