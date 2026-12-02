import { ObjectId } from 'mongodb'
import type { ReminderDTO } from '@/shared/types/finance'
import { getTodayISTDateKey } from '@/shared/utils/date'
import { NotFoundError } from '../errors'
import { partyRepository } from '../repositories/partyRepository'
import { reminderRepository } from '../repositories/reminderRepository'
import { toReminderDTO } from './mappers'

export const reminderService = {
  async listReminders(
    ownerId: ObjectId,
    todayKey: string = getTodayISTDateKey(),
  ): Promise<ReminderDTO[]> {
    const docs = await reminderRepository.listByOwner(ownerId)
    const partyIds = Array.from(
      new Set(docs.map((d) => d.partyId.toHexString())),
    ).map((id) => new ObjectId(id))
    const parties = await partyRepository.findByIds(ownerId, partyIds)
    const partyMap = new Map(parties.map((p) => [p._id.toHexString(), p]))

    return docs.map((doc) =>
      toReminderDTO(doc, partyMap.get(doc.partyId.toHexString()) ?? null, todayKey),
    )
  },

  async createReminder(
    ownerId: ObjectId,
    input: {
      partyId: ObjectId
      amountPaise: number
      dueDateKey: string
      direction: 'receivable' | 'payable'
      notes: string
    },
  ): Promise<ReminderDTO> {
    const party = await partyRepository.findById(ownerId, input.partyId)
    if (!party) {
      throw new NotFoundError('Party not found')
    }
    const created = await reminderRepository.create(ownerId, input)
    return toReminderDTO(created, party)
  },

  async updateReminder(
    ownerId: ObjectId,
    id: ObjectId,
    input: {
      partyId: ObjectId
      amountPaise: number
      dueDateKey: string
      direction: 'receivable' | 'payable'
      notes: string
    },
  ): Promise<ReminderDTO> {
    const party = await partyRepository.findById(ownerId, input.partyId)
    if (!party) {
      throw new NotFoundError('Party not found')
    }
    const updated = await reminderRepository.update(ownerId, id, input)
    if (!updated) {
      throw new NotFoundError('Reminder not found')
    }
    return toReminderDTO(updated, party)
  },

  async setCompleted(
    ownerId: ObjectId,
    id: ObjectId,
    completed: boolean,
  ): Promise<ReminderDTO> {
    const updated = await reminderRepository.setCompleted(ownerId, id, completed)
    if (!updated) {
      throw new NotFoundError('Reminder not found')
    }
    const party = await partyRepository.findById(ownerId, updated.partyId)
    return toReminderDTO(updated, party)
  },

  async deleteReminder(ownerId: ObjectId, id: ObjectId): Promise<void> {
    const deleted = await reminderRepository.deleteById(ownerId, id)
    if (!deleted) {
      throw new NotFoundError('Reminder not found')
    }
  },
}
