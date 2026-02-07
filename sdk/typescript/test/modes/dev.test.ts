import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { DevAdapter } from '../../src/modes/dev'
import { ProteusAdapter } from '../../src/modes/proteus'
import { ToolsOnlyAdapter } from '../../src/modes/tools-only'
import { ValidationError } from '../../src/errors'

describe('DevAdapter', () => {
  let adapter: DevAdapter

  beforeEach(async () => {
    adapter = new DevAdapter()
    await adapter.initialize()
  })

  afterEach(async () => {
    await adapter.dispose()
  })

  describe('records', () => {
    it('should create a record', async () => {
      const record = await adapter.createRecord({
        type: 'test_type',
        data: { foo: 'bar' },
      })

      expect(record.id).toBeDefined()
      expect(record.type).toBe('test_type')
      expect(record.data).toEqual({ foo: 'bar' })
      expect(record.visibility).toBe('module_only')
      expect(record.createdAt).toBeInstanceOf(Date)
    })

    it('should get a record by id', async () => {
      const created = await adapter.createRecord({
        type: 'test_type',
        data: { foo: 'bar' },
      })

      const fetched = await adapter.getRecord(created.id)

      expect(fetched).toEqual(created)
    })

    it('should return null for non-existent record', async () => {
      const result = await adapter.getRecord('non-existent-id')
      expect(result).toBeNull()
    })

    it('should list records', async () => {
      await adapter.createRecord({ type: 'type_a', data: {} })
      await adapter.createRecord({ type: 'type_b', data: {} })
      await adapter.createRecord({ type: 'type_a', data: {} })

      const all = await adapter.listRecords()
      expect(all).toHaveLength(3)

      const typeA = await adapter.listRecords({ type: 'type_a' })
      expect(typeA).toHaveLength(2)
    })

    it('should update a record', async () => {
      const created = await adapter.createRecord({
        type: 'test_type',
        data: { foo: 'bar' },
      })

      const updated = await adapter.updateRecord(created.id, { foo: 'baz', extra: 'field' })

      expect(updated.data).toEqual({ foo: 'baz', extra: 'field' })
      expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(created.updatedAt.getTime())
    })

    it('should throw when updating non-existent record', async () => {
      await expect(adapter.updateRecord('non-existent', {})).rejects.toThrow()
    })

    it('should delete a record', async () => {
      const created = await adapter.createRecord({
        type: 'test_type',
        data: {},
      })

      await adapter.deleteRecord(created.id)

      const result = await adapter.getRecord(created.id)
      expect(result).toBeNull()
    })

    it('should throw when deleting non-existent record', async () => {
      await expect(adapter.deleteRecord('non-existent')).rejects.toThrow()
    })

    it('should respect limit and offset', async () => {
      for (let i = 0; i < 10; i++) {
        await adapter.createRecord({ type: 'test', data: { index: i } })
      }

      const page1 = await adapter.listRecords({ limit: 3, offset: 0 })
      expect(page1).toHaveLength(3)

      const page2 = await adapter.listRecords({ limit: 3, offset: 3 })
      expect(page2).toHaveLength(3)
    })
  })

  describe('auth', () => {
    it('should auto-create mock user', async () => {
      const user = await adapter.getUser()

      expect(user).not.toBeNull()
      expect(user?.email).toBe('dev@localhost')
      expect(user?.displayName).toBe('Developer')
    })

    it('should return session for mock user', async () => {
      await adapter.getUser() // Create mock user
      const session = await adapter.getSession()

      expect(session).not.toBeNull()
      expect(session?.accessToken).toBeDefined()
      expect(session?.expiresAt.getTime()).toBeGreaterThan(Date.now())
    })

    it('should sign out and clear user', async () => {
      await adapter.getUser()
      await adapter.signOut()

      // Session should be null after signout
      const session = await adapter.getSession()
      expect(session).toBeNull()
    })
  })

  describe('credits', () => {
    it('should return mock credits balance', async () => {
      const balance = await adapter.getBalance()
      expect(balance).toBe(1000) // Default dev credits
    })

    it('should return mock transactions', async () => {
      const transactions = await adapter.getTransactions()
      expect(transactions).toHaveLength(1)
      expect(transactions[0].type).toBe('credit')
    })
  })

  describe('lifecycle', () => {
    it('should initialize only once', async () => {
      const newAdapter = new DevAdapter()
      await newAdapter.initialize()
      await newAdapter.initialize() // Should not throw
      await newAdapter.dispose()
    })

    it('should dispose and clear data', async () => {
      await adapter.createRecord({ type: 'test', data: {} })
      await adapter.dispose()

      // Re-initialize
      await adapter.initialize()
      const records = await adapter.listRecords()
      expect(records).toHaveLength(0)
    })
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
      expect(record.organization_id).toBe('org_dev')
      expect(record.primitive_type).toBe('entity:person')
      expect(record.record_type).toBe('contact')
      expect(record.data).toEqual({ first_name: 'John', last_name: 'Doe' })
      expect(record.module_data).toEqual({})
      expect(record.created_by_module).toBe('module:dev')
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
      expect(updated.modified_by_module).toBe('module:dev')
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
        'module:dev': { score: 85 },
      })

      // Second update - should merge into existing module namespace
      const updated2 = await adapter.updateProteusRecord(created.id, {
        module_data: { priority: 'high' },
      })

      expect(updated2.module_data).toEqual({
        'module:dev': { score: 85, priority: 'high' },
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

    it('should hard delete ProteusRecord (permanent removal)', async () => {
      const created = await adapter.createProteusRecord({
        primitive_type: 'entity:content',
        record_type: 'note',
        data: { text: 'Temporary note' },
      })

      await adapter.hardDeleteProteusRecord(created.id)

      const result = await adapter.getProteusRecord(created.id)
      expect(result).toBeNull()
    })

    it('should throw when updating non-existent ProteusRecord', async () => {
      await expect(
        adapter.updateProteusRecord('rec_nonexistent', { data: {} })
      ).rejects.toThrow()
    })

    it('should throw when deleting non-existent ProteusRecord', async () => {
      await expect(
        adapter.deleteProteusRecord('rec_nonexistent')
      ).rejects.toThrow()
    })
  })
})

