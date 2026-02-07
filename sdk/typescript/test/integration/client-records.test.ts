import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { Proteus, createProteus } from '../../src'

describe('Proteus Client - Core Data Operations', () => {
  let proteus: Proteus

  beforeEach(async () => {
    proteus = createProteus({ mode: 'dev' })
    await proteus.initialize()
  })

  afterEach(async () => {
    await proteus.dispose()
  })

  describe('Records CRUD', () => {
    it('creates and retrieves a record', async () => {
      const created = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane Doe', email: 'jane@example.com' },
      })

      expect(created.id).toMatch(/^rec_/)
      expect(created.primitive_type).toBe('entity:person')
      expect(created.record_type).toBe('contact')
      expect(created.data.name).toBe('Jane Doe')
      expect(created.created_by_module).toBe('module:dev')

      const retrieved = await proteus.proteusRecords.get(created.id)
      expect(retrieved).toEqual(created)
    })

    it('updates with MERGE behavior', async () => {
      const created = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane', age: 30 },
      })

      const updated = await proteus.proteusRecords.update(created.id, {
        data: { email: 'jane@example.com' },
      })

      // MERGE: original fields preserved, new field added
      expect(updated.data.name).toBe('Jane')
      expect(updated.data.age).toBe(30)
      expect(updated.data.email).toBe('jane@example.com')
      expect(updated.modified_by_module).toBe('module:dev')
    })

    it('soft deletes record', async () => {
      const created = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'To Delete' },
      })

      await proteus.proteusRecords.delete(created.id)

      const deleted = await proteus.proteusRecords.get(created.id)
      expect(deleted?.status).toBe('deleted')
    })

    it('uses getOrThrow for missing records', async () => {
      await expect(
        proteus.proteusRecords.getOrThrow('rec_nonexistent')
      ).rejects.toThrow('not found')
    })
  })

  describe('Records Query', () => {
    it('filters by primitive_type', async () => {
      await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Person 1' },
      })
      await proteus.proteusRecords.create({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Company 1' },
      })

      const people = await proteus.proteusRecords.list({
        primitive_type: 'entity:person',
      })

      expect(people).toHaveLength(1)
      expect(people[0].primitive_type).toBe('entity:person')
    })

    it('filters by record_type', async () => {
      await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Contact 1' },
      })
      await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'employee',
        data: { name: 'Employee 1' },
      })

      const contacts = await proteus.proteusRecords.list({
        record_type: 'contact',
      })

      expect(contacts).toHaveLength(1)
      expect(contacts[0].record_type).toBe('contact')
    })

    it('paginates results', async () => {
      for (let i = 0; i < 10; i++) {
        await proteus.proteusRecords.create({
          primitive_type: 'entity:person',
          record_type: 'contact',
          data: { index: i },
        })
      }

      const page1 = await proteus.proteusRecords.list({ limit: 5 })
      const page2 = await proteus.proteusRecords.list({ limit: 5, offset: 5 })

      expect(page1).toHaveLength(5)
      expect(page2).toHaveLength(5)
    })

    it('uses query builder fluently', async () => {
      await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Alice', status: 'active' },
      })
      await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Bob', status: 'inactive' },
      })

      const results = await proteus.proteusRecords
        .query()
        .primitiveType('entity:person')
        .where('data.status', 'active')
        .execute()

      expect(results).toHaveLength(1)
      expect(results[0].data.name).toBe('Alice')
    })

    it('query builder first() returns single record', async () => {
      await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'First' },
      })

      const result = await proteus.proteusRecords
        .query()
        .primitiveType('entity:person')
        .first()

      expect(result).not.toBeNull()
      expect(result?.data.name).toBe('First')
    })

    it('query builder first() returns null when no match', async () => {
      const result = await proteus.proteusRecords
        .query()
        .primitiveType('entity:person')
        .first()

      expect(result).toBeNull()
    })
  })

  describe('Relationships', () => {
    it('creates and queries relationships', async () => {
      const person = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const company = await proteus.proteusRecords.create({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme Inc' },
      })

      const employment = await proteus.relationships.create({
        source_id: person.id,
        target_id: company.id,
        relationship_type: 'works_at',
        data: { title: 'Engineer', start_date: '2024-01-01' },
      })

      expect(employment.id).toMatch(/^rel_/)
      expect(employment.relationship_type).toBe('works_at')

      // Query from person's perspective
      const personRels = await proteus.relationships.from(person.id)
      expect(personRels).toHaveLength(1)
      expect(personRels[0].target_id).toBe(company.id)

      // Query from company's perspective
      const companyRels = await proteus.relationships.to(company.id)
      expect(companyRels).toHaveLength(1)
      expect(companyRels[0].source_id).toBe(person.id)
    })

    it('forRecord queries both directions', async () => {
      const person = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const company = await proteus.proteusRecords.create({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme Inc' },
      })

      await proteus.relationships.create({
        source_id: person.id,
        target_id: company.id,
        relationship_type: 'works_at',
      })

      // forRecord should find relationship from either end
      const personRels = await proteus.relationships.forRecord(person.id)
      const companyRels = await proteus.relationships.forRecord(company.id)

      expect(personRels).toHaveLength(1)
      expect(companyRels).toHaveLength(1)
    })

    it('filters by relationship_type', async () => {
      const person = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const company = await proteus.proteusRecords.create({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme Inc' },
      })

      const friend = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'John' },
      })

      await proteus.relationships.create({
        source_id: person.id,
        target_id: company.id,
        relationship_type: 'works_at',
      })

      await proteus.relationships.create({
        source_id: person.id,
        target_id: friend.id,
        relationship_type: 'knows',
      })

      const workRels = await proteus.relationships.from(person.id, {
        relationship_type: 'works_at',
      })

      expect(workRels).toHaveLength(1)
      expect(workRels[0].target_id).toBe(company.id)
    })

    it('deletes relationships', async () => {
      const person = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const company = await proteus.proteusRecords.create({
        primitive_type: 'entity:organization',
        record_type: 'company',
        data: { name: 'Acme Inc' },
      })

      const rel = await proteus.relationships.create({
        source_id: person.id,
        target_id: company.id,
        relationship_type: 'works_at',
      })

      await proteus.relationships.delete(rel.id)

      const remaining = await proteus.relationships.forRecord(person.id)
      expect(remaining).toHaveLength(0)
    })
  })

  describe('Module Data', () => {
    it('writes to module namespace', async () => {
      const record = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const updated = await proteus.proteusRecords.updateModuleData(record.id, {
        lead_score: 85,
        stage: 'qualified',
      })

      expect(updated.module_data['module:dev']).toEqual({
        lead_score: 85,
        stage: 'qualified',
      })
    })

    it('reads module namespace data', async () => {
      const record = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      await proteus.proteusRecords.updateModuleData(record.id, {
        lead_score: 85,
      })

      const moduleData = await proteus.proteusRecords.getModuleData(record.id)
      expect(moduleData).toEqual({ lead_score: 85 })
    })

    it('returns empty object for record without module data', async () => {
      const record = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      const moduleData = await proteus.proteusRecords.getModuleData(record.id)
      expect(moduleData).toEqual({})
    })

    it('merges module data on subsequent updates', async () => {
      const record = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Jane' },
      })

      await proteus.proteusRecords.updateModuleData(record.id, {
        lead_score: 85,
      })

      await proteus.proteusRecords.updateModuleData(record.id, {
        stage: 'qualified',
      })

      const moduleData = await proteus.proteusRecords.getModuleData(record.id)
      expect(moduleData).toEqual({
        lead_score: 85,
        stage: 'qualified',
      })
    })

    it('throws NotFoundError for missing record', async () => {
      await expect(
        proteus.proteusRecords.updateModuleData('rec_nonexistent', { foo: 'bar' })
      ).rejects.toThrow('not found')

      await expect(
        proteus.proteusRecords.getModuleData('rec_nonexistent')
      ).rejects.toThrow('not found')
    })
  })

  describe('Client exposes new resources', () => {
    it('has proteusRecords resource', () => {
      expect(proteus.proteusRecords).toBeDefined()
      expect(typeof proteus.proteusRecords.create).toBe('function')
      expect(typeof proteus.proteusRecords.get).toBe('function')
      expect(typeof proteus.proteusRecords.update).toBe('function')
      expect(typeof proteus.proteusRecords.delete).toBe('function')
      expect(typeof proteus.proteusRecords.list).toBe('function')
      expect(typeof proteus.proteusRecords.query).toBe('function')
    })

    it('has relationships resource', () => {
      expect(proteus.relationships).toBeDefined()
      expect(typeof proteus.relationships.create).toBe('function')
      expect(typeof proteus.relationships.get).toBe('function')
      expect(typeof proteus.relationships.forRecord).toBe('function')
      expect(typeof proteus.relationships.from).toBe('function')
      expect(typeof proteus.relationships.to).toBe('function')
      expect(typeof proteus.relationships.delete).toBe('function')
    })
  })
})
