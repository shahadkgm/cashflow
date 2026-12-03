import { ObjectId } from 'mongodb'
import type { NoteOptionDTO } from '@/shared/types/finance'
import { ConflictError, NotFoundError } from '../errors'
import { noteOptionRepository } from '../repositories/noteOptionRepository'

function toNoteOptionDTO(doc: {
  _id: ObjectId
  label: string
  createdAt: Date
  updatedAt: Date
}): NoteOptionDTO {
  return {
    id: doc._id.toHexString(),
    label: doc.label,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  }
}

export const noteOptionService = {
  async listOptions(ownerId: ObjectId): Promise<NoteOptionDTO[]> {
    await noteOptionRepository.ensureDefaultsForOwner(ownerId)
    const docs = await noteOptionRepository.listByOwner(ownerId)
    return docs.map(toNoteOptionDTO)
  },

  async createOption(ownerId: ObjectId, label: string): Promise<NoteOptionDTO> {
    const existing = await noteOptionRepository.findByLabel(ownerId, label)
    if (existing) {
      throw new ConflictError(`Option "${label.trim()}" already exists`)
    }
    const created = await noteOptionRepository.create(ownerId, label)
    return toNoteOptionDTO(created)
  },

  async updateOption(
    ownerId: ObjectId,
    id: ObjectId,
    label: string,
  ): Promise<NoteOptionDTO> {
    const current = await noteOptionRepository.findById(ownerId, id)
    if (!current) {
      throw new NotFoundError('Option not found')
    }
    const duplicate = await noteOptionRepository.findByLabel(ownerId, label)
    if (duplicate && !duplicate._id.equals(id)) {
      throw new ConflictError(`Option "${label.trim()}" already exists`)
    }
    const updated = await noteOptionRepository.update(ownerId, id, label)
    if (!updated) {
      throw new NotFoundError('Option not found')
    }
    return toNoteOptionDTO(updated)
  },

  async deleteOption(ownerId: ObjectId, id: ObjectId): Promise<void> {
    const deleted = await noteOptionRepository.deleteById(ownerId, id)
    if (!deleted) {
      throw new NotFoundError('Option not found')
    }
  },
}
