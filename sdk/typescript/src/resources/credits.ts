import type { StorageAdapter } from '../adapters/storage'
import type { CreditTransaction, TransactionParams } from '../types'

/**
 * Credits resource for balance and transaction management
 *
 * @example
 * ```typescript
 * // Check balance
 * const balance = await proteus.credits.getBalance()
 * console.log(`You have ${balance} credits`)
 *
 * // Check if operation is affordable
 * if (await proteus.credits.canAfford(10)) {
 *   // Proceed with operation
 * }
 *
 * // Get transaction history
 * const transactions = await proteus.credits.getTransactions({ limit: 10 })
 * ```
 */
export class CreditsResource {
  private cachedBalance: number | null = null
  private lastFetch: number = 0
  private readonly cacheTTL = 30_000 // 30 second cache

  constructor(private adapter: StorageAdapter) {}

  /**
   * Get current credit balance
   */
  async getBalance(): Promise<number> {
    // Use cache if fresh
    if (this.cachedBalance !== null && Date.now() - this.lastFetch < this.cacheTTL) {
      return this.cachedBalance
    }

    this.cachedBalance = await this.adapter.getBalance()
    this.lastFetch = Date.now()
    return this.cachedBalance
  }

  /**
   * Get credit balance, bypassing cache
   */
  async getBalanceFresh(): Promise<number> {
    this.cachedBalance = await this.adapter.getBalance()
    this.lastFetch = Date.now()
    return this.cachedBalance
  }

  /**
   * Check if user can afford an operation
   */
  async canAfford(amount: number): Promise<boolean> {
    const balance = await this.getBalance()
    return balance >= amount
  }

  /**
   * Get transaction history
   */
  async getTransactions(params?: TransactionParams): Promise<CreditTransaction[]> {
    return this.adapter.getTransactions(params)
  }

  /**
   * Get recent transactions (last 10)
   */
  async getRecentTransactions(): Promise<CreditTransaction[]> {
    return this.getTransactions({ limit: 10 })
  }

  /**
   * Calculate total credits used
   */
  async getTotalUsed(params?: TransactionParams): Promise<number> {
    const transactions = await this.getTransactions(params)
    return transactions
      .filter((t) => t.type === 'debit')
      .reduce((sum, t) => sum + Math.abs(t.amount), 0)
  }

  /**
   * Calculate total credits added
   */
  async getTotalAdded(params?: TransactionParams): Promise<number> {
    const transactions = await this.getTransactions(params)
    return transactions
      .filter((t) => t.type === 'credit')
      .reduce((sum, t) => sum + t.amount, 0)
  }

  /**
   * Clear the balance cache
   */
  clearCache(): void {
    this.cachedBalance = null
    this.lastFetch = 0
  }

  /**
   * Paginate through transactions
   */
  async *paginateTransactions(
    params?: TransactionParams & { pageSize?: number }
  ): AsyncGenerator<CreditTransaction[], void, unknown> {
    const pageSize = params?.pageSize ?? 50
    let offset = params?.offset ?? 0

    while (true) {
      const transactions = await this.getTransactions({
        ...params,
        limit: pageSize,
        offset,
      })

      if (transactions.length === 0) break

      yield transactions

      if (transactions.length < pageSize) break
      offset += pageSize
    }
  }
}
