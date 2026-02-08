import { describe, it, expect } from 'vitest'
import {
  // Factory
  createProteus,
  createAndInitialize,
  Proteus,

  // Types - New KERNEL_SCHEMA
  type ProteusConfig,
  type ProteusMode,
  type ProteusRecord,
  type Visibility,
  type Status,
  type ExternalRef,
  type RecordCreate,
  type RecordUpdate,
  type PrimitiveType,
  type Relationship,
  type RelationshipCreate,
  PRIMITIVE_TYPES,

  // Validation utilities
  MODULE_ID_REGEX,
  isValidModuleId,
  validateModuleId,

  // Types - Legacy
  type LegacyRecord,
  type CreateRecordParams,
  type ListRecordsParams,
  type User,
  type Session,
  type ModuleCredentials,
  type CreditTransaction,
  type TransactionParams,
  type ToolDefinition,
  type ParameterDefinition,

  // Errors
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
  type ValidationIssue,

  // Error utilities
  isProteusError,
  isRetryable,
  wrapError,
  ErrorCode,
  AuthError,
  PermissionError,
  isAuthError,
  isValidationError,
  isNetworkError,
  isPermissionError,
  isRateLimitError,

  // Resources
  RecordsResource,
  RecordsQueryBuilder,
  ProteusRecordsResource,
  ProteusQueryBuilder,
  type ProteusQueryParams,
  type ProteusStorageAdapter,
  RelationshipsResource,
  type RelationshipQueryOptions,
  type RelationshipStorageAdapter,
  AuthResource,
  CreditsResource,

  // Adapters
  type StorageAdapter,
  BaseStorageAdapter,
  DevAdapter,
  StandaloneAdapter,
  ProteusAdapter,
  ToolsOnlyAdapter,
} from '../../src'

