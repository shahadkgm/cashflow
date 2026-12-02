import { deleteCookie, getCookie, setCookie } from '@tanstack/react-start/server'
import { ObjectId } from 'mongodb'
import { getCollections } from '../db/mongo'
import { getServerEnv } from '../env'
import { UnauthorizedError } from '../errors'
import { signAuthToken, verifyAuthToken } from './jwt'

export const SESSION_COOKIE_NAME = 'kb_session'
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7 // 7 days

export interface AuthenticatedSession {
  ownerId: ObjectId
  userId: string
  name: string
  username: string
  email: string
  createdAt: string
}

export async function createSessionCookie(payload: {
  userId: string
  username: string
  email: string
}): Promise<void> {
  const env = getServerEnv()
  const token = await signAuthToken({
    sub: payload.userId,
    username: payload.username,
    email: payload.email,
  })
  setCookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_MAX_AGE_SECONDS,
  })
}

export function clearSessionCookie(): void {
  const env = getServerEnv()
  deleteCookie(SESSION_COOKIE_NAME, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/',
  })
}

export async function getOptionalAuth(): Promise<AuthenticatedSession | null> {
  const token = getCookie(SESSION_COOKIE_NAME)
  if (!token) return null

  const verified = await verifyAuthToken(token)
  if (!verified || !ObjectId.isValid(verified.sub)) {
    return null
  }

  const { users } = await getCollections()
  const user = await users.findOne(
    { _id: new ObjectId(verified.sub) },
    { projection: { passwordHash: 0 } },
  )
  if (!user) {
    return null
  }

  return {
    ownerId: user._id,
    userId: user._id.toHexString(),
    name: user.name,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt.toISOString(),
  }
}

export async function requireAuth(): Promise<AuthenticatedSession> {
  const session = await getOptionalAuth()
  if (!session) {
    throw new UnauthorizedError('Please sign in to continue')
  }
  return session
}
