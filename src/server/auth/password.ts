import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const scrypt = promisify(scryptCallback)
const KEY_LENGTH = 64

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex')
  const derivedKey = (await scrypt(password, salt, KEY_LENGTH)) as Buffer
  return `${salt}:${derivedKey.toString('hex')}`
}

export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split(':')
  if (parts.length !== 2) return false
  const [salt, hexKey] = parts
  if (!salt || !hexKey) return false
  const expectedKey = Buffer.from(hexKey, 'hex')
  const derivedKey = (await scrypt(password, salt, KEY_LENGTH)) as Buffer
  if (expectedKey.length !== derivedKey.length) return false
  return timingSafeEqual(expectedKey, derivedKey)
}