describe('SDK Exports', () => {
  describe('Factory functions', () => {
    it('exports createProteus factory', () => {
      expect(createProteus).toBeDefined()
      expect(typeof createProteus).toBe('function')
    })

    it('exports createAndInitialize factory', () => {
      expect(createAndInitialize).toBeDefined()
      expect(typeof createAndInitialize).toBe('function')
    })

    it('exports Proteus class', () => {
      expect(Proteus).toBeDefined()
      expect(typeof Proteus).toBe('function')
    })

    it('can create a dev client', async () => {
      const client = createProteus({ mode: 'dev' })
      expect(client).toBeInstanceOf(Proteus)
      expect(client.mode).toBe('dev')
      await client.initialize()
      await client.dispose()
    })
  })

  describe('KERNEL_SCHEMA types', () => {
    it('exports all primitive types', () => {
      expect(PRIMITIVE_TYPES).toBeDefined()
      expect(PRIMITIVE_TYPES).toContain('entity:person')
      expect(PRIMITIVE_TYPES).toContain('entity:organization')
      expect(PRIMITIVE_TYPES).toContain('entity:event')
      expect(PRIMITIVE_TYPES).toContain('entity:item')
      expect(PRIMITIVE_TYPES).toContain('entity:content')
      expect(PRIMITIVE_TYPES).toContain('entity:transaction')
      expect(PRIMITIVE_TYPES).toContain('entity:relationship')
      expect(PRIMITIVE_TYPES.length).toBe(7)
    })

    it('primitive type values are type-safe', () => {
      // This test verifies TypeScript compilation works with PrimitiveType
      const primitive: PrimitiveType = 'entity:person'
      expect(PRIMITIVE_TYPES).toContain(primitive)
    })

    it('types are usable in TypeScript', () => {
      // This test verifies TypeScript type compilation
      const config: ProteusConfig = { mode: 'dev' }
      const mode: ProteusMode = 'dev'
      const visibility: Visibility = 'module_only'
      const status: Status = 'active'

      expect(config.mode).toBe(mode)
      expect(visibility).toBe('module_only')
      expect(status).toBe('active')
    })
  })

  describe('Validation utilities', () => {
    it('exports MODULE_ID_REGEX', () => {
      expect(MODULE_ID_REGEX).toBeDefined()
      expect(MODULE_ID_REGEX instanceof RegExp).toBe(true)
    })

    it('exports isValidModuleId', () => {
      expect(isValidModuleId).toBeDefined()
      expect(typeof isValidModuleId).toBe('function')
      expect(isValidModuleId('module:test')).toBe(true)
      expect(isValidModuleId('module:my_app')).toBe(true)
      expect(isValidModuleId('invalid')).toBe(false)
      expect(isValidModuleId('module:')).toBe(false)
    })

    it('exports validateModuleId', () => {
      expect(validateModuleId).toBeDefined()
      expect(typeof validateModuleId).toBe('function')
      // Should not throw for valid IDs
      expect(() => validateModuleId('module:test')).not.toThrow()
      // Should throw ValidationError for invalid IDs
      expect(() => validateModuleId('invalid')).toThrow()
    })
  })

  describe('Error classes', () => {
    it('exports ProteusError base class', () => {
      expect(ProteusError).toBeDefined()
      const error = new ProteusError('test', 'test/code', 400)
      expect(error.message).toBe('test')
      expect(error.code).toBe('test/code')
      expect(error.statusCode).toBe(400)
    })

    it('exports all authentication errors', () => {
      expect(AuthenticationError).toBeDefined()
      expect(InvalidCredentialsError).toBeDefined()
      expect(SessionExpiredError).toBeDefined()
      expect(PermissionDeniedError).toBeDefined()

      const authErr = new AuthenticationError()
      expect(authErr.statusCode).toBe(401)
    })

    it('exports resource errors', () => {
      expect(NotFoundError).toBeDefined()
      expect(AlreadyExistsError).toBeDefined()
      expect(ValidationError).toBeDefined()

      const notFound = NotFoundError.forRecord('abc123')
      expect(notFound.message).toContain('abc123')
      expect(notFound.resourceType).toBe('record')
    })

    it('exports rate limiting errors', () => {
      expect(RateLimitError).toBeDefined()
      expect(QuotaExceededError).toBeDefined()

      const rateLimit = new RateLimitError('Too fast', 60)
      expect(rateLimit.retryAfter).toBe(60)
    })

    it('exports credits error', () => {
      expect(InsufficientCreditsError).toBeDefined()

      const creditsErr = new InsufficientCreditsError(100, 50)
      expect(creditsErr.required).toBe(100)
      expect(creditsErr.available).toBe(50)
    })

    it('exports network errors', () => {
      expect(NetworkError).toBeDefined()
      expect(TimeoutError).toBeDefined()
      expect(ServiceUnavailableError).toBeDefined()

      const timeout = new TimeoutError('Timed out', 5000)
      expect(timeout.timeoutMs).toBe(5000)
    })

    it('exports SDK errors', () => {
      expect(NotInitializedError).toBeDefined()
      expect(NotSupportedError).toBeDefined()
      expect(ConfigurationError).toBeDefined()

      const notSupported = new NotSupportedError('authenticate', 'standalone')
      expect(notSupported.operation).toBe('authenticate')
      expect(notSupported.mode).toBe('standalone')
    })

    it('exports error aliases', () => {
      // AuthError is alias for AuthenticationError
      expect(AuthError).toBe(AuthenticationError)
      // PermissionError is alias for PermissionDeniedError
      expect(PermissionError).toBe(PermissionDeniedError)
    })
  })

  describe('Error type guards', () => {
    it('exports isProteusError', () => {
      expect(isProteusError).toBeDefined()
      expect(typeof isProteusError).toBe('function')

      const proteusErr = new ValidationError('test')
      const regularErr = new Error('test')

      expect(isProteusError(proteusErr)).toBe(true)
      expect(isProteusError(regularErr)).toBe(false)
    })

    it('exports isAuthError', () => {
      expect(isAuthError).toBeDefined()
      const authErr = new AuthenticationError()
      const validationErr = new ValidationError('test')

      expect(isAuthError(authErr)).toBe(true)
      expect(isAuthError(validationErr)).toBe(false)
    })

    it('exports isValidationError', () => {
      expect(isValidationError).toBeDefined()
      const validationErr = new ValidationError('test')
      const authErr = new AuthenticationError()

      expect(isValidationError(validationErr)).toBe(true)
      expect(isValidationError(authErr)).toBe(false)
    })

    it('exports isNetworkError', () => {
      expect(isNetworkError).toBeDefined()
      const networkErr = new NetworkError()
      const authErr = new AuthenticationError()

      expect(isNetworkError(networkErr)).toBe(true)
      expect(isNetworkError(authErr)).toBe(false)
    })

    it('exports isPermissionError', () => {
      expect(isPermissionError).toBeDefined()
      const permErr = new PermissionDeniedError()
      const authErr = new AuthenticationError()

      expect(isPermissionError(permErr)).toBe(true)
      expect(isPermissionError(authErr)).toBe(false)
    })

    it('exports isRateLimitError', () => {
      expect(isRateLimitError).toBeDefined()
      const rateErr = new RateLimitError()
      const authErr = new AuthenticationError()

      expect(isRateLimitError(rateErr)).toBe(true)
      expect(isRateLimitError(authErr)).toBe(false)
    })

    it('exports isRetryable', () => {
      expect(isRetryable).toBeDefined()
      const networkErr = new NetworkError()
      const authErr = new AuthenticationError()

      expect(isRetryable(networkErr)).toBe(true)
      expect(isRetryable(authErr)).toBe(false)
    })

    it('exports wrapError', () => {
      expect(wrapError).toBeDefined()
      const regularErr = new Error('test')
      const wrapped = wrapError(regularErr)

      expect(wrapped).toBeInstanceOf(ProteusError)
      expect(wrapped.message).toBe('test')
    })

    it('exports ErrorCode enum', () => {
      expect(ErrorCode).toBeDefined()
      expect(ErrorCode.AUTHENTICATION_REQUIRED).toBe('auth/required')
      expect(ErrorCode.NOT_FOUND).toBe('resource/not-found')
      expect(ErrorCode.NETWORK_ERROR).toBe('network/error')
    })
  })

  describe('Resource classes', () => {
    it('exports RecordsResource', () => {
      expect(RecordsResource).toBeDefined()
      expect(typeof RecordsResource).toBe('function')
    })

    it('exports RecordsQueryBuilder', () => {
      expect(RecordsQueryBuilder).toBeDefined()
      expect(typeof RecordsQueryBuilder).toBe('function')
    })

    it('exports ProteusRecordsResource', () => {
      expect(ProteusRecordsResource).toBeDefined()
      expect(typeof ProteusRecordsResource).toBe('function')
    })

    it('exports ProteusQueryBuilder', () => {
      expect(ProteusQueryBuilder).toBeDefined()
      expect(typeof ProteusQueryBuilder).toBe('function')
    })

    it('exports RelationshipsResource', () => {
      expect(RelationshipsResource).toBeDefined()
      expect(typeof RelationshipsResource).toBe('function')
    })

    it('exports AuthResource', () => {
      expect(AuthResource).toBeDefined()
      expect(typeof AuthResource).toBe('function')
    })

    it('exports CreditsResource', () => {
      expect(CreditsResource).toBeDefined()
      expect(typeof CreditsResource).toBe('function')
    })
  })

  describe('Adapter classes', () => {
    it('exports BaseStorageAdapter', () => {
      expect(BaseStorageAdapter).toBeDefined()
      expect(typeof BaseStorageAdapter).toBe('function')
    })

    it('exports DevAdapter', () => {
      expect(DevAdapter).toBeDefined()
      expect(typeof DevAdapter).toBe('function')
    })

    it('exports StandaloneAdapter', () => {
      expect(StandaloneAdapter).toBeDefined()
      expect(typeof StandaloneAdapter).toBe('function')
    })

    it('exports ProteusAdapter', () => {
      expect(ProteusAdapter).toBeDefined()
      expect(typeof ProteusAdapter).toBe('function')
    })

    it('exports ToolsOnlyAdapter', () => {
      expect(ToolsOnlyAdapter).toBeDefined()
      expect(typeof ToolsOnlyAdapter).toBe('function')
    })
  })

  describe('Type usability', () => {
    it('can use ProteusRecord type', () => {
      // Verify the type is usable (compile-time check)
      const mockRecord: ProteusRecord = {
        id: 'rec_123',
        organization_id: 'org_456',
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Test' },
        module_data: {},
        created_by_module: 'module:test',
        modified_by_module: null,
        external_refs: [],
        visibility: 'module_only',
        status: 'active',
        created_at: new Date(),
        modified_at: new Date(),
      }
      expect(mockRecord.id).toBe('rec_123')
    })

    it('can use RecordCreate type', () => {
      const createParams: RecordCreate = {
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane Doe' },
      }
      expect(createParams.primitive_type).toBe('entity:person')
    })

    it('can use RecordUpdate type', () => {
      const updateParams: RecordUpdate = {
        data: { name: 'Updated Name' },
      }
      expect(updateParams.data).toBeDefined()
    })

    it('can use Relationship type', () => {
      const rel: Relationship = {
        id: 'rel_123',
        source_record_id: 'rec_1',
        target_record_id: 'rec_2',
        relationship_type: 'works_at',
        data: {},
        created_by_module: 'module:test',
        created_at: new Date(),
      }
      expect(rel.relationship_type).toBe('works_at')
    })

    it('can use RelationshipCreate type', () => {
      const relCreate: RelationshipCreate = {
        source_record_id: 'rec_1',
        target_record_id: 'rec_2',
        relationship_type: 'knows',
      }
      expect(relCreate.relationship_type).toBe('knows')
    })

    it('can use ValidationIssue type', () => {
      const issues: ValidationIssue[] = [
        { field: 'name', message: 'Required' },
        { field: 'email', message: 'Invalid format', code: 'invalid_email' },
      ]
      expect(issues.length).toBe(2)
    })

    it('can use ExternalRef type', () => {
      const ref: ExternalRef = {
        platform: 'salesforce',
        external_id: 'abc123',
        url: 'https://salesforce.com/abc123',
        synced_at: new Date(),
      }
      expect(ref.platform).toBe('salesforce')
    })
  })
})
