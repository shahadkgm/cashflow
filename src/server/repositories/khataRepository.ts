import { ObjectId, type Filter } from 'mongodb'
import type { KhataEntryType } from '@/shared/constants/finance'
import { getCollections, type KhataEntryDoc } from '../db/mongo'

export interface PartyLedgerAggregate {
  partyId: ObjectId
  totalYouGavePaise: number
  totalYouGotPaise: number
  lastTransactionDateKey: string | null
  entryCount: number
  maxDecimalPlaces?: number
}

export const khataRepository = {
  async listByOwner(
    ownerId: ObjectId,
    filters?: {
      partyId?: ObjectId
      search?: string
      startDateKey?: string
      endDateKey?: string
    },
  ): Promise<KhataEntryDoc[]> {
    const { khataEntries } = await getCollections()
    const query: Filter<KhataEntryDoc> = { ownerId }
    if (filters?.partyId) {
      query.partyId = filters.partyId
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
        { notes: { $regex: term, $options: 'i' } },
      ]
    }
    return khataEntries.find(query).sort({ dateKey: 1, createdAt: 1 }).toArray()
  },

  async findById(ownerId: ObjectId, id: ObjectId): Promise<KhataEntryDoc | null> {
    const { khataEntries } = await getCollections()
    return khataEntries.findOne({ _id: id, ownerId })
  },

  async countByParty(ownerId: ObjectId, partyId: ObjectId): Promise<number> {
    const { khataEntries } = await getCollections()
    return khataEntries.countDocuments({ ownerId, partyId })
  },

  async aggregateByPartyForOwner(
    ownerId: ObjectId,
    filters?: {
      startDateKey?: string
      endDateKey?: string
    },
  ): Promise<Map<string, PartyLedgerAggregate>> {
    const { khataEntries } = await getCollections()
    const matchStage: Filter<KhataEntryDoc> = { ownerId }
    if (filters?.startDateKey || filters?.endDateKey) {
      matchStage.dateKey = {}
      if (filters.startDateKey) matchStage.dateKey.$gte = filters.startDateKey
      if (filters.endDateKey) matchStage.dateKey.$lte = filters.endDateKey
    }
    const rows = await khataEntries
      .aggregate<{
        _id: ObjectId
        totalYouGavePaise: number
        totalYouGotPaise: number
        lastTransactionDateKey: string | null
        entryCount: number
        maxDecimalPlaces: number
      }>([
        { $match: matchStage },
        {
          $group: {
            _id: '$partyId',
            totalYouGavePaise: {
              $sum: { $cond: [{ $eq: ['$type', 'you_gave'] }, '$amountPaise', 0] },
            },
            totalYouGotPaise: {
              $sum: { $cond: [{ $eq: ['$type', 'you_got'] }, '$amountPaise', 0] },
            },
            lastTransactionDateKey: { $max: '$dateKey' },
            entryCount: { $sum: 1 },
            maxDecimalPlaces: { $max: { $ifNull: ['$decimalPlaces', 2] } },
          },
        },
      ])
      .toArray()

    const map = new Map<string, PartyLedgerAggregate>()
    for (const row of rows) {
      map.set(row._id.toHexString(), {
        partyId: row._id,
        totalYouGavePaise: row.totalYouGavePaise,
        totalYouGotPaise: row.totalYouGotPaise,
        lastTransactionDateKey: row.lastTransactionDateKey,
        entryCount: row.entryCount,
        maxDecimalPlaces: row.maxDecimalPlaces ?? 2,
      })
    }
    return map
  },

  async aggregateByCategoryForOwner(
    ownerId: ObjectId,
    filters?: {
      partyId?: ObjectId
      startDateKey?: string
      endDateKey?: string
    },
  ): Promise<
    Array<{
      category: string
      totalYouGotPaise: number
      totalYouGavePaise: number
      netBalancePaise: number
      entryCount: number
      maxDecimalPlaces: number
    }>
  > {
    const { khataEntries } = await getCollections()
    const matchStage: Filter<KhataEntryDoc> = { ownerId }
    if (filters?.partyId) {
      matchStage.partyId = filters.partyId
    }
    if (filters?.startDateKey || filters?.endDateKey) {
      matchStage.dateKey = {}
      if (filters.startDateKey) matchStage.dateKey.$gte = filters.startDateKey
      if (filters.endDateKey) matchStage.dateKey.$lte = filters.endDateKey
    }
    const rows = await khataEntries
      .aggregate<{
        _id: string
        totalYouGotPaise: number
        totalYouGavePaise: number
        entryCount: number
        maxDecimalPlaces: number
      }>([
        { $match: matchStage },
        {
          $group: {
            _id: '$description',
            totalYouGotPaise: {
              $sum: { $cond: [{ $eq: ['$type', 'you_got'] }, '$amountPaise', 0] },
            },
            totalYouGavePaise: {
              $sum: { $cond: [{ $eq: ['$type', 'you_gave'] }, '$amountPaise', 0] },
            },
            entryCount: { $sum: 1 },
            maxDecimalPlaces: { $max: { $ifNull: ['$decimalPlaces', 2] } },
          },
        },
        { $sort: { _id: 1 } },
      ])
      .toArray()

    return rows.map((row) => ({
      category: row._id || 'Uncategorized',
      totalYouGotPaise: row.totalYouGotPaise,
      totalYouGavePaise: row.totalYouGavePaise,
      netBalancePaise: row.totalYouGotPaise - row.totalYouGavePaise,
      entryCount: row.entryCount,
      maxDecimalPlaces: row.maxDecimalPlaces ?? 2,
    }))
  },

  async create(
    ownerId: ObjectId,
    input: {
      partyId: ObjectId
      type: KhataEntryType
      amountPaise: number
      decimalPlaces?: number
      dateKey: string
      description: string
      notes?: string
      linkedCashEntryId: ObjectId | null
    },
  ): Promise<KhataEntryDoc> {
    const { khataEntries } = await getCollections()
    const now = new Date()
    const doc: KhataEntryDoc = {
      _id: new ObjectId(),
      ownerId,
      partyId: input.partyId,
      type: input.type,
      amountPaise: input.amountPaise,
      ...(input.decimalPlaces !== undefined ? { decimalPlaces: input.decimalPlaces } : {}),
      dateKey: input.dateKey,
      description: input.description.trim(),
      notes: input.notes?.trim() ?? '',
      linkedCashEntryId: input.linkedCashEntryId,
      createdAt: now,
      updatedAt: now,
    }
    await khataEntries.insertOne(doc)
    return doc
  },

  async update(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      partyId: ObjectId
      type: KhataEntryType
      amountPaise: number
      decimalPlaces?: number
      dateKey: string
      description: string
      notes?: string
      linkedCashEntryId: ObjectId | null
    },
  ): Promise<KhataEntryDoc | null> {
    const { khataEntries } = await getCollections()
    return khataEntries.findOneAndUpdate(
      { _id: id, ownerId },
      {
        $set: {
          partyId: input.partyId,
          type: input.type,
          amountPaise: input.amountPaise,
          ...(input.decimalPlaces !== undefined ? { decimalPlaces: input.decimalPlaces } : {}),
          dateKey: input.dateKey,
          description: input.description.trim(),
          notes: input.notes?.trim() ?? '',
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
    const { khataEntries } = await getCollections()
    await khataEntries.updateMany(
      { ownerId, linkedCashEntryId },
      { $set: { linkedCashEntryId: null, updatedAt: new Date() } },
    )
  },

  async deleteById(ownerId: ObjectId, id: ObjectId): Promise<boolean> {
    const { khataEntries } = await getCollections()
    const result = await khataEntries.deleteOne({ _id: id, ownerId })
    return result.deletedCount === 1
  },
}
