/**
 * StandaloneAdapter Tests
 *
 * These tests require a real Supabase instance with the Proteus schema.
 * Tests automatically skip if credentials are not available (CI environments).
 *
 * Required environment variables:
 * - SUPABASE_URL: Your Supabase project URL
 * - SUPABASE_KEY: Your Supabase anon/service key
 *
 * To run these tests:
 * 1. Set up a Supabase project with the Proteus schema
 * 2. Export SUPABASE_URL and SUPABASE_KEY
 * 3. Run: npm test -- standalone.test.ts
 *
 * Note: These are integration tests that will create/modify/delete data in your database.
 * Use a test database, not production.
 */

import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { StandaloneAdapter } from '../../src/modes/standalone'

// Skip tests if no Supabase credentials (CI environment)
const SUPABASE_URL = process.env.SUPABASE_URL
const SUPABASE_KEY = process.env.SUPABASE_KEY
const runTests = SUPABASE_URL && SUPABASE_KEY

describe.skipIf(!runTests)('StandaloneAdapter', () => {
  let adapter: StandaloneAdapter

  beforeAll(async () => {
    adapter = new StandaloneAdapter({
      supabaseUrl: SUPABASE_URL!,
      supabaseKey: SUPABASE_KEY!,
    })
    await adapter.initialize()
  })

  afterAll(async () => {
    await adapter.dispose()
  })

  // Clean up test data after each test to prevent pollution
  afterEach(async () => {
    // Hard delete all test records created during tests
    // Use raw Supabase client to bypass RLS
    const supabase = (adapter as any).supabase
    if (supabase) {
      // Delete relationships first (CASCADE would handle this, but explicit is safer)
      await supabase.from('relationships').delete().neq('id', 'impossible_value')
      // Delete all ProteusRecords
      await supabase.from('proteus_records').delete().neq('id', 'impossible_value')
    }
  })

  describe('ProteusRecord API', () => {
    it('should create a ProteusRecord with correct structure', async () => {
      const record = await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { first_name: 'John', last_name: 'Doe' },
        visibility: 'ecosystem',
      })

      expect(record.id).toMatch(/^rec_/)
      expect(record.organization_id).toBe('org_standalone')
      expect(record.primitive_type).toBe('entity:person')
      expect(record.record_type).toBe('contact')
      expect(record.data).toEqual({ first_name: 'John', last_name: 'Doe' })
      expect(record.module_data).toEqual({})
      expect(record.created_by_module).toBe('module:standalone')
      expect(record.modified_by_module).toBeNull()
      expect(record.external_refs).toEqual([])
      expect(record.visibility).toBe('ecosystem')
      expect(record.status).toBe('active')
      expect(record.created_at).toBeInstanceOf(Date)
      expect(record.modified_at).toBeInstanceOf(Date)
    })

    it('should get a ProteusRecord by id', async () => {
      const created = await adapter.createProteusRecord({
        primitive_type: 'entity:item',
        record_type: 'product',
        data: { name: 'Widget' },
      })

      const fetched = await adapter.getProteusRecord(created.id)

      expect(fetched).toEqual(created)
    })

    it('should return null for non-existent ProteusRecord', async () => {
      const result = await adapter.getProteusRecord('rec_nonexistent')
      expect(result).toBeNull()
    })

    it('should list ProteusRecords with filtering', async () => {
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: {},
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: {},
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'lead',
        data: {},
      })

      const all = await adapter.listProteusRecords()
      expect(all).toHaveLength(3)

      const people = await adapter.listProteusRecords({ primitive_type: 'entity:person' })
      expect(people).toHaveLength(2)

      const contacts = await adapter.listProteusRecords({ record_type: 'contact' })
      expect(contacts).toHaveLength(1)
    })

    it('should update with MERGE behavior for data field', async () => {
      const created = await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { first_name: 'John', age: 30 },
      })

      // Update with new field - should MERGE, not replace
      const updated = await adapter.updateProteusRecord(created.id, {
        data: { email: 'john@example.com' },
      })

      // Original fields preserved, new field added
      expect(updated.data).toEqual({
        first_name: 'John',
        age: 30,
        email: 'john@example.com',
      })
      expect(updated.modified_by_module).toBe('module:standalone')
      expect(updated.modified_at.getTime()).toBeGreaterThanOrEqual(created.modified_at.getTime())
    })

    it('should update with MERGE behavior for module_data', async () => {
      const created = await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      // First module_data update
      const updated1 = await adapter.updateProteusRecord(created.id, {
        module_data: { score: 85 },
      })

      expect(updated1.module_data).toEqual({
        'module:standalone': { score: 85 },
      })

      // Second update - should merge into existing module namespace
      const updated2 = await adapter.updateProteusRecord(created.id, {
        module_data: { priority: 'high' },
      })

      expect(updated2.module_data).toEqual({
        'module:standalone': { score: 85, priority: 'high' },
      })
    })

    it('should soft delete ProteusRecord (set status to deleted)', async () => {
      const created = await adapter.createProteusRecord({
        primitive_type: 'entity:item',
        record_type: 'document',
        data: { title: 'Important Doc' },
      })

      await adapter.deleteProteusRecord(created.id)

      const deleted = await adapter.getProteusRecord(created.id)
      expect(deleted).not.toBeNull()
      expect(deleted?.status).toBe('deleted')
    })

    it('should throw when updating non-existent ProteusRecord', async () => {
      await expect(
        adapter.updateProteusRecord('rec_nonexistent', { data: {} })
      ).rejects.toThrow()
    })
  })
})
