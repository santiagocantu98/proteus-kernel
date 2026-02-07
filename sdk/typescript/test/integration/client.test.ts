import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createProteus, createAndInitialize, Proteus } from '../../src'
import { ConfigurationError } from '../../src/errors'

describe('Proteus Client Integration', () => {
  let proteus: Proteus

  afterEach(async () => {
    if (proteus?.isInitialized) {
      await proteus.dispose()
    }
  })

  describe('createProteus', () => {
    it('should create dev mode client', () => {
      proteus = createProteus({ mode: 'dev' })
      expect(proteus.mode).toBe('dev')
    })

    it('should throw for missing standalone config', () => {
      expect(() =>
        createProteus({
          mode: 'standalone',
          supabaseUrl: 'https://example.supabase.co',
          // missing supabaseKey
        } as never)
      ).toThrow(ConfigurationError)
    })

    it('should throw for missing proteus config', () => {
      expect(() =>
        createProteus({
          mode: 'proteus',
          moduleId: 'test',
          // missing apiKey
        } as never)
      ).toThrow(ConfigurationError)
    })
  })

  describe('createAndInitialize', () => {
    it('should create and initialize in one step', async () => {
      proteus = await createAndInitialize({ mode: 'dev' })
      expect(proteus.isInitialized).toBe(true)
    })
  })

  describe('dev mode workflow', () => {
    beforeEach(async () => {
      proteus = createProteus({ mode: 'dev' })
      await proteus.initialize()
    })

    it('should perform full CRUD workflow', async () => {
      // Create
      const record = await proteus.records.create({
        type: 'interview_session',
        data: {
          question: 'Tell me about yourself',
          answer: 'I am a software engineer...',
        },
      })
      expect(record.id).toBeDefined()

      // Read
      const fetched = await proteus.records.get(record.id)
      expect(fetched?.data.question).toBe('Tell me about yourself')

      // Update
      const updated = await proteus.records.update(record.id, {
        answer: 'Updated answer',
      })
      expect(updated.data.answer).toBe('Updated answer')

      // List
      const records = await proteus.records.list({ type: 'interview_session' })
      expect(records).toHaveLength(1)

      // Delete
      await proteus.records.delete(record.id)
      const deleted = await proteus.records.get(record.id)
      expect(deleted).toBeNull()
    })

    it('should handle auth in dev mode', async () => {
      // Before authenticate(), no session
      expect(proteus.auth.isAuthenticated()).toBe(false)

      // Authenticate with module credentials
      const session = await proteus.auth.authenticate({
        moduleId: 'module:dev',
        apiKey: 'test-key',
      })
      expect(session).toBeDefined()
      expect(session.accessToken).toBeTruthy()

      // After authenticate(), session exists
      expect(proteus.auth.isAuthenticated()).toBe(true)

      // getUser still works (returns mock user in dev mode)
      const user = await proteus.auth.getUser()
      expect(user).not.toBeNull()
      expect(user?.email).toBe('dev@localhost')
    })

    it('should have mock credits in dev mode', async () => {
      const balance = await proteus.credits.getBalance()
      expect(balance).toBe(1000)

      const canAfford = await proteus.credits.canAfford(500)
      expect(canAfford).toBe(true)

      const cantAfford = await proteus.credits.canAfford(5000)
      expect(cantAfford).toBe(false)
    })
  })

  describe('client properties', () => {
    beforeEach(async () => {
      proteus = createProteus({ mode: 'dev' })
      await proteus.initialize()
    })

    it('should expose mode', () => {
      expect(proteus.mode).toBe('dev')
    })

    it('should have all resources', () => {
      expect(proteus.records).toBeDefined()
      expect(proteus.auth).toBeDefined()
      expect(proteus.credits).toBeDefined()
    })

    it('should track initialization state', async () => {
      const newClient = createProteus({ mode: 'dev' })
      expect(newClient.isInitialized).toBe(false)

      await newClient.initialize()
      expect(newClient.isInitialized).toBe(true)

      await newClient.dispose()
      expect(newClient.isInitialized).toBe(false)
    })
  })

  describe('query builder integration', () => {
    beforeEach(async () => {
      proteus = createProteus({ mode: 'dev' })
      await proteus.initialize()

      // Create test data
      for (let i = 0; i < 5; i++) {
        await proteus.records.create({
          type: 'note',
          data: { title: `Note ${i}`, index: i },
        })
      }
    })

    it('should use query builder fluently', async () => {
      const results = await proteus.records
        .query()
        .type('note')
        .limit(3)
        .orderBy('data.index', 'desc')
        .execute()

      expect(results).toHaveLength(3)
      // Verify descending order - first result should have higher index than last
      expect(results[0].data.index as number).toBeGreaterThan(results[2].data.index as number)
    })

    it('should paginate through all records', async () => {
      let count = 0
      for await (const page of proteus.records.paginate({ type: 'note', pageSize: 2 })) {
        count += page.length
      }
      expect(count).toBe(5)
    })
  })
})
