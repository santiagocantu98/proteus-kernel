import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { DevAdapter } from '../../src/modes/dev'
import { ProteusRecordsResource } from '../../src/resources/proteus-records'
import type { ProteusRecord } from '../../src/types/record'

describe('ProteusRecordsResource query operations', () => {
  let adapter: DevAdapter
  let resource: ProteusRecordsResource

  beforeEach(async () => {
    adapter = new DevAdapter()
    await adapter.initialize()
    resource = new ProteusRecordsResource(adapter)
  })

  afterEach(async () => {
    await adapter.dispose()
  })

  describe('list() basic operations', () => {
    it('returns all records when no filters', async () => {
      // Setup: Create 3 records
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Alice' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Bob' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme' },
      })

      // Execute
      const records = await adapter.listProteusRecords()

      // Verify
      expect(records).toHaveLength(3)
    })

    it('filters by primitive_type', async () => {
      // Setup: Create 2 entity:person, 1 entity:organization
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Alice' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Bob' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme' },
      })

      // Execute
      const records = await adapter.listProteusRecords({
        primitive_type: 'entity:person',
      })

      // Verify
      expect(records).toHaveLength(2)
      expect(records.every((r) => r.primitive_type === 'entity:person')).toBe(true)
    })

    it('filters by record_type', async () => {
      // Setup: Create 2 'contact', 1 'company'
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Alice' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Bob' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme' },
      })

      // Execute
      const records = await adapter.listProteusRecords({
        record_type: 'contact',
      })

      // Verify
      expect(records).toHaveLength(2)
      expect(records.every((r) => r.record_type === 'contact')).toBe(true)
    })

    it('filters by data field (exact match)', async () => {
      // Setup: Create records with data.status = 'active', 'inactive', 'active'
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Alice', status: 'active' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Bob', status: 'inactive' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Charlie', status: 'active' },
      })

      // Execute
      const records = await adapter.listProteusRecords({
        where: { 'data.status': 'active' },
      })

      // Verify
      expect(records).toHaveLength(2)
    })
  })

  describe('list() pagination', () => {
    beforeEach(async () => {
      // Create 10 records
      for (let i = 0; i < 10; i++) {
        await adapter.createProteusRecord({
          primitive_type: 'entity:person',
          record_type: 'contact',
          data: { name: `Person ${i}`, index: i },
        })
      }
    })

    it('paginates with limit', async () => {
      const records = await adapter.listProteusRecords({ limit: 5 })
      expect(records).toHaveLength(5)
    })

    it('paginates with offset', async () => {
      // Get records with orderBy to ensure consistent ordering
      const allRecords = await adapter.listProteusRecords({
        orderBy: 'data.index',
        order: 'asc',
      })
      const paginatedRecords = await adapter.listProteusRecords({
        limit: 5,
        offset: 3,
        orderBy: 'data.index',
        order: 'asc',
      })

      // Records 4-8 (0-indexed: 3-7)
      expect(paginatedRecords).toHaveLength(5)
      expect((paginatedRecords[0].data as { index: number }).index).toBe(3)
      expect((paginatedRecords[4].data as { index: number }).index).toBe(7)
    })
  })

  describe('list() sorting', () => {
    it('sorts by field ascending', async () => {
      // Setup: Create records with data.name = 'Charlie', 'Alice', 'Bob'
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Charlie' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Alice' },
      })
      await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Bob' },
      })

      // Execute
      const records = await adapter.listProteusRecords({
        orderBy: 'data.name',
        order: 'asc',
      })

      // Verify: ['Alice', 'Bob', 'Charlie'] order
      expect((records[0].data as { name: string }).name).toBe('Alice')
      expect((records[1].data as { name: string }).name).toBe('Bob')
      expect((records[2].data as { name: string }).name).toBe('Charlie')
    })

    it('sorts by field descending', async () => {
      // Setup: Create records with sequential timestamps
      const record1 = await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'First' },
      })
      // Small delay to ensure different timestamps
      await new Promise((resolve) => setTimeout(resolve, 10))
      const record2 = await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Second' },
      })
      await new Promise((resolve) => setTimeout(resolve, 10))
      const record3 = await adapter.createProteusRecord({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Third' },
      })

      // Execute
      const records = await adapter.listProteusRecords({
        orderBy: 'created_at',
        order: 'desc',
      })

      // Verify: Most recent first
      expect(records[0].id).toBe(record3.id)
      expect(records[1].id).toBe(record2.id)
      expect(records[2].id).toBe(record1.id)
    })
  })

  describe('list() combined operations', () => {
    it('combines filter + pagination + sort', async () => {
      // Setup: 20 entity:person records with various names
      const names = [
        'Alice',
        'Bob',
        'Charlie',
        'David',
        'Eve',
        'Frank',
        'Grace',
        'Henry',
        'Ivy',
        'Jack',
        'Kate',
        'Liam',
        'Mia',
        'Noah',
        'Olivia',
        'Peter',
        'Quinn',
        'Rose',
        'Sam',
        'Tina',
      ]
      for (const name of names) {
        await adapter.createProteusRecord({
          primitive_type: 'entity:person',
          record_type: 'contact',
          data: { name },
        })
      }
      // Add some non-person records
      await adapter.createProteusRecord({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme' },
      })

      // Execute: Get records 6-10 of sorted entity:person records
      const records = await adapter.listProteusRecords({
        primitive_type: 'entity:person',
        limit: 5,
        offset: 5,
        orderBy: 'data.name',
        order: 'asc',
      })

      // Verify: Should be names starting at index 5 (Frank, Grace, Henry, Ivy, Jack)
      expect(records).toHaveLength(5)
      const sortedNames = names.sort()
      expect((records[0].data as { name: string }).name).toBe(sortedNames[5])
      expect((records[4].data as { name: string }).name).toBe(sortedNames[9])
    })
  })

  describe('query() builder pattern', () => {
    beforeEach(async () => {
      // Create test data
      for (let i = 0; i < 15; i++) {
        await adapter.createProteusRecord({
          primitive_type: 'entity:person',
          record_type: 'contact',
          data: { name: `Person ${i}`, index: i },
        })
      }
      for (let i = 0; i < 5; i++) {
        await adapter.createProteusRecord({
          primitive_type: 'entity:organization',
          record_type: 'company',
          data: { name: `Company ${i}` },
        })
      }
    })

    it('query() builder works with primitiveType filter', async () => {
      // This test uses the ProteusRecordsResource.query() builder
      // For now, we're testing the adapter directly with equivalent params
      const records = await adapter.listProteusRecords({
        primitive_type: 'entity:person',
        limit: 10,
      })

      expect(records).toHaveLength(10)
      expect(records.every((r) => r.primitive_type === 'entity:person')).toBe(true)
    })

    it('query() builder works with combined filters', async () => {
      const records = await adapter.listProteusRecords({
        primitive_type: 'entity:person',
        record_type: 'contact',
        limit: 5,
        offset: 2,
        orderBy: 'data.index',
        order: 'asc',
      })

      expect(records).toHaveLength(5)
      expect((records[0].data as { index: number }).index).toBe(2)
    })
  })

  describe('ProteusRecordsResource.list()', () => {
    beforeEach(async () => {
      // Create test data using resource
      for (let i = 0; i < 10; i++) {
        await resource.create({
          primitive_type: 'entity:person',
          record_type: 'contact',
          data: { name: `Person ${i}`, index: i, status: i < 5 ? 'active' : 'inactive' },
        })
      }
    })

    it('list() returns all records', async () => {
      const records = await resource.list()
      expect(records).toHaveLength(10)
    })

    it('list() filters by primitive_type', async () => {
      const records = await resource.list({ primitive_type: 'entity:person' })
      expect(records).toHaveLength(10)
      expect(records.every((r) => r.primitive_type === 'entity:person')).toBe(true)
    })

    it('list() filters with where clause', async () => {
      const records = await resource.list({ where: { 'data.status': 'active' } })
      expect(records).toHaveLength(5)
    })

    it('list() paginates and sorts', async () => {
      const records = await resource.list({
        limit: 3,
        offset: 2,
        orderBy: 'data.index',
        order: 'asc',
      })
      expect(records).toHaveLength(3)
      expect((records[0].data as { index: number }).index).toBe(2)
      expect((records[2].data as { index: number }).index).toBe(4)
    })
  })

  describe('ProteusQueryBuilder', () => {
    beforeEach(async () => {
      // Create test data using resource
      for (let i = 0; i < 10; i++) {
        await resource.create({
          primitive_type: 'entity:person',
          record_type: 'contact',
          data: { name: `Person ${i}`, index: i, status: i < 5 ? 'active' : 'inactive' },
        })
      }
      for (let i = 0; i < 3; i++) {
        await resource.create({
          primitive_type: 'entity:organization',
          record_type: 'company',
          data: { name: `Company ${i}` },
        })
      }
    })

    it('query().execute() returns records', async () => {
      const records = await resource.query().execute()
      expect(records).toHaveLength(13)
    })

    it('query().primitiveType() filters', async () => {
      const records = await resource.query().primitiveType('entity:person').execute()
      expect(records).toHaveLength(10)
      expect(records.every((r) => r.primitive_type === 'entity:person')).toBe(true)
    })

    it('query().recordType() filters', async () => {
      const records = await resource.query().recordType('company').execute()
      expect(records).toHaveLength(3)
      expect(records.every((r) => r.record_type === 'company')).toBe(true)
    })

    it('query().where() filters by data field', async () => {
      const records = await resource.query().where('data.status', 'active').execute()
      expect(records).toHaveLength(5)
    })

    it('query().limit().offset() paginates', async () => {
      const records = await resource
        .query()
        .primitiveType('entity:person')
        .orderBy('data.index', 'asc')
        .limit(3)
        .offset(2)
        .execute()
      expect(records).toHaveLength(3)
      expect((records[0].data as { index: number }).index).toBe(2)
    })

    it('query().orderBy() sorts ascending', async () => {
      const records = await resource
        .query()
        .primitiveType('entity:person')
        .orderBy('data.index', 'asc')
        .limit(3)
        .execute()
      expect((records[0].data as { index: number }).index).toBe(0)
      expect((records[2].data as { index: number }).index).toBe(2)
    })

    it('query().orderBy() sorts descending', async () => {
      const records = await resource
        .query()
        .primitiveType('entity:person')
        .orderBy('data.index', 'desc')
        .limit(3)
        .execute()
      expect((records[0].data as { index: number }).index).toBe(9)
      expect((records[2].data as { index: number }).index).toBe(7)
    })

    it('query().first() returns first matching record', async () => {
      const record = await resource
        .query()
        .primitiveType('entity:person')
        .orderBy('data.index', 'asc')
        .first()
      expect(record).not.toBeNull()
      expect((record!.data as { index: number }).index).toBe(0)
    })

    it('query().first() returns null when no matches', async () => {
      const record = await resource.query().primitiveType('entity:event').first()
      expect(record).toBeNull()
    })

    it('query().count() returns count of matching records', async () => {
      const count = await resource.query().primitiveType('entity:person').count()
      expect(count).toBe(10)
    })

    it('query() chains multiple filters', async () => {
      const records = await resource
        .query()
        .primitiveType('entity:person')
        .recordType('contact')
        .where('data.status', 'active')
        .orderBy('data.index', 'desc')
        .limit(2)
        .execute()
      expect(records).toHaveLength(2)
      expect(records.every((r) => r.primitive_type === 'entity:person')).toBe(true)
      expect(records.every((r) => (r.data as { status: string }).status === 'active')).toBe(true)
      // Highest index active records are 4, 3
      expect((records[0].data as { index: number }).index).toBe(4)
      expect((records[1].data as { index: number }).index).toBe(3)
    })
  })
})
