import fs from 'node:fs'
import path from 'node:path'
import { hashPassword } from '../src/server/auth/password'
import { getCollections, getMongoClient } from '../src/server/db/mongo'
import { categoryRepository } from '../src/server/repositories/categoryRepository'
import { userRepository } from '../src/server/repositories/userRepository'

function loadEnvFile(): void {
  const envPath = path.resolve(process.cwd(), '.env')
  if (!fs.existsSync(envPath)) return
  const content = fs.readFileSync(envPath, 'utf8')
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    const eqIdx = line.indexOf('=')
    if (eqIdx === -1) continue
    const key = line.slice(0, eqIdx).trim()
    const value = line.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '')
    if (!(key in process.env)) {
      process.env[key] = value
    }
  }
}

async function seedOwner(): Promise<void> {
  loadEnvFile()

  const name = process.env.SEED_OWNER_NAME || 'Personal Owner'
  const email = (process.env.SEED_OWNER_EMAIL || 'owner@cashbook.local').toLowerCase()
  const username = (process.env.SEED_OWNER_USERNAME || 'owner').toLowerCase()
  const password = process.env.SEED_OWNER_PASSWORD || 'ChangeMe@2026!'

  const { users } = await getCollections()
  const existing = await users.findOne({
    $or: [{ email }, { username }],
  })

  if (existing) {
    await categoryRepository.ensureDefaultsForOwner(existing._id)
    console.log(
      `Owner account already exists (${existing.username} / ${existing.email}). Default categories verified.`,
    )
    return
  }

  const passwordHash = await hashPassword(password)
  const created = await userRepository.createUser({
    name,
    username,
    email,
    passwordHash,
  })
  await categoryRepository.ensureDefaultsForOwner(created._id)

  console.log('Successfully provisioned private owner account:')
  console.log(`  Name:     ${created.name}`)
  console.log(`  Username: ${created.username}`)
  console.log(`  Email:    ${created.email}`)
  console.log('  Default income, expense, and cashbook categories seeded.')
}

seedOwner()
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    const client = await getMongoClient().catch(() => null)
    if (client) await client.close()
  })
