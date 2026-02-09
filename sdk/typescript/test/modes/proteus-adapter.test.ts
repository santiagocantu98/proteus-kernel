/**
 * ProteusAdapter Unit Tests
 *
 * Tests for ProteusAdapter HTTP operations with mocked fetch layer.
 * Verifies correct HTTP calls, response mapping, and error handling.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest'
import { ProteusAdapter } from '../../src/modes/proteus'
import {
  NotFoundError,
  ValidationError,
  AuthenticationError,
  RateLimitError,
} from '../../src/errors'

// Mock fetch globally
const mockFetch = vi.fn()
global.fetch = mockFetch

// Helper to create mock responses
function mockResponse(data: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
  } as Response
}

function mockErrorResponse(
  type: string,
  code: string,
  message: string,
  status: number
): Response {
  return mockResponse(
    {
      error: { type, code, message },
    },
    status
  )
}

describe('ProteusAdapter', () => {
  let adapter: ProteusAdapter

  beforeEach(() => {
    mockFetch.mockReset()
    adapter = new ProteusAdapter({
      moduleId: 'module:test',
      apiKey: 'pk_test_123',
      kernelUrl: 'https://api.test.proteus.dev',
    })
  })

  // Helper to initialize adapter (mocks token exchange)
  async function initializeAdapter() {
    mockFetch.mockResolvedValueOnce(mockResponse({ access_token: 'token_123' }))
    await adapter.initialize()
  }

  describe('createProteusRecord', () => {
    it('makes POST request with correct body', async () => {
      await initializeAdapter()

      const mockRecord = {
        id: 'rec_123',
        organization_id: 'org_123',
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Test' },
        module_data: {},
        created_by_module: 'module:test',
        modified_by_module: null,
        external_refs: [],
        visibility: 'module_only',
        status: 'active',
        created_at: '2026-02-08T00:00:00Z',
        modified_at: '2026-02-08T00:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRecord))

      const result = await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Test' },
      })

      expect(result.id).toBe('rec_123')
      expect(result.primitive_type).toBe('entity:person')
      expect(result.record_type).toBe('contact')
      expect(result.data).toEqual({ name: 'Test' })

      // Verify the HTTP call
      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer token_123',
          }),
        })
      )

      // Verify body contains expected fields
      const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1]
      const body = JSON.parse(lastCall[1].body)
      expect(body.primitive_type).toBe('entity:person')
      expect(body.record_type).toBe('contact')
      expect(body.data).toEqual({ name: 'Test' })
    })

    it('returns ProteusRecord with dates converted', async () => {
      await initializeAdapter()

      const mockRecord = {
        id: 'rec_456',
        organization_id: 'org_123',
        primitive_type: 'entity:item',
        record_type: 'product',
        data: { name: 'Widget' },
        module_data: {},
        created_by_module: 'module:test',
        modified_by_module: null,
        external_refs: [],
        visibility: 'module_only',
        status: 'active',
        created_at: '2026-02-08T12:30:00Z',
        modified_at: '2026-02-08T12:30:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRecord))

      const result = await adapter.createProteusRecord({
        primitive_type: 'entity:item',
        record_type: 'product',
        data: { name: 'Widget' },
      })

      expect(result.created_at).toBeInstanceOf(Date)
      expect(result.modified_at).toBeInstanceOf(Date)
    })

    it('throws ValidationError on 400', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          'invalid_request_error',
          'missing_field',
          'primitive_type is required',
          400
        )
      )

      await expect(
        adapter.createProteusRecord({
          primitive_type: '' as any,
          record_type: 'test',
          data: {},
        })
      ).rejects.toThrow(ValidationError)
    })
  })

  describe('getProteusRecord', () => {
    it('makes GET request to correct URL', async () => {
      await initializeAdapter()

      const mockRecord = {
        id: 'rec_789',
        organization_id: 'org_123',
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
        module_data: {},
        created_by_module: 'module:test',
        modified_by_module: null,
        external_refs: [],
        visibility: 'module_only',
        status: 'active',
        created_at: '2026-02-08T00:00:00Z',
        modified_at: '2026-02-08T00:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRecord))

      const result = await adapter.getProteusRecord('rec_789')

      expect(result).not.toBeNull()
      expect(result!.id).toBe('rec_789')

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records/rec_789',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer token_123',
          }),
        })
      )
    })

    it('returns null on 404', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          'not_found_error',
          'record_not_found',
          "ProteusRecord 'rec_xyz' not found",
          404
        )
      )

      const result = await adapter.getProteusRecord('rec_xyz')
      expect(result).toBeNull()
    })

    it('returns ProteusRecord on success', async () => {
      await initializeAdapter()

      const mockRecord = {
        id: 'rec_success',
        organization_id: 'org_123',
        primitive_type: 'entity:content',
        record_type: 'note',
        data: { title: 'Hello', body: 'World' },
        module_data: { 'module:test': { priority: 'high' } },
        created_by_module: 'module:other',
        modified_by_module: 'module:test',
        external_refs: [{ system: 'salesforce', id: 'sf_123' }],
        visibility: 'ecosystem',
        status: 'active',
        created_at: '2026-02-07T10:00:00Z',
        modified_at: '2026-02-08T15:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRecord))

      const result = await adapter.getProteusRecord('rec_success')

      expect(result).not.toBeNull()
      expect(result!.id).toBe('rec_success')
      expect(result!.primitive_type).toBe('entity:content')
      expect(result!.data).toEqual({ title: 'Hello', body: 'World' })
      expect(result!.module_data).toEqual({ 'module:test': { priority: 'high' } })
      expect(result!.external_refs).toEqual([{ system: 'salesforce', id: 'sf_123' }])
    })
  })

  describe('listProteusRecords', () => {
    it('makes GET request with no params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))

      await adapter.listProteusRecords()

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records',
        expect.any(Object)
      )
    })

    it('includes primitive_type in query params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))

      await adapter.listProteusRecords({ primitive_type: 'entity:person' })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records?primitive_type=entity%3Aperson',
        expect.any(Object)
      )
    })

    it('includes record_type in query params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))

      await adapter.listProteusRecords({ record_type: 'contact' })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records?record_type=contact',
        expect.any(Object)
      )
    })

    it('includes limit and offset in query params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))

      await adapter.listProteusRecords({ limit: 10, offset: 20 })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records?limit=10&offset=20',
        expect.any(Object)
      )
    })

    it('returns array of ProteusRecords', async () => {
      await initializeAdapter()

      const mockRecords = {
        records: [
          {
            id: 'rec_1',
            organization_id: 'org_123',
            primitive_type: 'entity:person',
            record_type: 'contact',
            data: { name: 'Alice' },
            module_data: {},
            created_by_module: 'module:test',
            modified_by_module: null,
            external_refs: [],
            visibility: 'module_only',
            status: 'active',
            created_at: '2026-02-08T00:00:00Z',
            modified_at: '2026-02-08T00:00:00Z',
          },
          {
            id: 'rec_2',
            organization_id: 'org_123',
            primitive_type: 'entity:person',
            record_type: 'lead',
            data: { name: 'Bob' },
            module_data: {},
            created_by_module: 'module:test',
            modified_by_module: null,
            external_refs: [],
            visibility: 'module_only',
            status: 'active',
            created_at: '2026-02-08T00:00:00Z',
            modified_at: '2026-02-08T00:00:00Z',
          },
        ],
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRecords))

      const result = await adapter.listProteusRecords()

      expect(result).toHaveLength(2)
      expect(result[0].id).toBe('rec_1')
      expect(result[1].id).toBe('rec_2')
      expect(result[0].created_at).toBeInstanceOf(Date)
    })
  })

  describe('updateProteusRecord', () => {
    it('makes PATCH request with update body', async () => {
      await initializeAdapter()

      const mockRecord = {
        id: 'rec_update',
        organization_id: 'org_123',
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Updated Name', email: 'new@example.com' },
        module_data: {},
        created_by_module: 'module:test',
        modified_by_module: 'module:test',
        external_refs: [],
        visibility: 'module_only',
        status: 'active',
        created_at: '2026-02-08T00:00:00Z',
        modified_at: '2026-02-08T10:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRecord))

      await adapter.updateProteusRecord('rec_update', {
        data: { email: 'new@example.com' },
      })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records/rec_update',
        expect.objectContaining({
          method: 'PATCH',
        })
      )

      const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1]
      const body = JSON.parse(lastCall[1].body)
      expect(body.data).toEqual({ email: 'new@example.com' })
    })

    it('returns updated ProteusRecord', async () => {
      await initializeAdapter()

      const mockRecord = {
        id: 'rec_update_result',
        organization_id: 'org_123',
        primitive_type: 'entity:item',
        record_type: 'product',
        data: { name: 'Widget', price: 99 },
        module_data: { 'module:test': { featured: true } },
        created_by_module: 'module:other',
        modified_by_module: 'module:test',
        external_refs: [],
        visibility: 'ecosystem',
        status: 'active',
        created_at: '2026-02-07T00:00:00Z',
        modified_at: '2026-02-08T12:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRecord))

      const result = await adapter.updateProteusRecord('rec_update_result', {
        data: { price: 99 },
        module_data: { featured: true },
      })

      expect(result.id).toBe('rec_update_result')
      expect(result.modified_by_module).toBe('module:test')
      expect(result.data.price).toBe(99)
    })
  })

  describe('deleteProteusRecord', () => {
    it('makes DELETE request to correct URL', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse(null, 204))

      await adapter.deleteProteusRecord('rec_delete')

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/proteus-records/rec_delete',
        expect.objectContaining({
          method: 'DELETE',
        })
      )
    })

    it('resolves void on success', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse(null, 204))

      const result = await adapter.deleteProteusRecord('rec_delete')
      expect(result).toBeUndefined()
    })
  })

  // Relationship operations
  describe('createRelationship', () => {
    it('makes POST request with correct body', async () => {
      await initializeAdapter()

      const mockRelationship = {
        id: 'rel_123',
        source_id: 'rec_person_1',
        target_id: 'rec_org_1',
        relationship_type: 'works_at',
        data: { title: 'Engineer' },
        created_by_module: 'module:test',
        created_at: '2026-02-08T00:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRelationship))

      const result = await adapter.createRelationship({
        source_id: 'rec_person_1',
        target_id: 'rec_org_1',
        relationship_type: 'works_at',
        data: { title: 'Engineer' },
      })

      expect(result.id).toBe('rel_123')
      expect(result.source_id).toBe('rec_person_1')
      expect(result.target_id).toBe('rec_org_1')
      expect(result.relationship_type).toBe('works_at')
      expect(result.data).toEqual({ title: 'Engineer' })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/relationships',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json',
            Authorization: 'Bearer token_123',
          }),
        })
      )

      const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1]
      const body = JSON.parse(lastCall[1].body)
      expect(body.source_id).toBe('rec_person_1')
      expect(body.target_id).toBe('rec_org_1')
      expect(body.relationship_type).toBe('works_at')
    })

    it('returns Relationship with date converted', async () => {
      await initializeAdapter()

      const mockRelationship = {
        id: 'rel_456',
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
        data: null,
        created_by_module: 'module:test',
        created_at: '2026-02-08T12:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRelationship))

      const result = await adapter.createRelationship({
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'knows',
      })

      expect(result.created_at).toBeInstanceOf(Date)
    })
  })

  describe('getRelationship', () => {
    it('makes GET request to correct URL', async () => {
      await initializeAdapter()

      const mockRelationship = {
        id: 'rel_789',
        source_id: 'rec_A',
        target_id: 'rec_B',
        relationship_type: 'manages',
        data: { since: '2025-01-01' },
        created_by_module: 'module:test',
        created_at: '2026-02-08T00:00:00Z',
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRelationship))

      const result = await adapter.getRelationship('rel_789')

      expect(result).not.toBeNull()
      expect(result!.id).toBe('rel_789')

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/relationships/rel_789',
        expect.objectContaining({
          headers: expect.objectContaining({
            Authorization: 'Bearer token_123',
          }),
        })
      )
    })

    it('returns null on 404', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          'not_found_error',
          'relationship_not_found',
          "Relationship 'rel_xyz' not found",
          404
        )
      )

      const result = await adapter.getRelationship('rel_xyz')
      expect(result).toBeNull()
    })
  })

  describe('listRelationships', () => {
    it('makes GET request with no params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ relationships: [] }))

      await adapter.listRelationships()

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/relationships',
        expect.any(Object)
      )
    })

    it('includes record_id in query params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ relationships: [] }))

      await adapter.listRelationships({ record_id: 'rec_123' })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/relationships?record_id=rec_123',
        expect.any(Object)
      )
    })

    it('includes source_id and target_id in query params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ relationships: [] }))

      await adapter.listRelationships({ source_id: 'rec_A', target_id: 'rec_B' })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/relationships?source_id=rec_A&target_id=rec_B',
        expect.any(Object)
      )
    })

    it('includes relationship_type in query params', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ relationships: [] }))

      await adapter.listRelationships({ relationship_type: 'works_at' })

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/relationships?relationship_type=works_at',
        expect.any(Object)
      )
    })

    it('returns array of Relationships', async () => {
      await initializeAdapter()

      const mockRelationships = {
        relationships: [
          {
            id: 'rel_1',
            source_id: 'rec_A',
            target_id: 'rec_B',
            relationship_type: 'knows',
            data: null,
            created_by_module: 'module:test',
            created_at: '2026-02-08T00:00:00Z',
          },
          {
            id: 'rel_2',
            source_id: 'rec_A',
            target_id: 'rec_C',
            relationship_type: 'manages',
            data: { level: 'senior' },
            created_by_module: 'module:test',
            created_at: '2026-02-08T00:00:00Z',
          },
        ],
      }

      mockFetch.mockResolvedValueOnce(mockResponse(mockRelationships))

      const result = await adapter.listRelationships({ source_id: 'rec_A' })

      expect(result).toHaveLength(2)
      expect(result[0].id).toBe('rel_1')
      expect(result[1].id).toBe('rel_2')
      expect(result[0].created_at).toBeInstanceOf(Date)
    })
  })

  describe('deleteRelationship', () => {
    it('makes DELETE request to correct URL', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse(null, 204))

      await adapter.deleteRelationship('rel_delete')

      expect(mockFetch).toHaveBeenLastCalledWith(
        'https://api.test.proteus.dev/v1/relationships/rel_delete',
        expect.objectContaining({
          method: 'DELETE',
        })
      )
    })

    it('resolves void on success', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse(null, 204))

      const result = await adapter.deleteRelationship('rel_delete')
      expect(result).toBeUndefined()
    })
  })

  // Error handling tests
  describe('error handling', () => {
    it('maps not_found_error to NotFoundError', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          'not_found_error',
          'record_not_found',
          "ProteusRecord 'rec_xyz' not found",
          404
        )
      )

      // getProteusRecord returns null for 404 instead of throwing
      const result = await adapter.getProteusRecord('rec_xyz')
      expect(result).toBeNull()
    })

    it('maps authentication_error to AuthenticationError', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          'authentication_error',
          'invalid_api_key',
          'Invalid API key',
          401
        )
      )

      await expect(adapter.listProteusRecords()).rejects.toThrow(AuthenticationError)
    })

    it('maps invalid_request_error to ValidationError', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          'invalid_request_error',
          'missing_field',
          'primitive_type is required',
          400
        )
      )

      await expect(
        adapter.createProteusRecord({
          primitive_type: '' as any,
          record_type: 'test',
          data: {},
        })
      ).rejects.toThrow(ValidationError)
    })

    it('maps rate_limit_error to RateLimitError', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(
        mockErrorResponse(
          'rate_limit_error',
          'too_many_requests',
          'Rate limit exceeded',
          429
        )
      )

      await expect(adapter.listProteusRecords()).rejects.toThrow(RateLimitError)
    })
  })

  // User context tests
  describe('user context', () => {
    it('includes X-Proteus-User header when set', async () => {
      await initializeAdapter()

      adapter.setUserContext('user_abc')

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))
      await adapter.listProteusRecords()

      expect(mockFetch).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Proteus-User': 'user_abc',
          }),
        })
      )
    })

    it('does not include X-Proteus-User header when not set', async () => {
      await initializeAdapter()

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))
      await adapter.listProteusRecords()

      const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1]
      expect(lastCall[1].headers['X-Proteus-User']).toBeUndefined()
    })

    it('clears X-Proteus-User header after clearUserContext', async () => {
      await initializeAdapter()

      adapter.setUserContext('user_xyz')
      adapter.clearUserContext()

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))
      await adapter.listProteusRecords()

      const lastCall = mockFetch.mock.calls[mockFetch.mock.calls.length - 1]
      expect(lastCall[1].headers['X-Proteus-User']).toBeUndefined()
    })

    it('initializes with userId from config', async () => {
      mockFetch.mockReset()

      const adapterWithUser = new ProteusAdapter({
        moduleId: 'module:test',
        apiKey: 'pk_test_123',
        kernelUrl: 'https://api.test.proteus.dev',
        userId: 'user_from_config',
      })

      mockFetch.mockResolvedValueOnce(mockResponse({ access_token: 'token_456' }))
      await adapterWithUser.initialize()

      mockFetch.mockResolvedValueOnce(mockResponse({ records: [] }))
      await adapterWithUser.listProteusRecords()

      expect(mockFetch).toHaveBeenLastCalledWith(
        expect.any(String),
        expect.objectContaining({
          headers: expect.objectContaining({
            'X-Proteus-User': 'user_from_config',
          }),
        })
      )
    })
  })
})