describe('Module ID Validation', () => {
  describe('ProteusAdapter', () => {
    it('should throw ValidationError for invalid module ID format', () => {
      // Missing 'module:' prefix
      expect(() => {
        new ProteusAdapter({
          moduleId: 'crm',
          apiKey: 'pk_test',
        })
      }).toThrow(ValidationError)

      // Uppercase not allowed
      expect(() => {
        new ProteusAdapter({
          moduleId: 'MODULE:CRM',
          apiKey: 'pk_test',
        })
      }).toThrow(ValidationError)

      // Hyphens not allowed
      expect(() => {
        new ProteusAdapter({
          moduleId: 'module:my-app',
          apiKey: 'pk_test',
        })
      }).toThrow(ValidationError)
    })

    it('should accept valid module ID format', () => {
      // Valid format - should not throw
      expect(() => {
        new ProteusAdapter({
          moduleId: 'module:crm',
          apiKey: 'pk_test',
        })
      }).not.toThrow()

      expect(() => {
        new ProteusAdapter({
          moduleId: 'module:google_calendar',
          apiKey: 'pk_test',
        })
      }).not.toThrow()

      expect(() => {
        new ProteusAdapter({
          moduleId: 'module:email_tracker_v2',
          apiKey: 'pk_test',
        })
      }).not.toThrow()
    })
  })

  describe('ToolsOnlyAdapter', () => {
    it('should throw ValidationError for invalid module ID format', () => {
      expect(() => {
        new ToolsOnlyAdapter({
          moduleId: 'external-crm',
          apiKey: 'pk_test',
          toolsManifest: {},
        })
      }).toThrow(ValidationError)
    })

    it('should accept valid module ID format', () => {
      expect(() => {
        new ToolsOnlyAdapter({
          moduleId: 'module:external_crm',
          apiKey: 'pk_test',
          toolsManifest: {},
        })
      }).not.toThrow()
    })
  })
})
