import type { StorageAdapter } from '../adapters/storage'
import type { ProteusRecord, CreateRecordParams, ListRecordsParams } from '../types'

/**
 * Records resource with query builder pattern
 *
 * @example
 * ```typescript
 * // Simple create
 * const record = await proteus.records.create({
 *   type: 'interview_session',
 *   data: { question: 'Tell me about yourself' }
 * })
 *
 * // Query with builder
 * const sessions = await proteus.records
 *   .query()
 *   .type('interview_session')
 *   .limit(10)
 *   .orderBy('createdAt', 'desc')
 *   .execute()
 *
 * // Paginated iteration
 * for await (const batch of proteus.records.paginate({ type: 'session' })) {
 *   console.log(`Got ${batch.length} records`)
 * }
 * ```
 */
export class RecordsResource {
  constructor(private adapter: StorageAdapter) {}

  /**
   * Create a new record
   */
  async create(params: CreateRecordParams): Promise<ProteusRecord> {
    return this.adapter.createRecord(params)
  }

  /**
   * Get a record by ID
   */
  async get(id: string): Promise<ProteusRecord | null> {
    return this.adapter.getRecord(id)
  }

  /**
   * Get a record by ID, throw if not found
   */
  async getOrThrow(id: string): Promise<ProteusRecord> {
    const record = await this.get(id)
    if (!record) {
      throw new Error(`Record ${id} not found`)
    }
    return record
  }

  /**
   * List records with optional filters
   */
  async list(params?: ListRecordsParams): Promise<ProteusRecord[]> {
    return this.adapter.listRecords(params)
  }

  /**
   * Update a record
   */
  async update(id: string, data: Partial<ProteusRecord['data']>): Promise<ProteusRecord> {
    return this.adapter.updateRecord(id, data)
  }

  /**
   * Delete a record
   */
  async delete(id: string): Promise<void> {
    return this.adapter.deleteRecord(id)
  }

  /**
   * Start a query builder
   */
  query(): RecordsQueryBuilder {
    return new RecordsQueryBuilder(this.adapter)
  }

  /**
   * Async iterator for paginated results
   */
  async *paginate(
    params?: ListRecordsParams & { pageSize?: number }
  ): AsyncGenerator<ProteusRecord[], void, unknown> {
    const pageSize = params?.pageSize ?? 100
    let offset = params?.offset ?? 0

    while (true) {
      const records = await this.list({
        ...params,
        limit: pageSize,
        offset,
      })

      if (records.length === 0) break

      yield records

      if (records.length < pageSize) break
      offset += pageSize
    }
  }

  /**
   * Count records matching criteria
   */
  async count(params?: { type?: string }): Promise<number> {
    // Note: In production, this would be a dedicated count endpoint
    // For now, we fetch and count (inefficient for large datasets)
    const records = await this.list({ type: params?.type, limit: 10000 })
    return records.length
  }

  /**
   * Check if a record exists
   */
  async exists(id: string): Promise<boolean> {
    const record = await this.get(id)
    return record !== null
  }

  /**
   * Find first record matching type
   */
  async findFirst(type: string): Promise<ProteusRecord | null> {
    const records = await this.list({ type, limit: 1 })
    return records[0] ?? null
  }

  /**
   * Create or update (upsert) - finds by type and data match
   */
  async upsert(
    params: CreateRecordParams & { matchFields: string[] }
  ): Promise<ProteusRecord> {
    // Build match criteria from specified fields
    const existing = await this.list({ type: params.type, limit: 100 })
    const match = existing.find((r) => {
      return params.matchFields.every(
        (field) => r.data[field] === (params.data as Record<string, unknown>)[field]
      )
    })

    if (match) {
      return this.update(match.id, params.data as Record<string, unknown>)
    }

    return this.create(params)
  }
}

/**
 * Query builder for fluent record queries
 */
export class RecordsQueryBuilder {
  private params: ListRecordsParams & {
    orderByField?: string
    orderByDirection?: 'asc' | 'desc'
  } = {}

  constructor(private adapter: StorageAdapter) {}

  /**
   * Filter by record type
   */
  type(recordType: string): this {
    this.params.type = recordType
    return this
  }

  /**
   * Limit results
   */
  limit(count: number): this {
    this.params.limit = count
    return this
  }

  /**
   * Skip results (pagination)
   */
  offset(count: number): this {
    this.params.offset = count
    return this
  }

  /**
   * Order by field (note: implementation depends on adapter)
   */
  orderBy(field: string, direction: 'asc' | 'desc' = 'asc'): this {
    this.params.orderByField = field
    this.params.orderByDirection = direction
    return this
  }

  /**
   * Execute the query
   */
  async execute(): Promise<ProteusRecord[]> {
    const records = await this.adapter.listRecords(this.params)

    // Client-side sorting (adapter may not support orderBy)
    if (this.params.orderByField) {
      const field = this.params.orderByField
      const direction = this.params.orderByDirection
      records.sort((a, b) => {
        const aVal = this.getNestedValue(a as unknown as Record<string, unknown>, field)
        const bVal = this.getNestedValue(b as unknown as Record<string, unknown>, field)

        // Handle comparison safely
        if (aVal === bVal) return 0
        if (aVal === undefined || aVal === null) return direction === 'asc' ? 1 : -1
        if (bVal === undefined || bVal === null) return direction === 'asc' ? -1 : 1
        if (aVal < bVal) return direction === 'asc' ? -1 : 1
        return direction === 'asc' ? 1 : -1
      })
    }

    return records
  }

  /**
   * Execute and return first result
   */
  async first(): Promise<ProteusRecord | null> {
    this.params.limit = 1
    const records = await this.execute()
    return records[0] ?? null
  }

  /**
   * Execute and return count
   */
  async count(): Promise<number> {
    const records = await this.execute()
    return records.length
  }

  private getNestedValue(obj: Record<string, unknown>, path: string): unknown {
    return path.split('.').reduce<unknown>((o, k) => {
      if (o && typeof o === 'object') {
        return (o as Record<string, unknown>)[k]
      }
      return undefined
    }, obj)
  }
}
