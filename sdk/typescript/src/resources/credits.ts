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
   * Get current credit balance.
   *
   * Uses a 30-second cache to minimize API calls. For fresh data,
   * use `getBalanceFresh()` or call `clearCache()` first.
   *
   * @returns The current credit balance (number of credits available)
   *
   * @example
   * ```typescript
   * const balance = await proteus.credits.getBalance()
   * if (balance < 10) {
   *   console.warn('Low balance!')
   * }
   * ```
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
   * Get credit balance, bypassing cache.
   *
   * Forces a fresh fetch from the server, updating the cache.
   * Use this after operations that change the balance.
   *
   * @returns The current credit balance (freshly fetched)
   *
   * @example
   * ```typescript
   * // After a transaction, get fresh balance
   * const balance = await proteus.credits.getBalanceFresh()
   * console.log(`Updated balance: ${balance}`)
   * ```
   */
  async getBalanceFresh(): Promise<number> {
    this.cachedBalance = await this.adapter.getBalance()
    this.lastFetch = Date.now()
    return this.cachedBalance
  }

  /**
   * Check if user can afford an operation
   *
   * Compares the requested amount against the current balance.
   * Uses cached balance if available.
   *
   * @param amount - The number of credits required
   * @returns true if balance >= amount
   *
   * @example
   * ```typescript
   * const cost = 50
   * if (await proteus.credits.canAfford(cost)) {
   *   await performExpensiveOperation()
   * } else {
   *   console.log('Insufficient credits')
   * }
   * ```
   */
  async canAfford(amount: number): Promise<boolean> {
    const balance = await this.getBalance()
    return balance >= amount
  }

  /**
   * Get transaction history
   *
   * Returns credit and debit transactions. Each transaction includes:
   * - id: Unique transaction identifier
   * - amount: Number of credits (positive for credit, negative for debit)
   * - type: 'credit' or 'debit'
   * - description: Human-readable description
   * - createdAt: Timestamp of the transaction
   *
   * @param params - Optional pagination parameters
   * @param params.limit - Maximum number of transactions to return
   * @param params.offset - Number of transactions to skip
   *
   * @example
   * ```typescript
   * // Get last 20 transactions
   * const transactions = await proteus.credits.getTransactions({ limit: 20 })
   *
   * for (const tx of transactions) {
   *   console.log(`${tx.type}: ${tx.amount} - ${tx.description}`)
   * }
   * ```
   */
  async getTransactions(params?: TransactionParams): Promise<CreditTransaction[]> {
    return this.adapter.getTransactions(params)
  }

  /**
   * Get recent transactions (last 10).
   *
   * Convenience method that returns the 10 most recent transactions.
   *
   * @returns Array of the 10 most recent CreditTransactions
   *
   * @example
   * ```typescript
   * const recent = await proteus.credits.getRecentTransactions()
   * console.log(`Last ${recent.length} transactions:`)
   * recent.forEach(tx => console.log(`  ${tx.type}: ${tx.amount}`))
   * ```
   */
  async getRecentTransactions(): Promise<CreditTransaction[]> {
    return this.getTransactions({ limit: 10 })
  }

  /**
   * Calculate total credits used (debits).
   *
   * Sums all debit transactions to get the total credits consumed.
   *
   * @param params - Optional pagination parameters to limit scope
   * @returns Total credits debited
   *
   * @example
   * ```typescript
   * const totalUsed = await proteus.credits.getTotalUsed()
   * console.log(`Total credits used: ${totalUsed}`)
   * ```
   */
  async getTotalUsed(params?: TransactionParams): Promise<number> {
    const transactions = await this.getTransactions(params)
    return transactions
      .filter((t) => t.type === 'debit')
      .reduce((sum, t) => sum + Math.abs(t.amount), 0)
  }

  /**
   * Calculate total credits added.
   *
   * Sums all credit transactions to get the total credits received.
   *
   * @param params - Optional pagination parameters to limit scope
   * @returns Total credits added
   *
   * @example
   * ```typescript
   * const totalAdded = await proteus.credits.getTotalAdded()
   * console.log(`Total credits received: ${totalAdded}`)
   * ```
   */
  async getTotalAdded(params?: TransactionParams): Promise<number> {
    const transactions = await this.getTransactions(params)
    return transactions
      .filter((t) => t.type === 'credit')
      .reduce((sum, t) => sum + t.amount, 0)
  }

  /**
   * Clear the balance cache.
   *
   * Forces the next getBalance() call to fetch fresh data from the server.
   *
   * @example
   * ```typescript
   * proteus.credits.clearCache()
   * const freshBalance = await proteus.credits.getBalance()
   * ```
   */
  clearCache(): void {
    this.cachedBalance = null
    this.lastFetch = 0
  }

  /**
   * Paginate through transactions.
   *
   * Returns an async generator that yields pages of transactions.
   * Useful for processing large transaction histories.
   *
   * @param params - Pagination parameters
   * @param params.pageSize - Number of transactions per page (default: 50)
   * @param params.offset - Starting offset (default: 0)
   * @yields Arrays of CreditTransactions, one page at a time
   *
   * @example
   * ```typescript
   * // Process all transactions in batches
   * for await (const page of proteus.credits.paginateTransactions({ pageSize: 100 })) {
   *   console.log(`Processing ${page.length} transactions`)
   *   for (const tx of page) {
   *     await processTransaction(tx)
   *   }
   * }
   * ```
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
