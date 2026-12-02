import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { CATEGORY_SCOPES } from '@/shared/constants/finance'
import {
  categoryCreateSchema,
  categoryUpdateSchema,
  objectIdSchema,
} from '@/shared/schemas/finance'

export const listCategoriesFn = createServerFn({ method: 'GET' })
  .validator((input: unknown) =>
    z.object({ scope: z.enum(CATEGORY_SCOPES).optional() }).parse(input ?? {}),
  )
  .handler(async ({ data }) => {
    const { categoryController } = await import(
      '../controllers/categoryController'
    )
    return categoryController.list(data)
  })

export const createCategoryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => categoryCreateSchema.parse(input))
  .handler(async ({ data }) => {
    const { categoryController } = await import(
      '../controllers/categoryController'
    )
    return categoryController.create(data)
  })

export const updateCategoryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => categoryUpdateSchema.parse(input))
  .handler(async ({ data }) => {
    const { categoryController } = await import(
      '../controllers/categoryController'
    )
    return categoryController.update(data)
  })

export const deleteCategoryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => z.object({ id: objectIdSchema }).parse(input))
  .handler(async ({ data }) => {
    const { categoryController } = await import(
      '../controllers/categoryController'
    )
    return categoryController.remove(data)
  })
