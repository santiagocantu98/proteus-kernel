import { ErrorCode, ErrorStatusCode } from './types'

export { ErrorCode } from './types'

/**
 * Base error class for all Proteus SDK errors
 *
 * @example
 * ```typescript
 * try {
 *   await proteus.records.get('invalid-id')
 * } catch (error) {
 *   if (error instanceof ProteusError) {
 *     console.log(error.code)       // 'resource/not-found'
 *     console.log(error.statusCode) // 404
 *     console.log(error.message)    // 'Record not found: invalid-id'
 *   }
 * }
 * ```
 */
export class ProteusError extends Error {
  readonly code: string
  readonly statusCode: number
  readonly timestamp: Date
  readonly context?: Record<string, unknown>

  constructor(
    message: string,
    code: string = ErrorCode.UNKNOWN,
    statusCode?: number,
    context?: Record<string, unknown>
  ) {
    super(message)
    this.name = 'ProteusError'
    this.code = code
    this.statusCode =
      statusCode ?? ErrorStatusCode[code as keyof typeof ErrorStatusCode] ?? 500
    this.timestamp = new Date()
    this.context = context

    // Maintains proper stack trace in V8 (Node/Chrome)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, this.constructor)
    }

    // Ensure instanceof works correctly
    Object.setPrototypeOf(this, new.target.prototype)
  }

  /**
   * Convert to plain object for logging/serialization
   */
  toJSON(): Record<string, unknown> {
    return {
      name: this.name,
      message: this.message,
      code: this.code,
      statusCode: this.statusCode,
      timestamp: this.timestamp.toISOString(),
      context: this.context,
      stack: this.stack,
    }
  }

  /**
   * Check if error is retryable
   */
  get isRetryable(): boolean {
    const retryableCodes: string[] = [
      ErrorCode.NETWORK_ERROR,
      ErrorCode.TIMEOUT,
      ErrorCode.SERVICE_UNAVAILABLE,
      ErrorCode.RATE_LIMITED,
    ]
    return retryableCodes.includes(this.code)
  }
}

// ============================================================
// Authentication Errors
// ============================================================

/**
 * Thrown when authentication is required but not provided
 */
export class AuthenticationError extends ProteusError {
  constructor(
    message: string = 'Authentication required',
    context?: Record<string, unknown>
  ) {
    super(message, ErrorCode.AUTHENTICATION_REQUIRED, 401, context)
    this.name = 'AuthenticationError'
  }
}

/**
 * Thrown when credentials are invalid
 */
export class InvalidCredentialsError extends ProteusError {
  constructor(
    message: string = 'Invalid credentials',
    context?: Record<string, unknown>
  ) {
    super(message, ErrorCode.INVALID_CREDENTIALS, 401, context)
    this.name = 'InvalidCredentialsError'
  }
}

/**
 * Thrown when session has expired
 */
export class SessionExpiredError extends ProteusError {
  constructor(
    message: string = 'Session has expired',
    context?: Record<string, unknown>
  ) {
    super(message, ErrorCode.SESSION_EXPIRED, 401, context)
    this.name = 'SessionExpiredError'
  }
}

/**
 * Alias for AuthenticationError - convenient shorthand
 */
export { AuthenticationError as AuthError }

/**
 * Thrown when user doesn't have permission
 */
export class PermissionDeniedError extends ProteusError {
  constructor(
    message: string = 'Permission denied',
    context?: Record<string, unknown>
  ) {
    super(message, ErrorCode.PERMISSION_DENIED, 403, context)
    this.name = 'PermissionDeniedError'
  }
}

/**
 * Alias for PermissionDeniedError - convenient shorthand
 */
export { PermissionDeniedError as PermissionError }

// ============================================================
// Resource Errors
// ============================================================

/**
 * Thrown when a requested resource is not found
 */
export class NotFoundError extends ProteusError {
  readonly resourceType?: string
  readonly resourceId?: string

