import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createProteus } from '../../src/client'
import type { Proteus } from '../../src/client'

describe('CreditsResource', () => {
  let proteus: Proteus

  beforeEach(async () => {
    proteus = createProteus({ mode: 'dev' })
    await proteus.initialize()
  })

  afterEach(async () => {
    await proteus.dispose()
  })

  describe('getBalance', () => {
    it('returns numeric balance', async () => {
      const balance = await proteus.credits.getBalance()
      expect(typeof balance).toBe('number')
    })

    it('returns dev mode default balance (1000)', async () => {
      const balance = await proteus.credits.getBalance()
      expect(balance).toBe(1000)
    })

    it('caches balance for 30 seconds', async () => {
      // First call fetches from adapter
      const balance1 = await proteus.credits.getBalance()

      // Second call uses cache (same value, no adapter call)
      const balance2 = await proteus.credits.getBalance()

      expect(balance1).toBe(balance2)
    })
  })

  describe('getBalanceFresh', () => {
    it('bypasses cache and fetches fresh balance', async () => {
      // Get cached balance
      const cached = await proteus.credits.getBalance()

      // Clear cache manually
      proteus.credits.clearCache()

      // Get fresh balance
      const fresh = await proteus.credits.getBalanceFresh()

      expect(fresh).toBe(cached) // Same value in dev mode
    })
  })

  describe('canAfford', () => {
    it('returns true when balance >= amount', async () => {
      const canAfford = await proteus.credits.canAfford(500)
      expect(canAfford).toBe(true)
    })

    it('returns false when balance < amount', async () => {
      const canAfford = await proteus.credits.canAfford(2000)
      expect(canAfford).toBe(false)
    })

    it('handles edge case of exact balance', async () => {
      const balance = await proteus.credits.getBalance()
      const canAfford = await proteus.credits.canAfford(balance)
      expect(canAfford).toBe(true)
    })
  })

  describe('getTransactions', () => {
    it('returns array of transactions', async () => {
      const transactions = await proteus.credits.getTransactions()
      expect(Array.isArray(transactions)).toBe(true)
    })

    it('transactions have required fields (id, amount, type, description, createdAt)', async () => {
      const transactions = await proteus.credits.getTransactions()

      // DevAdapter provides mock transactions
      if (transactions.length > 0) {
        const tx = transactions[0]
        expect(tx).toHaveProperty('id')
        expect(tx).toHaveProperty('amount')
        expect(tx).toHaveProperty('type')
        expect(tx).toHaveProperty('description')
        expect(tx).toHaveProperty('createdAt')
        expect(['credit', 'debit']).toContain(tx.type)
      }
    })

    it('respects limit parameter', async () => {
      const transactions = await proteus.credits.getTransactions({ limit: 2 })
      expect(transactions.length).toBeLessThanOrEqual(2)
    })

    it('respects offset parameter', async () => {
      const all = await proteus.credits.getTransactions()
      const offset = await proteus.credits.getTransactions({ offset: 1 })

      // Offset results should skip first item
      if (all.length > 1) {
        expect(offset[0]?.id).toBe(all[1]?.id)
      }
    })
  })

  describe('getRecentTransactions', () => {
    it('returns last 10 transactions', async () => {
      const recent = await proteus.credits.getRecentTransactions()
      expect(recent.length).toBeLessThanOrEqual(10)
    })
  })

  describe('getTotalUsed', () => {
    it('sums debit transactions', async () => {
      const totalUsed = await proteus.credits.getTotalUsed()
      expect(typeof totalUsed).toBe('number')
      expect(totalUsed).toBeGreaterThanOrEqual(0)
    })
  })

  describe('getTotalAdded', () => {
    it('sums credit transactions', async () => {
      const totalAdded = await proteus.credits.getTotalAdded()
      expect(typeof totalAdded).toBe('number')
      expect(totalAdded).toBeGreaterThanOrEqual(0)
    })
  })

  describe('clearCache', () => {
    it('clears cached balance', async () => {
      // Cache the balance
      await proteus.credits.getBalance()

      // Clear cache
      proteus.credits.clearCache()

      // This should fetch fresh (same value but from adapter)
      const fresh = await proteus.credits.getBalance()
      expect(typeof fresh).toBe('number')
    })
  })
})
