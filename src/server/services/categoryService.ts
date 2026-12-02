import { ObjectId } from 'mongodb'
import type { CategoryScope } from '@/shared/constants/finance'
import type { CategoryDTO } from '@/shared/types/finance'
import { ConflictError, NotFoundError } from '../errors'
import { categoryRepository } from '../repositories/categoryRepository'
import { toCategoryDTO } from './mappers'

export const categoryService = {
  async listCategories(
    ownerId: ObjectId,
    scope?: CategoryScope,
  ): Promise<CategoryDTO[]> {
    await categoryRepository.ensureDefaultsForOwner(ownerId)
    const docs = await categoryRepository.listByOwner(ownerId, scope)
    return docs.map(toCategoryDTO)
  },

  async createCategory(
    ownerId: ObjectId,
    input: { name: string; scope: CategoryScope; color: string },
  ): Promise<CategoryDTO> {
    const existing = await categoryRepository.findByScopeAndName(
      ownerId,
      input.scope,
      input.name,
    )
    if (existing) {
      throw new ConflictError(
        `Category "${input.name.trim()}" already exists in ${input.scope}`,
      )
    }
    const created = await categoryRepository.create(ownerId, input)
    return toCategoryDTO(created)
  },

  async updateCategory(
    ownerId: ObjectId,
    id: ObjectId,
    input: { name: string; scope: CategoryScope; color: string },
  ): Promise<CategoryDTO> {
    const current = await categoryRepository.findById(ownerId, id)
    if (!current) {
      throw new NotFoundError('Category not found')
    }
    const duplicate = await categoryRepository.findByScopeAndName(
      ownerId,
      input.scope,
      input.name,
    )
    if (duplicate && !duplicate._id.equals(id)) {
      throw new ConflictError(
        `Category "${input.name.trim()}" already exists in ${input.scope}`,
      )
    }
    const updated = await categoryRepository.update(ownerId, id, input)
    if (!updated) {
      throw new NotFoundError('Category not found')
    }
    return toCategoryDTO(updated)
  },

  async deleteCategory(ownerId: ObjectId, id: ObjectId): Promise<void> {
    const current = await categoryRepository.findById(ownerId, id)
    if (!current) {
      throw new NotFoundError('Category not found')
    }
    if (current.isDefault && current.name === 'Other') {
      throw new ConflictError('The fallback "Other" category cannot be deleted')
    }
    await categoryRepository.deleteById(ownerId, id)
  },
}