  constructor(
    message: string = 'Resource not found',
    resourceType?: string,
    resourceId?: string
  ) {
    super(message, ErrorCode.NOT_FOUND, 404, { resourceType, resourceId })
    this.name = 'NotFoundError'
    this.resourceType = resourceType
    this.resourceId = resourceId
  }

  static forRecord(id: string): NotFoundError {
    return new NotFoundError(`Record not found: ${id}`, 'record', id)
  }

  static forUser(id: string): NotFoundError {
    return new NotFoundError(`User not found: ${id}`, 'user', id)
  }
}

/**
 * Thrown when trying to create a resource that already exists
 */
export class AlreadyExistsError extends ProteusError {
  constructor(
    message: string = 'Resource already exists',
    context?: Record<string, unknown>
  ) {
    super(message, ErrorCode.ALREADY_EXISTS, 409, context)
    this.name = 'AlreadyExistsError'
  }
}

/**
 * Validation issue details
 */
export interface ValidationIssue {
  field: string
  message: string
  code?: string
}

/**
 * Thrown when input validation fails
 */
export class ValidationError extends ProteusError {
  readonly errors: ValidationIssue[]

  constructor(
    message: string = 'Validation failed',
    errors: ValidationIssue[] = []
  ) {
    super(message, ErrorCode.INVALID_INPUT, 400, { errors })
    this.name = 'ValidationError'
    this.errors = errors
  }

  static fromIssues(issues: ValidationIssue[]): ValidationError {
    const message = issues.map((i) => `${i.field}: ${i.message}`).join(', ')
    return new ValidationError(`Validation failed: ${message}`, issues)
  }
}

// ============================================================
// Rate Limiting Errors
// ============================================================

/**
 * Thrown when rate limit is exceeded
 */
export class RateLimitError extends ProteusError {
  readonly retryAfter?: number

  constructor(message: string = 'Rate limit exceeded', retryAfter?: number) {
    super(message, ErrorCode.RATE_LIMITED, 429, { retryAfter })
    this.name = 'RateLimitError'
    this.retryAfter = retryAfter
  }
}

/**
 * Thrown when quota is exceeded
 */
export class QuotaExceededError extends ProteusError {
  constructor(
    message: string = 'Quota exceeded',
    context?: Record<string, unknown>
  ) {
    super(message, ErrorCode.QUOTA_EXCEEDED, 429, context)
    this.name = 'QuotaExceededError'
  }
}

// ============================================================
// Credits Errors
// ============================================================

/**
 * Thrown when there are insufficient credits for an operation
 */
export class InsufficientCreditsError extends ProteusError {
  readonly required: number
  readonly available: number

  constructor(required: number, available: number) {
    super(
      `Insufficient credits. Required: ${required}, Available: ${available}`,
      ErrorCode.INSUFFICIENT_CREDITS,
      402,
      { required, available }
    )
    this.name = 'InsufficientCreditsError'
    this.required = required
    this.available = available
  }
}

// ============================================================
// Network Errors
// ============================================================

/**
 * Thrown when a network error occurs
 */
export class NetworkError extends ProteusError {
  readonly originalError?: Error

  constructor(message: string = 'Network error', originalError?: Error) {
    super(message, ErrorCode.NETWORK_ERROR, 503, {
      originalError: originalError?.message,
    })
    this.name = 'NetworkError'
    this.originalError = originalError
  }

  static fromFetch(error: Error): NetworkError {
    return new NetworkError(`Network request failed: ${error.message}`, error)
  }
}

/**
 * Thrown when a request times out
 */
export class TimeoutError extends ProteusError {
  readonly timeoutMs: number

  constructor(message: string = 'Request timed out', timeoutMs: number = 30000) {
    super(message, ErrorCode.TIMEOUT, 504, { timeoutMs })
    this.name = 'TimeoutError'
    this.timeoutMs = timeoutMs
  }
}

/**
 * Thrown when service is unavailable
 */
export class ServiceUnavailableError extends ProteusError {
  constructor(message: string = 'Service temporarily unavailable') {
    super(message, ErrorCode.SERVICE_UNAVAILABLE, 503)
    this.name = 'ServiceUnavailableError'
  }
}

