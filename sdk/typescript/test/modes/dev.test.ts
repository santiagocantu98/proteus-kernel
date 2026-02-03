import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { DevAdapter } from '../../src/modes/dev'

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
})
