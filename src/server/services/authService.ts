import { ObjectId } from 'mongodb'
import type { AuthUserDTO } from '@/shared/types/finance'
import { hashPassword, verifyPassword } from '../auth/password'
import { ConflictError, NotFoundError, UnauthorizedError } from '../errors'
import { categoryRepository } from '../repositories/categoryRepository'
import { userRepository } from '../repositories/userRepository'
import { toAuthUserDTO } from './mappers'

export const authService = {
  async login(identifier: string, password: string): Promise<AuthUserDTO> {
    const user = await userRepository.findByIdentifier(identifier)
    if (!user) {
      throw new UnauthorizedError('Invalid username/email or password')
    }
    const valid = await verifyPassword(password, user.passwordHash)
    if (!valid) {
      throw new UnauthorizedError('Invalid username/email or password')
    }
    await categoryRepository.ensureDefaultsForOwner(user._id)
    return toAuthUserDTO(user)
  },

  async updateProfile(
    ownerId: ObjectId,
    input: { name: string; email: string },
  ): Promise<AuthUserDTO> {
    const normalizedEmail = input.email.trim().toLowerCase()
    const existingByEmail = await userRepository.findByIdentifier(normalizedEmail)
    if (existingByEmail && !existingByEmail._id.equals(ownerId)) {
      throw new ConflictError('Another account already uses that email')
    }
    const updated = await userRepository.updateProfile(ownerId, {
      name: input.name,
      email: normalizedEmail,
    })
    if (!updated) {
      throw new NotFoundError('User account not found')
    }
    return toAuthUserDTO(updated)
  },

  async changePassword(
    ownerId: ObjectId,
    input: { currentPassword: string; newPassword: string },
  ): Promise<void> {
    const user = await userRepository.findById(ownerId)
    if (!user) {
      throw new NotFoundError('User account not found')
    }
    const valid = await verifyPassword(input.currentPassword, user.passwordHash)
    if (!valid) {
      throw new UnauthorizedError('Current password is incorrect')
    }
    const nextHash = await hashPassword(input.newPassword)
    await userRepository.updatePasswordHash(ownerId, nextHash)
  },
}