// ============================================================
// SDK Errors
// ============================================================

/**
 * Thrown when SDK is not initialized
 */
export class NotInitializedError extends ProteusError {
  constructor(
    message: string = 'SDK not initialized. Call initialize() first.'
  ) {
    super(message, ErrorCode.NOT_INITIALIZED, 500)
    this.name = 'NotInitializedError'
  }
}

/**
 * Thrown when operation is not supported in current mode
 */
export class NotSupportedError extends ProteusError {
  readonly mode: string
  readonly operation: string

  constructor(operation: string, mode: string) {
    super(
      `Operation '${operation}' is not supported in '${mode}' mode`,
      ErrorCode.NOT_SUPPORTED,
      501,
      { operation, mode }
    )
    this.name = 'NotSupportedError'
    this.mode = mode
    this.operation = operation
  }
}

/**
 * Thrown when SDK configuration is invalid
 */
export class ConfigurationError extends ProteusError {
  constructor(message: string, context?: Record<string, unknown>) {
    super(message, ErrorCode.CONFIGURATION_ERROR, 500, context)
    this.name = 'ConfigurationError'
  }

  static missingField(field: string): ConfigurationError {
    return new ConfigurationError(`Missing required configuration: ${field}`, {
      field,
    })
  }
}

// ============================================================
// Error Utilities
// ============================================================

/**
 * Check if an error is a Proteus SDK error
 */
export function isProteusError(error: unknown): error is ProteusError {
  return error instanceof ProteusError
}

/**
 * Check if error is retryable
 */
export function isRetryable(error: unknown): boolean {
  if (isProteusError(error)) {
    return error.isRetryable
  }
  return false
}

/**
 * Check if error is an authentication error
 */
export function isAuthError(error: unknown): error is AuthenticationError {
  return error instanceof AuthenticationError
}

/**
 * Check if error is a validation error
 */
export function isValidationError(error: unknown): error is ValidationError {
  return error instanceof ValidationError
}

/**
 * Check if error is a network error
 */
export function isNetworkError(error: unknown): error is NetworkError {
  return error instanceof NetworkError
}

/**
 * Check if error is a permission error
 */
export function isPermissionError(error: unknown): error is PermissionDeniedError {
  return error instanceof PermissionDeniedError
}

/**
 * Check if error is a rate limit error
 */
export function isRateLimitError(error: unknown): error is RateLimitError {
  return error instanceof RateLimitError
}

/**
 * Wrap unknown errors in ProteusError
 */
export function wrapError(error: unknown): ProteusError {
  if (isProteusError(error)) {
    return error
  }

  if (error instanceof Error) {
    return new ProteusError(error.message, ErrorCode.UNKNOWN, 500, {
      originalError: error.name,
      stack: error.stack,
    })
  }

  return new ProteusError(String(error), ErrorCode.UNKNOWN)
}

/**
 * Create error from HTTP response
 */
export async function errorFromResponse(
  response: Response
): Promise<ProteusError> {
  let body: Record<string, unknown>
  try {
    body = (await response.json()) as Record<string, unknown>
  } catch {
    body = { message: response.statusText }
  }

  const message =
    (body.message as string) ??
    (body.error as string) ??
    `HTTP ${response.status}`
  const code = (body.code as string) ?? ErrorCode.UNKNOWN

  switch (response.status) {
    case 400:
      return new ValidationError(message, body.errors as ValidationIssue[])
    case 401:
      return new AuthenticationError(message)
    case 403:
      return new PermissionDeniedError(message)
    case 404:
      return new NotFoundError(message)
    case 409:
      return new AlreadyExistsError(message)
    case 429:
      return new RateLimitError(message, body.retryAfter as number)
    case 402:
      return new InsufficientCreditsError(
        (body.required as number) ?? 0,
        (body.available as number) ?? 0
      )
    case 503:
      return new ServiceUnavailableError(message)
    default:
      return new ProteusError(message, code, response.status)
  }
}
