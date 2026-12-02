import { z } from 'zod'

const serverEnvSchema = z.object({
  MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017'),
  MONGODB_DB: z.string().min(1).default('khatabook_cashbook'),
  JWT_SECRET: z
    .string()
    .min(16, 'JWT_SECRET must be at least 16 characters')
    .default('khatabook-cashbook-dev-secret-key-2026'),
  JWT_EXPIRES_IN: z.string().min(1).default('7d'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
})

export type ServerEnv = z.infer<typeof serverEnvSchema>

let cachedEnv: ServerEnv | null = null

export function getServerEnv(): ServerEnv {
  if (cachedEnv) return cachedEnv
  const parsed = serverEnvSchema.safeParse({
    MONGODB_URI: process.env.MONGODB_URI,
    MONGODB_DB: process.env.MONGODB_DB,
    JWT_SECRET: process.env.JWT_SECRET,
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN,
    NODE_ENV: process.env.NODE_ENV,
  })
  if (!parsed.success) {
    const first = parsed.error.issues[0]
    throw new Error(
      `Invalid server environment (${first?.path.join('.') || 'config'}): ${first?.message || 'Check environment variables'}`,
    )
  }
  if (
    parsed.data.NODE_ENV === 'production' &&
    parsed.data.JWT_SECRET.includes('dev-secret')
  ) {
    throw new Error('Production deployment requires a secure JWT_SECRET environment variable')
  }
  cachedEnv = parsed.data
  return cachedEnv
}
