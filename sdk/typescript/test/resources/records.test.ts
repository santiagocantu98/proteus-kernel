import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { RecordsResource } from '../../src/resources/records'
import { DevAdapter } from '../../src/modes/dev'

describe('RecordsResource', () => {
  let resource: RecordsResource
  let adapter: DevAdapter

  beforeEach(async () => {
    adapter = new DevAdapter()
    await adapter.initialize()
    resource = new RecordsResource(adapter)
  })

  afterEach(async () => {
    await adapter.dispose()
  })

  describe('basic operations', () => {
    it('should create and get record', async () => {
      const created = await resource.create({
        type: 'test',
        data: { hello: 'world' },
      })

      const fetched = await resource.get(created.id)
      expect(fetched).toEqual(created)
    })

    it('should throw on getOrThrow for missing record', async () => {
      await expect(resource.getOrThrow('missing')).rejects.toThrow('Record missing not found')
    })

    it('should check existence', async () => {
      const created = await resource.create({ type: 'test', data: {} })

      expect(await resource.exists(created.id)).toBe(true)
      expect(await resource.exists('missing')).toBe(false)
    })

    it('should find first by type', async () => {
      await resource.create({ type: 'other', data: {} })
      await resource.create({ type: 'target', data: { index: 1 } })
      await resource.create({ type: 'target', data: { index: 2 } })

      const first = await resource.findFirst('target')
      expect(first?.data.index).toBe(1)
    })

    it('should return null for findFirst with no match', async () => {
      const result = await resource.findFirst('nonexistent')
      expect(result).toBeNull()
    })

    it('should count records', async () => {
      await resource.create({ type: 'count_test', data: {} })
      await resource.create({ type: 'count_test', data: {} })
      await resource.create({ type: 'other', data: {} })

      const count = await resource.count({ type: 'count_test' })
      expect(count).toBe(2)
    })
  })

  describe('query builder', () => {
    beforeEach(async () => {
      // Create test data
      for (let i = 0; i < 5; i++) {
        await resource.create({ type: 'type_a', data: { index: i } })
      }
      for (let i = 0; i < 3; i++) {
        await resource.create({ type: 'type_b', data: { index: i } })
      }
    })

    it('should filter by type', async () => {
      const results = await resource.query().type('type_a').execute()
      expect(results).toHaveLength(5)
    })

    it('should limit results', async () => {
      const results = await resource.query().type('type_a').limit(2).execute()
      expect(results).toHaveLength(2)
    })

    it('should paginate with offset', async () => {
      const page1 = await resource.query().type('type_a').limit(2).offset(0).execute()
      const page2 = await resource.query().type('type_a').limit(2).offset(2).execute()

      expect(page1).toHaveLength(2)
      expect(page2).toHaveLength(2)
      expect(page1[0].id).not.toBe(page2[0].id)
    })

    it('should get first result', async () => {
      const first = await resource.query().type('type_a').first()
      expect(first).not.toBeNull()
    })

    it('should count results', async () => {
      const count = await resource.query().type('type_a').count()
      expect(count).toBe(5)
    })

    it('should order results', async () => {
      const results = await resource.query().type('type_a').orderBy('data.index', 'desc').execute()

      expect(results[0].data.index).toBe(4)
      expect(results[4].data.index).toBe(0)
    })
  })

  describe('pagination iterator', () => {
    beforeEach(async () => {
      for (let i = 0; i < 25; i++) {
        await resource.create({ type: 'paginated', data: { i } })
      }
    })

    it('should yield pages', async () => {
      const pages: unknown[][] = []

      for await (const page of resource.paginate({ type: 'paginated', pageSize: 10 })) {
        pages.push(page)
      }

      expect(pages).toHaveLength(3)
      expect(pages[0]).toHaveLength(10)
      expect(pages[1]).toHaveLength(10)
      expect(pages[2]).toHaveLength(5)
    })
  })

  describe('upsert', () => {
    it('should create if not exists', async () => {
      const result = await resource.upsert({
        type: 'user_settings',
        data: { userId: '123', theme: 'dark' },
        matchFields: ['userId'],
      })

      expect(result.data.theme).toBe('dark')
    })

    it('should update if exists', async () => {
      await resource.create({
        type: 'user_settings',
        data: { userId: '123', theme: 'light' },
      })

      const result = await resource.upsert({
        type: 'user_settings',
        data: { userId: '123', theme: 'dark' },
        matchFields: ['userId'],
      })

      expect(result.data.theme).toBe('dark')

      // Should not create duplicate
      const all = await resource.list({ type: 'user_settings' })
      expect(all).toHaveLength(1)
    })
  })
})
