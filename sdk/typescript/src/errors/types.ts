/**
 * Error codes for Proteus SDK
 */
export const ErrorCode = {
  // Authentication errors (1xxx)
  AUTHENTICATION_REQUIRED: 'auth/required',
  INVALID_CREDENTIALS: 'auth/invalid-credentials',
  SESSION_EXPIRED: 'auth/session-expired',
  INVALID_TOKEN: 'auth/invalid-token',
  PERMISSION_DENIED: 'auth/permission-denied',

  // Resource errors (2xxx)
  NOT_FOUND: 'resource/not-found',
  ALREADY_EXISTS: 'resource/already-exists',
  INVALID_INPUT: 'resource/invalid-input',
  CONFLICT: 'resource/conflict',

  // Rate limiting (3xxx)
  RATE_LIMITED: 'rate/limited',
  QUOTA_EXCEEDED: 'rate/quota-exceeded',

  // Credits errors (4xxx)
  INSUFFICIENT_CREDITS: 'credits/insufficient',
  INVALID_TRANSACTION: 'credits/invalid-transaction',

  // Network errors (5xxx)
  NETWORK_ERROR: 'network/error',
  TIMEOUT: 'network/timeout',
  SERVICE_UNAVAILABLE: 'network/unavailable',

  // SDK errors (6xxx)
  NOT_INITIALIZED: 'sdk/not-initialized',
  INVALID_MODE: 'sdk/invalid-mode',
  NOT_SUPPORTED: 'sdk/not-supported',
  CONFIGURATION_ERROR: 'sdk/configuration-error',

  // Unknown
  UNKNOWN: 'unknown',
} as const

export type ErrorCode = (typeof ErrorCode)[keyof typeof ErrorCode]

/**
 * Map error codes to HTTP status codes
 */
export const ErrorStatusCode: Record<ErrorCode, number> = {
  [ErrorCode.AUTHENTICATION_REQUIRED]: 401,
  [ErrorCode.INVALID_CREDENTIALS]: 401,
  [ErrorCode.SESSION_EXPIRED]: 401,
  [ErrorCode.INVALID_TOKEN]: 401,
  [ErrorCode.PERMISSION_DENIED]: 403,

  [ErrorCode.NOT_FOUND]: 404,
  [ErrorCode.ALREADY_EXISTS]: 409,
  [ErrorCode.INVALID_INPUT]: 400,
  [ErrorCode.CONFLICT]: 409,

  [ErrorCode.RATE_LIMITED]: 429,
  [ErrorCode.QUOTA_EXCEEDED]: 429,

  [ErrorCode.INSUFFICIENT_CREDITS]: 402,
  [ErrorCode.INVALID_TRANSACTION]: 400,

  [ErrorCode.NETWORK_ERROR]: 503,
  [ErrorCode.TIMEOUT]: 504,
  [ErrorCode.SERVICE_UNAVAILABLE]: 503,

  [ErrorCode.NOT_INITIALIZED]: 500,
  [ErrorCode.INVALID_MODE]: 400,
  [ErrorCode.NOT_SUPPORTED]: 501,
  [ErrorCode.CONFIGURATION_ERROR]: 500,

  [ErrorCode.UNKNOWN]: 500,
}
