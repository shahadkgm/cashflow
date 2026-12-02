import { ZodError } from 'zod'

export class AppError extends Error {
  readonly code: string
  readonly statusCode: number

  constructor(message: string, code = 'INTERNAL_ERROR', statusCode = 500) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.statusCode = statusCode
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required') {
    super(message, 'UNAUTHORIZED', 401)
    this.name = 'UnauthorizedError'
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to access this resource') {
    super(message, 'FORBIDDEN', 403)
    this.name = 'ForbiddenError'
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR', 400)
    this.name = 'ValidationError'
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Requested record was not found') {
    super(message, 'NOT_FOUND', 404)
    this.name = 'NotFoundError'
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, 'CONFLICT', 409)
    this.name = 'ConflictError'
  }
}

export function normalizeControllerError(error: unknown): Error {
  if (error instanceof AppError) {
    return new Error(error.message)
  }
  if (error instanceof ZodError) {
    const firstIssue = error.issues[0]
    return new Error(firstIssue?.message ?? 'Invalid input data')
  }
  if (error instanceof Error) {
    return error
  }
  return new Error('An unexpected server error occurred')
}
