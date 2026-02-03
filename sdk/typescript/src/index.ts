// @proteus/sdk
// Main entry point

// Client factory
export { createProteus, createAndInitialize, Proteus } from './client'

// Types
export type {
  ProteusConfig,
  ProteusMode,
  ProteusRecord,
  CreateRecordParams,
  ListRecordsParams,
  User,
  Session,
  CreditTransaction,
  TransactionParams,
  ToolDefinition,
  ParameterDefinition,
} from './types'

// Errors
export {
  ProteusError,
  AuthenticationError,
  InvalidCredentialsError,
  SessionExpiredError,
  PermissionDeniedError,
  NotFoundError,
  AlreadyExistsError,
  ValidationError,
  RateLimitError,
  QuotaExceededError,
  InsufficientCreditsError,
  NetworkError,
  TimeoutError,
  ServiceUnavailableError,
  NotInitializedError,
  NotSupportedError,
  ConfigurationError,
  isProteusError,
  isRetryable,
  wrapError,
  ErrorCode,
} from './errors'
export type { ValidationIssue } from './errors'

// Resources (for advanced usage)
export { RecordsResource, RecordsQueryBuilder } from './resources/records'
export { AuthResource } from './resources/auth'
export { CreditsResource } from './resources/credits'

// Adapters (for custom implementations)
export type { StorageAdapter } from './adapters/storage'
export { BaseStorageAdapter } from './adapters/storage'

// Mode adapters (for direct use)
export { DevAdapter } from './modes/dev'
export { StandaloneAdapter } from './modes/standalone'
export { ProteusAdapter } from './modes/proteus'
export { ToolsOnlyAdapter } from './modes/tools-only'
