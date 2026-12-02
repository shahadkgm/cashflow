import { ObjectId } from 'mongodb'
import {
  ALL_DEFAULT_CATEGORIES,
  type CategoryScope,
} from '@/shared/constants/finance'
import { getCollections, type CategoryDoc } from '../db/mongo'

export const categoryRepository = {
  async ensureDefaultsForOwner(ownerId: ObjectId): Promise<void> {
    const { categories } = await getCollections()
    const existingCount = await categories.countDocuments({ ownerId })
    if (existingCount > 0) return

    const now = new Date()
    const docs: CategoryDoc[] = ALL_DEFAULT_CATEGORIES.map((seed) => ({
      _id: new ObjectId(),
      ownerId,
      name: seed.name,
      scope: seed.scope,
      color: seed.color,
      isDefault: true,
      createdAt: now,
      updatedAt: now,
    }))
    await categories.insertMany(docs, { ordered: false }).catch(() => {
      // Ignore duplicate key race if two concurrent requests seed defaults
    })
  },

  async listByOwner(
    ownerId: ObjectId,
    scope?: CategoryScope,
  ): Promise<CategoryDoc[]> {
    const { categories } = await getCollections()
    const filter: { ownerId: ObjectId; scope?: CategoryScope } = { ownerId }
    if (scope) filter.scope = scope
    return categories
      .find(filter)
      .sort({ scope: 1, isDefault: -1, name: 1 })
      .toArray()
  },

  async findById(ownerId: ObjectId, id: ObjectId): Promise<CategoryDoc | null> {
    const { categories } = await getCollections()
    return categories.findOne({ _id: id, ownerId })
  },

  async findByScopeAndName(
    ownerId: ObjectId,
    scope: CategoryScope,
    name: string,
  ): Promise<CategoryDoc | null> {
    const { categories } = await getCollections()
    return categories.findOne({
      ownerId,
      scope,
      name: { $regex: `^${escapeRegex(name.trim())}$`, $options: 'i' },
    })
  },

  async create(
    ownerId: ObjectId,
    input: { name: string; scope: CategoryScope; color: string },
  ): Promise<CategoryDoc> {
    const { categories } = await getCollections()
    const now = new Date()
    const doc: CategoryDoc = {
      _id: new ObjectId(),
      ownerId,
      name: input.name.trim(),
      scope: input.scope,
      color: input.color,
      isDefault: false,
      createdAt: now,
      updatedAt: now,
    }
    await categories.insertOne(doc)
    return doc
  },

  async update(
    ownerId: ObjectId,
    id: ObjectId,
    input: { name: string; scope: CategoryScope; color: string },
  ): Promise<CategoryDoc | null> {
    const { categories } = await getCollections()
    return categories.findOneAndUpdate(
      { _id: id, ownerId },
      {
        $set: {
          name: input.name.trim(),
          scope: input.scope,
          color: input.color,
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    )
  },

  async deleteById(ownerId: ObjectId, id: ObjectId): Promise<boolean> {
    const { categories } = await getCollections()
    const result = await categories.deleteOne({ _id: id, ownerId })
    return result.deletedCount === 1
  },
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
