import { ObjectId } from 'mongodb'
import { getCollections, type NoteOptionDoc } from '../db/mongo'

const DEFAULT_NOTE_OPTIONS = ['General', 'Advance', 'Settlement', 'Purchase', 'Sale']

export const noteOptionRepository = {
  async ensureDefaultsForOwner(ownerId: ObjectId): Promise<void> {
    const { noteOptions } = await getCollections()
    const count = await noteOptions.countDocuments({ ownerId })
    if (count > 0) return

    const now = new Date()
    const docs: NoteOptionDoc[] = DEFAULT_NOTE_OPTIONS.map((label) => ({
      _id: new ObjectId(),
      ownerId,
      label,
      createdAt: now,
      updatedAt: now,
    }))
    await noteOptions.insertMany(docs, { ordered: false }).catch(() => {})
  },

  async listByOwner(ownerId: ObjectId): Promise<NoteOptionDoc[]> {
    const { noteOptions } = await getCollections()
    return noteOptions.find({ ownerId }).sort({ label: 1 }).toArray()
  },

  async findById(ownerId: ObjectId, id: ObjectId): Promise<NoteOptionDoc | null> {
    const { noteOptions } = await getCollections()
    return noteOptions.findOne({ _id: id, ownerId })
  },

  async findByLabel(ownerId: ObjectId, label: string): Promise<NoteOptionDoc | null> {
    const { noteOptions } = await getCollections()
    const escaped = label.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return noteOptions.findOne({
      ownerId,
      label: { $regex: `^${escaped}$`, $options: 'i' },
    })
  },

  async create(ownerId: ObjectId, label: string): Promise<NoteOptionDoc> {
    const { noteOptions } = await getCollections()
    const now = new Date()
    const doc: NoteOptionDoc = {
      _id: new ObjectId(),
      ownerId,
      label: label.trim(),
      createdAt: now,
      updatedAt: now,
    }
    await noteOptions.insertOne(doc)
    return doc
  },

  async update(
    ownerId: ObjectId,
    id: ObjectId,
    label: string,
  ): Promise<NoteOptionDoc | null> {
    const { noteOptions } = await getCollections()
    return noteOptions.findOneAndUpdate(
      { _id: id, ownerId },
      { $set: { label: label.trim(), updatedAt: new Date() } },
      { returnDocument: 'after' },
    )
  },

  async deleteById(ownerId: ObjectId, id: ObjectId): Promise<boolean> {
    const { noteOptions } = await getCollections()
    const result = await noteOptions.deleteOne({ _id: id, ownerId })
    return result.deletedCount === 1
  },
}
