import { ObjectId } from 'mongodb'
import type { AuthUserDTO } from '@/shared/types/finance'
import { hashPassword, verifyPassword } from '../auth/password'
import { getCollections } from '../db/mongo'
import { ConflictError, NotFoundError, UnauthorizedError } from '../errors'
import { categoryRepository } from '../repositories/categoryRepository'
import { userRepository } from '../repositories/userRepository'
import { toAuthUserDTO } from './mappers'

async function maybeBootstrapSeedOwner(
  identifier: string,
  password: string,
) {
  const seedPassword = process.env.SEED_OWNER_PASSWORD?.trim()
  if (!seedPassword || seedPassword.length < 6) return null

  const { users } = await getCollections()
  const existingCount = await users.countDocuments({})
  if (existingCount > 0) return null

  const seedName = process.env.SEED_OWNER_NAME?.trim() || 'Personal Owner'
  const seedEmail = (
    process.env.SEED_OWNER_EMAIL?.trim() || 'owner@cashbook.local'
  ).toLowerCase()
  const seedUsername = (
    process.env.SEED_OWNER_USERNAME?.trim() || 'owner'
  ).toLowerCase()

  const normalizedIdentifier = identifier.trim().toLowerCase()
  const identifierMatches =
    normalizedIdentifier === seedUsername || normalizedIdentifier === seedEmail

  if (!identifierMatches || password !== seedPassword) {
    return null
  }

  const passwordHash = await hashPassword(seedPassword)
  return userRepository.createUser({
    name: seedName,
    username: seedUsername,
    email: seedEmail,
    passwordHash,
  })
}

export const authService = {
  async login(identifier: string, password: string): Promise<AuthUserDTO> {
    let user = await userRepository.findByIdentifier(identifier)
    if (!user) {
      user = await maybeBootstrapSeedOwner(identifier, password)
    }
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
