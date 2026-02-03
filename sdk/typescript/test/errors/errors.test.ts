import { describe, it, expect } from 'vitest'
import {
  ProteusError,
  NotFoundError,
  AuthenticationError,
  ValidationError,
  RateLimitError,
  InsufficientCreditsError,
  NetworkError,
  NotSupportedError,
  TimeoutError,
  ServiceUnavailableError,
  ConfigurationError,
  ErrorCode,
  isProteusError,
  isRetryable,
  wrapError,
} from '../../src/errors'

describe('Error Hierarchy', () => {
  describe('ProteusError', () => {
    it('should have correct properties', () => {
      const error = new ProteusError('Test error', ErrorCode.UNKNOWN, 500)

      expect(error.message).toBe('Test error')
      expect(error.code).toBe('unknown')
      expect(error.statusCode).toBe(500)
      expect(error.timestamp).toBeInstanceOf(Date)
    })

    it('should be instanceof Error', () => {
      const error = new ProteusError('Test')
      expect(error).toBeInstanceOf(Error)
      expect(error).toBeInstanceOf(ProteusError)
    })

    it('should serialize to JSON', () => {
      const error = new ProteusError('Test', ErrorCode.NOT_FOUND, 404)
      const json = error.toJSON()

      expect(json.message).toBe('Test')
      expect(json.code).toBe('resource/not-found')
      expect(json.statusCode).toBe(404)
    })

    it('should include context', () => {
      const error = new ProteusError('Test', ErrorCode.UNKNOWN, 500, { extra: 'data' })
      expect(error.context).toEqual({ extra: 'data' })
    })
  })

  describe('NotFoundError', () => {
    it('should have 404 status code', () => {
      const error = new NotFoundError('Not found')
      expect(error.statusCode).toBe(404)
      expect(error.code).toBe('resource/not-found')
    })

    it('should create from static methods', () => {
      const recordError = NotFoundError.forRecord('abc123')
      expect(recordError.message).toBe('Record not found: abc123')
      expect(recordError.resourceId).toBe('abc123')
      expect(recordError.resourceType).toBe('record')
    })

    it('should create for user', () => {
      const userError = NotFoundError.forUser('user123')
      expect(userError.message).toBe('User not found: user123')
      expect(userError.resourceType).toBe('user')
    })
  })

  describe('AuthenticationError', () => {
    it('should have 401 status code', () => {
      const error = new AuthenticationError()
      expect(error.statusCode).toBe(401)
      expect(error.message).toBe('Authentication required')
    })
  })

  describe('ValidationError', () => {
    it('should include validation issues', () => {
      const error = ValidationError.fromIssues([
        { field: 'email', message: 'Invalid email format' },
        { field: 'name', message: 'Required' },
      ])

      expect(error.errors).toHaveLength(2)
      expect(error.message).toContain('email')
      expect(error.statusCode).toBe(400)
    })

    it('should work with empty issues', () => {
      const error = new ValidationError('Validation failed')
      expect(error.errors).toEqual([])
    })
  })

  describe('RateLimitError', () => {
    it('should include retry after', () => {
      const error = new RateLimitError('Too many requests', 60)
      expect(error.retryAfter).toBe(60)
      expect(error.statusCode).toBe(429)
    })

    it('should work without retry after', () => {
      const error = new RateLimitError()
      expect(error.retryAfter).toBeUndefined()
    })
  })

  describe('InsufficientCreditsError', () => {
    it('should include required and available', () => {
      const error = new InsufficientCreditsError(100, 50)
      expect(error.required).toBe(100)
      expect(error.available).toBe(50)
      expect(error.statusCode).toBe(402)
      expect(error.message).toContain('100')
      expect(error.message).toContain('50')
    })
  })

  describe('NotSupportedError', () => {
    it('should include operation and mode', () => {
      const error = new NotSupportedError('createRecord', 'tools_only')
      expect(error.operation).toBe('createRecord')
      expect(error.mode).toBe('tools_only')
      expect(error.statusCode).toBe(501)
    })
  })

  describe('NetworkError', () => {
    it('should wrap original error', () => {
      const original = new Error('Connection failed')
      const error = NetworkError.fromFetch(original)
      expect(error.originalError).toBe(original)
      expect(error.message).toContain('Connection failed')
    })
  })

  describe('TimeoutError', () => {
    it('should include timeout duration', () => {
      const error = new TimeoutError('Request timed out', 5000)
      expect(error.timeoutMs).toBe(5000)
      expect(error.statusCode).toBe(504)
    })
  })

  describe('ServiceUnavailableError', () => {
    it('should have 503 status', () => {
      const error = new ServiceUnavailableError()
      expect(error.statusCode).toBe(503)
    })
  })

  describe('ConfigurationError', () => {
    it('should create from missing field', () => {
      const error = ConfigurationError.missingField('apiKey')
      expect(error.message).toContain('apiKey')
      expect(error.context?.field).toBe('apiKey')
    })
  })

  describe('isRetryable', () => {
    it('should return true for network errors', () => {
      expect(isRetryable(new NetworkError())).toBe(true)
      expect(isRetryable(new RateLimitError())).toBe(true)
      expect(isRetryable(new TimeoutError())).toBe(true)
      expect(isRetryable(new ServiceUnavailableError())).toBe(true)
    })

    it('should return false for client errors', () => {
      expect(isRetryable(new NotFoundError())).toBe(false)
      expect(isRetryable(new AuthenticationError())).toBe(false)
      expect(isRetryable(new ValidationError())).toBe(false)
    })

    it('should return false for non-Proteus errors', () => {
      expect(isRetryable(new Error('generic'))).toBe(false)
    })
  })

  describe('isProteusError', () => {
    it('should identify Proteus errors', () => {
      expect(isProteusError(new NotFoundError())).toBe(true)
      expect(isProteusError(new AuthenticationError())).toBe(true)
      expect(isProteusError(new ProteusError('test'))).toBe(true)
    })

    it('should reject non-Proteus values', () => {
      expect(isProteusError(new Error('generic'))).toBe(false)
      expect(isProteusError('string')).toBe(false)
      expect(isProteusError(null)).toBe(false)
      expect(isProteusError(undefined)).toBe(false)
      expect(isProteusError({})).toBe(false)
    })
  })

  describe('wrapError', () => {
    it('should pass through Proteus errors', () => {
      const original = new NotFoundError('test')
      const wrapped = wrapError(original)
      expect(wrapped).toBe(original)
    })

    it('should wrap generic errors', () => {
      const original = new Error('generic error')
      const wrapped = wrapError(original)
      expect(wrapped).toBeInstanceOf(ProteusError)
      expect(wrapped.message).toBe('generic error')
    })

    it('should wrap strings', () => {
      const wrapped = wrapError('string error')
      expect(wrapped).toBeInstanceOf(ProteusError)
      expect(wrapped.message).toBe('string error')
    })

    it('should wrap numbers', () => {
      const wrapped = wrapError(42)
      expect(wrapped).toBeInstanceOf(ProteusError)
      expect(wrapped.message).toBe('42')
    })
  })
})
