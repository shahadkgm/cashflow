import type { AuthUserDTO } from '@/shared/types/finance'
import {
  changePasswordSchema,
  loginSchema,
  updateProfileSchema,
} from '@/shared/schemas/finance'
import {
  clearSessionCookie,
  createSessionCookie,
  getOptionalAuth,
  requireAuth,
} from '../auth/session'
import { normalizeControllerError } from '../errors'
import { authService } from '../services/authService'

export const authController = {
  async getSession(): Promise<{ user: AuthUserDTO | null }> {
    try {
      const session = await getOptionalAuth()
      if (!session) return { user: null }
      return {
        user: {
          id: session.userId,
          name: session.name,
          username: session.username,
          email: session.email,
          createdAt: session.createdAt,
        },
      }
    } catch {
      return { user: null }
    }
  },

  async login(rawInput: unknown): Promise<{ user: AuthUserDTO }> {
    try {
      const input = loginSchema.parse(rawInput)
      const user = await authService.login(input.identifier, input.password)
      await createSessionCookie({
        userId: user.id,
        username: user.username,
        email: user.email,
      })
      return { user }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async logout(): Promise<{ success: true }> {
    clearSessionCookie()
    return { success: true }
  },

  async updateProfile(rawInput: unknown): Promise<{ user: AuthUserDTO }> {
    try {
      const session = await requireAuth()
      const input = updateProfileSchema.parse(rawInput)
      const user = await authService.updateProfile(session.ownerId, input)
      await createSessionCookie({
        userId: user.id,
        username: user.username,
        email: user.email,
      })
      return { user }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },

  async changePassword(rawInput: unknown): Promise<{ success: true }> {
    try {
      const session = await requireAuth()
      const input = changePasswordSchema.parse(rawInput)
      await authService.changePassword(session.ownerId, input)
      return { success: true }
    } catch (err) {
      throw normalizeControllerError(err)
    }
  },
}
