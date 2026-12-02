import { ObjectId, type Filter } from 'mongodb'
import type { RecurringInterval } from '@/shared/constants/finance'
import { getCollections, type ExpenseEntryDoc } from '../db/mongo'

export const expenseRepository = {
  async listByOwner(
    ownerId: ObjectId,
    filters?: {
      search?: string
      categoryName?: string
      startDateKey?: string
      endDateKey?: string
      page?: number
      pageSize?: number
    },
  ): Promise<{ items: ExpenseEntryDoc[]; total: number }> {
    const { expenseEntries } = await getCollections()
    const query: Filter<ExpenseEntryDoc> = { ownerId }

    if (filters?.categoryName?.trim() && filters.categoryName !== 'all') {
      query.categoryName = filters.categoryName.trim()
    }
    if (filters?.startDateKey || filters?.endDateKey) {
      query.dateKey = {}
      if (filters.startDateKey) query.dateKey.$gte = filters.startDateKey
      if (filters.endDateKey) query.dateKey.$lte = filters.endDateKey
    }
    if (filters?.search?.trim()) {
      const term = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      query.$or = [
        { description: { $regex: term, $options: 'i' } },
        { categoryName: { $regex: term, $options: 'i' } },
      ]
    }

    const total = await expenseEntries.countDocuments(query)
    const cursor = expenseEntries.find(query).sort({ dateKey: -1, createdAt: -1 })
    if (filters?.page && filters?.pageSize) {
      cursor.skip((filters.page - 1) * filters.pageSize).limit(filters.pageSize)
    }
    const items = await cursor.toArray()
    return { items, total }
  },

  async listInDateRange(
    ownerId: ObjectId,
    startDateKey: string,
    endDateKey: string,
  ): Promise<ExpenseEntryDoc[]> {
    const { expenseEntries } = await getCollections()
    return expenseEntries
      .find({ ownerId, dateKey: { $gte: startDateKey, $lte: endDateKey } })
      .sort({ dateKey: 1, createdAt: 1 })
      .toArray()
  },

  async sumInDateRange(
    ownerId: ObjectId,
    startDateKey: string,
    endDateKey: string,
  ): Promise<number> {
    const { expenseEntries } = await getCollections()
    const rows = await expenseEntries
      .aggregate<{ _id: null; totalPaise: number }>([
        { $match: { ownerId, dateKey: { $gte: startDateKey, $lte: endDateKey } } },
        { $group: { _id: null, totalPaise: { $sum: '$amountPaise' } } },
      ])
      .toArray()
    return rows[0]?.totalPaise ?? 0
  },

  async findById(ownerId: ObjectId, id: ObjectId): Promise<ExpenseEntryDoc | null> {
    const { expenseEntries } = await getCollections()
    return expenseEntries.findOne({ _id: id, ownerId })
  },

  async create(
    ownerId: ObjectId,
    input: {
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      isRecurring: boolean
      recurringInterval: RecurringInterval | null
      linkedCashEntryId: ObjectId | null
    },
  ): Promise<ExpenseEntryDoc> {
    const { expenseEntries } = await getCollections()
    const now = new Date()
    const doc: ExpenseEntryDoc = {
      _id: new ObjectId(),
      ownerId,
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName.trim(),
      description: input.description.trim(),
      isRecurring: input.isRecurring,
      recurringInterval: input.isRecurring ? input.recurringInterval : null,
      linkedCashEntryId: input.linkedCashEntryId,
      createdAt: now,
      updatedAt: now,
    }
    await expenseEntries.insertOne(doc)
    return doc
  },

  async update(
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
      linkedCashEntryId: ObjectId | null
    },
  ): Promise<ExpenseEntryDoc | null> {
    const { expenseEntries } = await getCollections()
    return expenseEntries.findOneAndUpdate(
      { _id: id, ownerId },
      {
        $set: {
          amountPaise: input.amountPaise,
          dateKey: input.dateKey,
          categoryId: input.categoryId,
          categoryName: input.categoryName.trim(),
          description: input.description.trim(),
          isRecurring: input.isRecurring,
          recurringInterval: input.isRecurring ? input.recurringInterval : null,
          linkedCashEntryId: input.linkedCashEntryId,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    )
  },

  async clearLinkedCashEntryId(
    ownerId: ObjectId,
    linkedCashEntryId: ObjectId,
  ): Promise<void> {
    const { expenseEntries } = await getCollections()
    await expenseEntries.updateMany(
      { ownerId, linkedCashEntryId },
      { $set: { linkedCashEntryId: null, updatedAt: new Date() } },
    )
  },

  async deleteById(ownerId: ObjectId, id: ObjectId): Promise<boolean> {
    const { expenseEntries } = await getCollections()
    const result = await expenseEntries.deleteOne({ _id: id, ownerId })
    return result.deletedCount === 1
  },
}
