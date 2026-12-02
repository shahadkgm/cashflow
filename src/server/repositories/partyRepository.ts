import { ObjectId, type Filter } from 'mongodb'
import type { KhataEntryType, PartyType } from '@/shared/constants/finance'
import { getCollections, type PartyDoc } from '../db/mongo'

export const partyRepository = {
  async listByOwner(
    ownerId: ObjectId,
    filters?: {
      search?: string
      type?: 'all' | PartyType
      includeArchived?: boolean
    },
  ): Promise<PartyDoc[]> {
    const { parties } = await getCollections()
    const query: Filter<PartyDoc> = { ownerId }
    if (!filters?.includeArchived) {
      query.isArchived = false
    }
    if (filters?.type && filters.type !== 'all') {
      query.type = filters.type
    }
    if (filters?.search?.trim()) {
      const term = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { phone: { $regex: term, $options: 'i' } },
      ]
    }
    return parties.find(query).sort({ name: 1 }).toArray()
  },

  async findById(ownerId: ObjectId, id: ObjectId): Promise<PartyDoc | null> {
    const { parties } = await getCollections()
    return parties.findOne({ _id: id, ownerId })
  },

  async findByIds(ownerId: ObjectId, ids: ObjectId[]): Promise<PartyDoc[]> {
    if (ids.length === 0) return []
    const { parties } = await getCollections()
    return parties.find({ ownerId, _id: { $in: ids } }).toArray()
  },

  async create(
    ownerId: ObjectId,
    input: {
      name: string
      phone: string
      email: string
      address: string
      type: PartyType
      openingBalancePaise: number
      openingBalanceDirection: KhataEntryType
      notes: string
    },
  ): Promise<PartyDoc> {
    const { parties } = await getCollections()
    const now = new Date()
    const doc: PartyDoc = {
      _id: new ObjectId(),
      ownerId,
      name: input.name.trim(),
      phone: input.phone.trim(),
      email: input.email.trim(),
      address: input.address.trim(),
      type: input.type,
      openingBalancePaise: input.openingBalancePaise,
      openingBalanceDirection: input.openingBalanceDirection,
      notes: input.notes.trim(),
      isArchived: false,
      createdAt: now,
      updatedAt: now,
    }
    await parties.insertOne(doc)
    return doc
  },

  async update(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      name: string
      phone: string
      email: string
      address: string
      type: PartyType
      openingBalancePaise: number
      openingBalanceDirection: KhataEntryType
      notes: string
    },
  ): Promise<PartyDoc | null> {
    const { parties } = await getCollections()
    return parties.findOneAndUpdate(
      { _id: id, ownerId },
      {
        $set: {
          name: input.name.trim(),
          phone: input.phone.trim(),
          email: input.email.trim(),
          address: input.address.trim(),
          type: input.type,
          openingBalancePaise: input.openingBalancePaise,
          openingBalanceDirection: input.openingBalanceDirection,
          notes: input.notes.trim(),
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    )
  },

  async setArchived(
    ownerId: ObjectId,
    id: ObjectId,
    isArchived: boolean,
  ): Promise<PartyDoc | null> {
    const { parties } = await getCollections()
    return parties.findOneAndUpdate(
      { _id: id, ownerId },
      { $set: { isArchived, updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
  },

  async deleteById(ownerId: ObjectId, id: ObjectId): Promise<boolean> {
    const { parties } = await getCollections()
    const result = await parties.deleteOne({ _id: id, ownerId })
    return result.deletedCount === 1
  },
}
