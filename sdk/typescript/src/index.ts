// @proteus/sdk
// Main entry point

// Client factory
export { createProteus, createAndInitialize, Proteus } from './client'

// Types - New KERNEL_SCHEMA compliant types
export type {
  ProteusConfig,
  ProteusMode,
  ProteusRecord,
  Visibility,
  Status,
  ExternalRef,
  RecordCreate,
  RecordUpdate,
  PrimitiveType,
  Relationship,
  RelationshipCreate,
} from './types'
export { PRIMITIVE_TYPES } from './types'

// Types - Validation utilities
export {
  MODULE_ID_REGEX,
  isValidModuleId,
  validateModuleId,
} from './types'

// Types - Legacy (for adapter compatibility)
export type {
  LegacyRecord,
  CreateRecordParams,
  ListRecordsParams,
  User,
  Session,
  ModuleCredentials,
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
  // Aliases for common naming patterns
  AuthError,
  PermissionError,
  // Type guards for error discrimination
  isAuthError,
  isValidationError,
  isNetworkError,
  isPermissionError,
  isRateLimitError,
} from './errors'
export type { ValidationIssue } from './errors'

// Resources (for advanced usage)
export { RecordsResource, RecordsQueryBuilder } from './resources/records'
export { ProteusRecordsResource, ProteusQueryBuilder } from './resources/proteus-records'
export type { ProteusQueryParams, ProteusStorageAdapter } from './resources/proteus-records'
export { RelationshipsResource } from './resources/relationships'
export type { RelationshipQueryOptions, RelationshipStorageAdapter } from './resources/relationships'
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
