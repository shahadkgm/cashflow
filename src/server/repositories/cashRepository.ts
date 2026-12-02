import { ObjectId, type Filter } from 'mongodb'
import type { CashEntryType } from '@/shared/constants/finance'
import { getCollections, type CashEntryDoc } from '../db/mongo'

export interface CashTotals {
  cashInPaise: number
  cashOutPaise: number
}

export const cashRepository = {
  async listByOwner(
    ownerId: ObjectId,
    filters?: {
      search?: string
      type?: 'all' | CashEntryType
      categoryName?: string
      startDateKey?: string
      endDateKey?: string
      page?: number
      pageSize?: number
    },
  ): Promise<{ items: CashEntryDoc[]; total: number }> {
    const { cashEntries } = await getCollections()
    const query: Filter<CashEntryDoc> = { ownerId }

    if (filters?.type && filters.type !== 'all') {
      query.type = filters.type
    }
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

    const total = await cashEntries.countDocuments(query)
    const cursor = cashEntries.find(query).sort({ dateKey: -1, createdAt: -1 })
    if (filters?.page && filters?.pageSize) {
      cursor.skip((filters.page - 1) * filters.pageSize).limit(filters.pageSize)
    }
    const items = await cursor.toArray()
    return { items, total }
  },

  async listByDate(ownerId: ObjectId, dateKey: string): Promise<CashEntryDoc[]> {
    const { cashEntries } = await getCollections()
    return cashEntries
      .find({ ownerId, dateKey })
      .sort({ createdAt: 1 })
      .toArray()
  },

  async aggregateTotals(
    ownerId: ObjectId,
    range?: { startDateKey?: string; endDateKey?: string; beforeDateKey?: string },
  ): Promise<CashTotals> {
    const { cashEntries } = await getCollections()
    const match: Filter<CashEntryDoc> = { ownerId }
    if (range?.beforeDateKey) {
      match.dateKey = { $lt: range.beforeDateKey }
    } else if (range?.startDateKey || range?.endDateKey) {
      match.dateKey = {}
      if (range.startDateKey) match.dateKey.$gte = range.startDateKey
      if (range.endDateKey) match.dateKey.$lte = range.endDateKey
    }

    const rows = await cashEntries
      .aggregate<{ _id: null; cashInPaise: number; cashOutPaise: number }>([
        { $match: match },
        {
          $group: {
            _id: null,
            cashInPaise: {
              $sum: { $cond: [{ $eq: ['$type', 'cash_in'] }, '$amountPaise', 0] },
            },
            cashOutPaise: {
              $sum: { $cond: [{ $eq: ['$type', 'cash_out'] }, '$amountPaise', 0] },
            },
          },
        },
      ])
      .toArray()

    const row = rows[0]
    return {
      cashInPaise: row?.cashInPaise ?? 0,
      cashOutPaise: row?.cashOutPaise ?? 0,
    }
  },

  async listInDateRange(
    ownerId: ObjectId,
    startDateKey: string,
    endDateKey: string,
  ): Promise<CashEntryDoc[]> {
    const { cashEntries } = await getCollections()
    return cashEntries
      .find({ ownerId, dateKey: { $gte: startDateKey, $lte: endDateKey } })
      .sort({ dateKey: 1, createdAt: 1 })
      .toArray()
  },

  async findById(ownerId: ObjectId, id: ObjectId): Promise<CashEntryDoc | null> {
    const { cashEntries } = await getCollections()
    return cashEntries.findOne({ _id: id, ownerId })
  },

  async create(
    ownerId: ObjectId,
    input: {
      type: CashEntryType
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      partyId: ObjectId | null
      linkedSourceType: 'khata' | 'income' | 'expense' | null
      linkedSourceId: ObjectId | null
    },
  ): Promise<CashEntryDoc> {
    const { cashEntries } = await getCollections()
    const now = new Date()
    const doc: CashEntryDoc = {
      _id: new ObjectId(),
      ownerId,
      type: input.type,
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName.trim(),
      description: input.description.trim(),
      partyId: input.partyId,
      linkedSourceType: input.linkedSourceType,
      linkedSourceId: input.linkedSourceId,
      createdAt: now,
      updatedAt: now,
    }
    await cashEntries.insertOne(doc)
    return doc
  },

  async update(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      type: CashEntryType
      amountPaise: number
      dateKey: string
      categoryId: ObjectId | null
      categoryName: string
      description: string
      partyId: ObjectId | null
      linkedSourceType?: 'khata' | 'income' | 'expense' | null
      linkedSourceId?: ObjectId | null
    },
  ): Promise<CashEntryDoc | null> {
    const { cashEntries } = await getCollections()
    const updateFields: Partial<CashEntryDoc> = {
      type: input.type,
      amountPaise: input.amountPaise,
      dateKey: input.dateKey,
      categoryId: input.categoryId,
      categoryName: input.categoryName.trim(),
      description: input.description.trim(),
      partyId: input.partyId,
      updatedAt: new Date(),
    }
    if (input.linkedSourceType !== undefined) {
      updateFields.linkedSourceType = input.linkedSourceType
    }
    if (input.linkedSourceId !== undefined) {
      updateFields.linkedSourceId = input.linkedSourceId
    }
    return cashEntries.findOneAndUpdate(
      { _id: id, ownerId },
      { $set: updateFields },
      { returnDocument: 'after' },
    )
  },

  async clearLinkedSource(
    ownerId: ObjectId,
    linkedSourceType: 'khata' | 'income' | 'expense',
    linkedSourceId: ObjectId,
  ): Promise<void> {
    const { cashEntries } = await getCollections()
    await cashEntries.updateMany(
      { ownerId, linkedSourceType, linkedSourceId },
      {
        $set: {
          linkedSourceType: null,
          linkedSourceId: null,
          updatedAt: new Date(),
        },
      },
    )
  },

  async deleteById(ownerId: ObjectId, id: ObjectId): Promise<boolean> {
    const { cashEntries } = await getCollections()
    const result = await cashEntries.deleteOne({ _id: id, ownerId })
    return result.deletedCount === 1
  },
}
