import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { createProteus } from '../../src/client'
import type { Proteus } from '../../src/client'

describe('Kernel Integration (Phase 3)', () => {
  describe('Authentication + Credits flow', () => {
    it('developer authenticates with module credentials and checks balance', async () => {
      const proteus = createProteus({
        mode: 'dev',
      })
      await proteus.initialize()

      // Step 1: Authenticate with module credentials (dev mode uses module:dev)
      const session = await proteus.auth.authenticate({
        moduleId: 'module:dev',
        apiKey: 'test-api-key',
      })
      expect(session).toBeDefined()
      expect(session.accessToken).toBeDefined()
      expect(session.expiresAt).toBeInstanceOf(Date)

      // Step 2: Verify authenticated state
      expect(proteus.auth.isAuthenticated()).toBe(true)

      // Step 3: Check credit balance
      const balance = await proteus.credits.getBalance()
      expect(typeof balance).toBe('number')
      expect(balance).toBeGreaterThan(0)

      // Step 4: Check if can afford operation
      const canAfford = await proteus.credits.canAfford(10)
      expect(canAfford).toBe(true)

      // Step 5: Get transaction history
      const transactions = await proteus.credits.getTransactions()
      expect(Array.isArray(transactions)).toBe(true)

      // Step 6: Sign out
      await proteus.auth.signOut()
      expect(proteus.auth.isAuthenticated()).toBe(false)

      await proteus.dispose()
    })

    it('rejected calls after sign out', async () => {
      const proteus = createProteus({
        mode: 'dev',
      })
      await proteus.initialize()

      // Authenticate (dev mode uses module:dev)
      await proteus.auth.authenticate({
        moduleId: 'module:dev',
        apiKey: 'test-api-key',
      })
      expect(proteus.auth.isAuthenticated()).toBe(true)

      // Sign out
      await proteus.auth.signOut()

      // Verify session is cleared
      expect(proteus.auth.isAuthenticated()).toBe(false)
      const session = await proteus.auth.getSession()
      expect(session).toBeNull()

      await proteus.dispose()
    })

    it('getSession returns null before authentication', async () => {
      const proteus = createProteus({
        mode: 'dev',
      })
      await proteus.initialize()

      // Before auth, session should be null
      const session = await proteus.auth.getSession()
      expect(session).toBeNull()
      expect(proteus.auth.isAuthenticated()).toBe(false)

      await proteus.dispose()
    })

    it('getSession returns session after authentication', async () => {
      const proteus = createProteus({
        mode: 'dev',
      })
      await proteus.initialize()

      await proteus.auth.authenticate({
        moduleId: 'module:dev',
        apiKey: 'test-api-key',
      })

      const session = await proteus.auth.getSession()
      expect(session).not.toBeNull()
      expect(session?.accessToken).toBeDefined()

      await proteus.dispose()
    })
  })

  describe('Full Phase 3 developer workflow', () => {
    let proteus: Proteus

    beforeEach(async () => {
      proteus = createProteus({
        mode: 'dev',
      })
      await proteus.initialize()
    })

    afterEach(async () => {
      await proteus.dispose()
    })

    it('complete auth + credits + data flow', async () => {
      // 1. Authenticate (dev mode uses module:dev)
      const session = await proteus.auth.authenticate({
        moduleId: 'module:dev',
        apiKey: 'pk_dev_secret',
      })
      expect(session.accessToken).toBeDefined()

      // 2. Check balance before operation
      const balance = await proteus.credits.getBalance()
      expect(balance).toBeGreaterThan(0)

      // 3. Check if can afford record creation (assume 1 credit per record)
      const canAfford = await proteus.credits.canAfford(1)
      expect(canAfford).toBe(true)

      // 4. Create a record (Phase 2 functionality)
      const record = await proteus.proteusRecords.create({
        primitive_type: 'entity:person',
        record_type: 'contact',
        data: { name: 'Phase 3 Test User' },
      })
      expect(record.id).toBeDefined()

      // 5. Check transaction history
      const transactions = await proteus.credits.getTransactions({ limit: 5 })
      expect(Array.isArray(transactions)).toBe(true)

      // 6. Sign out
      await proteus.auth.signOut()
      expect(proteus.auth.isAuthenticated()).toBe(false)
    })

    it('credits operations work without explicit authentication in dev mode', async () => {
      // In dev mode, credits should work even without authenticate()
      const balance = await proteus.credits.getBalance()
      expect(typeof balance).toBe('number')

      const canAfford = await proteus.credits.canAfford(100)
      expect(typeof canAfford).toBe('boolean')

      const transactions = await proteus.credits.getTransactions()
      expect(Array.isArray(transactions)).toBe(true)
    })
  })
})
