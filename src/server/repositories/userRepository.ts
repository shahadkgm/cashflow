import { ObjectId } from 'mongodb'
import { getCollections, type UserDoc } from '../db/mongo'

export const userRepository = {
  async findByIdentifier(identifier: string): Promise<UserDoc | null> {
    const normalized = identifier.trim().toLowerCase()
    const { users } = await getCollections()
    return users.findOne({
      $or: [{ email: normalized }, { username: normalized }],
    })
  },

  async findById(userId: ObjectId): Promise<UserDoc | null> {
    const { users } = await getCollections()
    return users.findOne({ _id: userId })
  },

  async createUser(input: {
    name: string
    username: string
    email: string
    passwordHash: string
  }): Promise<UserDoc> {
    const { users } = await getCollections()
    const now = new Date()
    const doc: UserDoc = {
      _id: new ObjectId(),
      name: input.name.trim(),
      username: input.username.trim().toLowerCase(),
      email: input.email.trim().toLowerCase(),
      passwordHash: input.passwordHash,
      createdAt: now,
      updatedAt: now,
    }
    await users.insertOne(doc)
    return doc
  },

  async updateProfile(
    userId: ObjectId,
    input: { name: string; email: string },
  ): Promise<UserDoc | null> {
    const { users } = await getCollections()
    return users.findOneAndUpdate(
      { _id: userId },
      {
        $set: {
          name: input.name.trim(),
          email: input.email.trim().toLowerCase(),
          updatedAt: new Date(),
        },
      },
      { returnDocument: 'after' },
    )
  },

  async updatePasswordHash(userId: ObjectId, passwordHash: string): Promise<void> {
    const { users } = await getCollections()
    await users.updateOne(
      { _id: userId },
      { $set: { passwordHash, updatedAt: new Date() } },
    )
  },
}
