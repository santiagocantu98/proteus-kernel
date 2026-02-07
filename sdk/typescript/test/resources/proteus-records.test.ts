import { describe, it, expect, beforeEach } from 'vitest'
import { DevAdapter } from '../../src/modes/dev'
import { ProteusRecordsResource } from '../../src/resources/proteus-records'
import { NotFoundError } from '../../src/errors'
import type { ProteusRecord } from '../../src/types/record'

describe('ProteusRecordsResource', () => {
  let adapter: DevAdapter
  let records: ProteusRecordsResource

  beforeEach(async () => {
    adapter = new DevAdapter()
    await adapter.initialize()
    records = new ProteusRecordsResource(adapter)
  })

  describe('create()', () => {
    it('sets primitive_type and record_type from params', async () => {
      const record = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      expect(record.primitive_type).toBe('entity:person')
      expect(record.record_type).toBe('contact')
      expect(record.data).toEqual({ name: 'Jane' })
    })

    it('auto-sets created_by_module from adapter moduleId', async () => {
      const record = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      // DevAdapter uses 'module:dev' as default moduleId
      expect(record.created_by_module).toBe('module:dev')
    })

    it('auto-sets created_at and modified_at timestamps', async () => {
      const before = new Date()
      const record = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })
      const after = new Date()

      expect(record.created_at).toBeInstanceOf(Date)
      expect(record.modified_at).toBeInstanceOf(Date)
      expect(record.created_at.getTime()).toBeGreaterThanOrEqual(before.getTime())
      expect(record.created_at.getTime()).toBeLessThanOrEqual(after.getTime())
      expect(record.modified_at.getTime()).toBeGreaterThanOrEqual(before.getTime())
      expect(record.modified_at.getTime()).toBeLessThanOrEqual(after.getTime())
    })
  })

  describe('get()', () => {
    it('returns record by ID', async () => {
      const created = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const retrieved = await records.get(created.id)

      expect(retrieved).not.toBeNull()
      expect(retrieved!.id).toBe(created.id)
      expect(retrieved!.data).toEqual({ name: 'Jane' })
    })

    it('returns null for non-existent ID', async () => {
      const result = await records.get('non_existent_id')

      expect(result).toBeNull()
    })
  })

  describe('getOrThrow()', () => {
    it('returns record by ID when exists', async () => {
      const created = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const retrieved = await records.getOrThrow(created.id)

      expect(retrieved.id).toBe(created.id)
      expect(retrieved.data).toEqual({ name: 'Jane' })
    })

    it('throws NotFoundError for non-existent ID', async () => {
      await expect(records.getOrThrow('non_existent_id')).rejects.toThrow(NotFoundError)
      await expect(records.getOrThrow('non_existent_id')).rejects.toMatchObject({
        resourceType: 'record',
        resourceId: 'non_existent_id',
      })
    })
  })

  describe('update()', () => {
    it('merges data with MERGE behavior', async () => {
      const created = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane', age: 30 },
      })

      const updated = await records.update(created.id, {
        data: { email: 'jane@example.com' },
      })

      // MERGE behavior: new field added, existing fields preserved
      expect(updated.data).toEqual({
        name: 'Jane',
        age: 30,
        email: 'jane@example.com',
      })
    })

    it('sets modified_by_module and modified_at', async () => {
      const created = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      // Wait a bit to ensure modified_at is different
      await new Promise(resolve => setTimeout(resolve, 10))

      const beforeUpdate = new Date()
      const updated = await records.update(created.id, {
        data: { email: 'jane@example.com' },
      })

      expect(updated.modified_by_module).toBe('module:dev')
      expect(updated.modified_at.getTime()).toBeGreaterThanOrEqual(beforeUpdate.getTime())
    })

    it('throws NotFoundError for non-existent ID', async () => {
      await expect(
        records.update('non_existent_id', { data: { foo: 'bar' } })
      ).rejects.toThrow()
    })
  })

  describe('delete()', () => {
    it('soft-deletes by setting status to deleted', async () => {
      const created = await records.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      expect(created.status).toBe('active')

      await records.delete(created.id)

      // Record should still exist but with deleted status
      const retrieved = await records.get(created.id)
      expect(retrieved).not.toBeNull()
      expect(retrieved!.status).toBe('deleted')
    })

    it('throws NotFoundError for non-existent ID', async () => {
      await expect(records.delete('non_existent_id')).rejects.toThrow()
    })
  })
})
