import { SignJWT, jwtVerify } from 'jose'
import { getServerEnv } from '../env'

export interface SessionJwtPayload {
  sub: string
  username: string
  email: string
}

function getSecretKey(): Uint8Array {
  const env = getServerEnv()
  return new TextEncoder().encode(env.JWT_SECRET)
}

export async function signAuthToken(payload: SessionJwtPayload): Promise<string> {
  const env = getServerEnv()
  return new SignJWT({
    username: payload.username,
    email: payload.email,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(env.JWT_EXPIRES_IN)
    .sign(getSecretKey())
}

export async function verifyAuthToken(
  token: string,
): Promise<SessionJwtPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey(), {
      algorithms: ['HS256'],
    })
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.username !== 'string' ||
      typeof payload.email !== 'string'
    ) {
      return null
    }
    return {
      sub: payload.sub,
      username: payload.username,
      email: payload.email,
    }
  } catch {
    return null
  }
}
