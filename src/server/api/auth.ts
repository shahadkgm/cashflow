import { createServerFn } from '@tanstack/react-start'
import {
  changePasswordSchema,
  loginSchema,
  updateProfileSchema,
} from '@/shared/schemas/finance'

export const getSessionFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const { authController } = await import('../controllers/authController')
    return authController.getSession()
  },
)

export const loginFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => loginSchema.parse(input))
  .handler(async ({ data }) => {
    const { authController } = await import('../controllers/authController')
    return authController.login(data)
  })

export const logoutFn = createServerFn({ method: 'POST' }).handler(async () => {
  const { authController } = await import('../controllers/authController')
  return authController.logout()
})

export const updateProfileFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => updateProfileSchema.parse(input))
  .handler(async ({ data }) => {
    const { authController } = await import('../controllers/authController')
    return authController.updateProfile(data)
  })

export const changePasswordFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => changePasswordSchema.parse(input))
  .handler(async ({ data }) => {
    const { authController } = await import('../controllers/authController')
    return authController.changePassword(data)
  })
