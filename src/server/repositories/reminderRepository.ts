import { ObjectId } from 'mongodb'
import { getCollections, type ReminderDoc } from '../db/mongo'

export const reminderRepository = {
  async listByOwner(ownerId: ObjectId): Promise<ReminderDoc[]> {
    const { reminders } = await getCollections()
    return reminders
      .find({ ownerId })
      .sort({ completedAt: 1, dueDateKey: 1, createdAt: -1 })
      .toArray()
  },

  async listByParty(ownerId: ObjectId, partyId: ObjectId): Promise<ReminderDoc[]> {
    const { reminders } = await getCollections()
    return reminders
      .find({ ownerId, partyId })
      .sort({ completedAt: 1, dueDateKey: 1 })
      .toArray()
  },

  async findById(ownerId: ObjectId, id: ObjectId): Promise<ReminderDoc | null> {
    const { reminders } = await getCollections()
    return reminders.findOne({ _id: id, ownerId })
  },

  async create(
    ownerId: ObjectId,
    input: {
      partyId: ObjectId
      amountPaise: number
      dueDateKey: string
      direction: 'receivable' | 'payable'
      notes: string
    },
  ): Promise<ReminderDoc> {
    const { reminders } = await getCollections()
    const now = new Date()
    const doc: ReminderDoc = {
      _id: new ObjectId(),
      ownerId,
      partyId: input.partyId,
      amountPaise: input.amountPaise,
      dueDateKey: input.dueDateKey,
      direction: input.direction,
      notes: input.notes.trim(),
      completedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    await reminders.insertOne(doc)
    return doc
  },

  async update(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      partyId: ObjectId
      amountPaise: number
      dueDateKey: string
      direction: 'receivable' | 'payable'
      notes: string
    },
  ): Promise<ReminderDoc | null> {
    const { reminders } = await getCollections()
    return reminders.findOneAndUpdate(
      { _id: id, ownerId },
      {
        $set: {
          partyId: input.partyId,
          amountPaise: input.amountPaise,
          dueDateKey: input.dueDateKey,
          direction: input.direction,
          notes: input.notes.trim(),
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    )
  },

  async setCompleted(
    ownerId: ObjectId,
    id: ObjectId,
    completed: boolean,
  ): Promise<ReminderDoc | null> {
    const { reminders } = await getCollections()
    return reminders.findOneAndUpdate(
      { _id: id, ownerId },
      {
        $set: {
          completedAt: completed ? new Date() : null,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    )
  },

  async deleteById(ownerId: ObjectId, id: ObjectId): Promise<boolean> {
    const { reminders } = await getCollections()
    const result = await reminders.deleteOne({ _id: id, ownerId })
    return result.deletedCount === 1
  },

  async deleteByParty(ownerId: ObjectId, partyId: ObjectId): Promise<void> {
    const { reminders } = await getCollections()
    await reminders.deleteMany({ ownerId, partyId })
  },
}
