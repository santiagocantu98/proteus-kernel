import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import {
  createProteus,
  createAndInitialize,
  isValidModuleId,
  isProteusError,
  PRIMITIVE_TYPES,
} from '../../src'
import type { Proteus, ProteusRecord } from '../../src'

/**
 * End-to-End Developer Workflow Test
 *
 * This test validates the complete developer experience as documented
 * in the README quick start guide. It follows the exact flow a developer
 * would use when integrating with the Proteus SDK.
 */
describe('E2E Developer Workflow', () => {
  let proteus: Proteus

  beforeAll(async () => {
    // Step 1: Initialize SDK (as documented in README)
    proteus = createProteus({ mode: 'dev' })
    await proteus.initialize()
  })

  afterAll(async () => {
    await proteus.dispose()
  })

  it('follows the 5-minute quick start flow', async () => {
    // Step 2: Create a record (from README quick start)
    const contact = await proteus.proteusRecords.create({
      primitive_type: 'entity:person',
      record_type: 'contact',
      data: { name: 'Jane Doe', email: 'jane@example.com' },
    })

    expect(contact.id).toMatch(/^rec_/)
    expect(contact.primitive_type).toBe('entity:person')
    expect(contact.data.name).toBe('Jane Doe')

    // Step 3: Query records
    const people = await proteus.proteusRecords
      .query()
      .primitiveType('entity:person')
      .where('data.email', 'jane@example.com')
      .execute()

    expect(people).toHaveLength(1)
    expect(people[0].id).toBe(contact.id)

    // Step 4: Update record (MERGE behavior)
    const updated = await proteus.proteusRecords.update(contact.id, {
      data: { phone: '555-1234' },
    })

    expect(updated.data.name).toBe('Jane Doe') // Preserved
    expect(updated.data.phone).toBe('555-1234') // Added

    // Step 5: Create a company and relationship
    const company = await proteus.proteusRecords.create({
      primitive_type: 'entity:organization',
      record_type: 'company',
      data: { name: 'Acme Inc' },
    })

    await proteus.relationships.create({
      source_id: contact.id,
      target_id: company.id,
      relationship_type: 'works_at',
      data: { title: 'Engineer' },
    })

    // Query relationships
    const relationships = await proteus.relationships.forRecord(contact.id)
    expect(relationships).toHaveLength(1)
    expect(relationships[0].relationship_type).toBe('works_at')

    // Step 6: Module data (namespace isolation)
    await proteus.proteusRecords.updateModuleData(contact.id, {
      lead_score: 85,
    })

    const moduleData = await proteus.proteusRecords.getModuleData(contact.id)
    expect(moduleData.lead_score).toBe(85)

    // Step 7: Delete (soft delete)
    await proteus.proteusRecords.delete(contact.id)
    const deleted = await proteus.proteusRecords.get(contact.id)
    expect(deleted?.status).toBe('deleted')
  })

  it('validates primitive types', () => {
    expect(PRIMITIVE_TYPES).toHaveLength(7)
    expect(PRIMITIVE_TYPES).toContain('entity:person')
    expect(PRIMITIVE_TYPES).toContain('entity:organization')
    expect(PRIMITIVE_TYPES).toContain('entity:event')
    expect(PRIMITIVE_TYPES).toContain('entity:item')
    expect(PRIMITIVE_TYPES).toContain('entity:content')
    expect(PRIMITIVE_TYPES).toContain('entity:transaction')
    expect(PRIMITIVE_TYPES).toContain('entity:relationship')
  })

  it('validates module IDs', () => {
    expect(isValidModuleId('module:my_app')).toBe(true)
    expect(isValidModuleId('module:ghost')).toBe(true)
    expect(isValidModuleId('invalid')).toBe(false)
    expect(isValidModuleId('mod:wrong')).toBe(false)
  })

  it('uses createAndInitialize helper', async () => {
    const client = await createAndInitialize({ mode: 'dev' })
    expect(client.isInitialized).toBe(true)

    const record = await client.proteusRecords.create({
      primitive_type: 'entity:content',
      record_type: 'note',
      data: { text: 'Hello' },
    })
    expect(record.id).toMatch(/^rec_/)

    await client.dispose()
  })

  it('handles errors with type guards', async () => {
    try {
      await proteus.proteusRecords.getOrThrow('rec_nonexistent')
      expect.fail('Should have thrown')
    } catch (error) {
      expect(isProteusError(error)).toBe(true)
    }
  })

  describe('Query Builder API', () => {
    let testRecords: ProteusRecord[]

    beforeAll(async () => {
      // Create test data for query tests
      testRecords = await Promise.all([
        proteus.proteusRecords.create({
          primitive_type: 'entity:person',
          record_type: 'employee',
          data: { name: 'Alice', department: 'Engineering', salary: 100000 },
        }),
        proteus.proteusRecords.create({
          primitive_type: 'entity:person',
          record_type: 'employee',
          data: { name: 'Bob', department: 'Engineering', salary: 120000 },
        }),
        proteus.proteusRecords.create({
          primitive_type: 'entity:person',
          record_type: 'employee',
          data: { name: 'Charlie', department: 'Sales', salary: 90000 },
        }),
      ])
    })

    it('filters by primitive type', async () => {
      const results = await proteus.proteusRecords
        .query()
        .primitiveType('entity:person')
        .execute()

      expect(results.length).toBeGreaterThanOrEqual(3)
      results.forEach((r) => expect(r.primitive_type).toBe('entity:person'))
    })

    it('filters by record type', async () => {
      const results = await proteus.proteusRecords
        .query()
        .recordType('employee')
        .execute()

      expect(results.length).toBeGreaterThanOrEqual(3)
      results.forEach((r) => expect(r.record_type).toBe('employee'))
    })

    it('filters by nested data fields', async () => {
      const results = await proteus.proteusRecords
        .query()
        .recordType('employee')
        .where('data.department', 'Engineering')
        .execute()

      expect(results.length).toBeGreaterThanOrEqual(2)
      results.forEach((r) => expect(r.data.department).toBe('Engineering'))
    })

    it('supports sorting', async () => {
      const results = await proteus.proteusRecords
        .query()
        .recordType('employee')
        .orderBy('data.salary', 'desc')
        .execute()

      // Should be sorted by salary descending
      for (let i = 0; i < results.length - 1; i++) {
        const current = results[i].data.salary as number
        const next = results[i + 1].data.salary as number
        expect(current).toBeGreaterThanOrEqual(next)
      }
    })

    it('supports pagination', async () => {
      const page1 = await proteus.proteusRecords
        .query()
        .recordType('employee')
        .limit(2)
        .execute()

      expect(page1.length).toBeLessThanOrEqual(2)

      const page2 = await proteus.proteusRecords
        .query()
        .recordType('employee')
        .limit(2)
        .offset(2)
        .execute()

      // No overlap between pages
      const page1Ids = page1.map((r) => r.id)
      page2.forEach((r) => expect(page1Ids).not.toContain(r.id))
    })
  })

  describe('Relationship API', () => {
    let person: ProteusRecord
    let project1: ProteusRecord
    let project2: ProteusRecord

    beforeAll(async () => {
      person = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'developer',
        data: { name: 'Developer Dave' },
      })

      project1 = await proteus.proteusRecords.create({
        primitive_type: 'entity:item',
        record_type: 'project',
        data: { name: 'Project Alpha' },
      })

      project2 = await proteus.proteusRecords.create({
        primitive_type: 'entity:item',
        record_type: 'project',
        data: { name: 'Project Beta' },
      })

      // Create relationships
      await proteus.relationships.create({
        source_id: person.id,
        target_id: project1.id,
        relationship_type: 'works_on',
        data: { role: 'lead' },
      })

      await proteus.relationships.create({
        source_id: person.id,
        target_id: project2.id,
        relationship_type: 'works_on',
        data: { role: 'contributor' },
      })
    })

    it('queries relationships from a record', async () => {
      const rels = await proteus.relationships.from(person.id)
      expect(rels).toHaveLength(2)
      rels.forEach((r) => expect(r.source_id).toBe(person.id))
    })

    it('queries relationships to a record', async () => {
      const rels = await proteus.relationships.to(project1.id)
      expect(rels.length).toBeGreaterThanOrEqual(1)
      rels.forEach((r) => expect(r.target_id).toBe(project1.id))
    })

    it('queries relationships for a record (both directions)', async () => {
      const rels = await proteus.relationships.forRecord(person.id)
      expect(rels.length).toBeGreaterThanOrEqual(2)
    })

    it('filters relationships by type', async () => {
      // Use from() with relationship_type filter
      const rels = await proteus.relationships.from(person.id, {
        relationship_type: 'works_on',
      })
      expect(rels.length).toBeGreaterThanOrEqual(2)
      rels.forEach((r) => expect(r.relationship_type).toBe('works_on'))
    })
  })
})
