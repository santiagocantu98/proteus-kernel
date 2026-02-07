/**
 * ProteusRecordsResource - CRUD operations for Proteus records
 *
 * This is the primary interface for creating, reading, updating, and deleting
 * ProteusRecords. The resource layer is thin - it delegates to the storage
 * adapter which handles:
 * - MERGE behavior (data merges with existing, never replaces)
 * - Auto-populating provenance fields (created_by_module, modified_by_module)
 * - Soft delete (status: 'deleted')
 *
 * @example
 * ```typescript
 * const proteus = createProteus({ mode: 'dev' })
 * await proteus.initialize()
 *
 * // Create a record
 * const contact = await proteus.proteusRecords.create({
 *   primitive_type: 'entity:person',
 *   record_type: 'contact',
 *   data: { name: 'Jane Doe', email: 'jane@example.com' }
 * })
 *
 * // Update with MERGE behavior
 * const updated = await proteus.proteusRecords.update(contact.id, {
 *   data: { phone: '555-1234' }  // Merged with existing data
 * })
 *
 * // Soft delete
 * await proteus.proteusRecords.delete(contact.id)
 * ```
 */

import { NotFoundError } from '../errors'
import type { ProteusRecord, RecordCreate, RecordUpdate } from '../types/record'
import type { PrimitiveType } from '../types/primitives'

/**
 * Query parameters for listing ProteusRecords.
 *
 * Supports filtering by type, data fields, pagination, and sorting.
 */
export interface ProteusQueryParams {
  /** Filter by primitive type (e.g., 'entity:person') */
  primitive_type?: PrimitiveType
  /** Filter by record type (e.g., 'contact') */
  record_type?: string
  /** Filter by data fields using dot notation (e.g., { 'data.status': 'active' }) */
  where?: Record<string, unknown>
  /** Maximum number of records to return (default: 100) */
  limit?: number
  /** Number of records to skip (default: 0) */
  offset?: number
  /** Field to sort by (supports dot notation, e.g., 'data.name' or 'created_at') */
  orderBy?: string
  /** Sort direction ('asc' or 'desc', default: 'asc') */
  order?: 'asc' | 'desc'
}

/**
 * Interface for storage adapter ProteusRecord operations.
 * Implemented by DevAdapter and production adapters.
 */
export interface ProteusStorageAdapter {
  /** The module ID for this adapter, used for namespace isolation */
  readonly moduleId: string
  createProteusRecord(params: RecordCreate): Promise<ProteusRecord>
  getProteusRecord(id: string): Promise<ProteusRecord | null>
  listProteusRecords(params?: ProteusQueryParams): Promise<ProteusRecord[]>
  updateProteusRecord(id: string, update: RecordUpdate): Promise<ProteusRecord>
  deleteProteusRecord(id: string): Promise<void>
}

/**
 * ProteusRecordsResource - Full CRUD for ProteusRecord entities.
 *
 * Key behaviors:
 * - `create()`: Creates record, adapter auto-sets created_by_module, timestamps
 * - `get()`: Returns record or null
 * - `getOrThrow()`: Returns record or throws NotFoundError
 * - `update()`: Adapter enforces MERGE behavior, auto-sets modified_by_module
 * - `delete()`: Soft-delete (sets status: 'deleted')
 */
export class ProteusRecordsResource {
  constructor(private adapter: ProteusStorageAdapter) {}

  /**
   * Create a new ProteusRecord.
   *
   * The adapter automatically:
   * - Generates a unique ID (rec_<ulid>)
   * - Sets created_by_module from adapter's module ID
   * - Sets created_at and modified_at timestamps
   * - Sets default visibility ('module_only') and status ('active') if not specified
   *
   * @param params - Record creation parameters
   * @returns The created ProteusRecord
   *
   * @example
   * ```typescript
   * const record = await proteusRecords.create({
   *   primitive_type: 'entity:person',
   *   record_type: 'contact',
   *   data: { name: 'Jane Doe' },
   *   visibility: 'ecosystem'
   * })
   * ```
   */
  async create(params: RecordCreate): Promise<ProteusRecord> {
    return this.adapter.createProteusRecord(params)
  }

  /**
   * Get a ProteusRecord by ID.
   *
   * @param id - Record ID (format: rec_<ulid>)
   * @returns The ProteusRecord or null if not found
   *
   * @example
   * ```typescript
   * const record = await proteusRecords.get('rec_01abc...')
   * if (record) {
   *   console.log(record.data)
   * }
   * ```
   */
  async get(id: string): Promise<ProteusRecord | null> {
    return this.adapter.getProteusRecord(id)
  }

  /**
   * Get a ProteusRecord by ID, throwing if not found.
   *
   * @param id - Record ID (format: rec_<ulid>)
   * @returns The ProteusRecord
   * @throws {NotFoundError} If record doesn't exist
   *
   * @example
   * ```typescript
   * try {
   *   const record = await proteusRecords.getOrThrow('rec_01abc...')
   *   console.log(record.data)
   * } catch (error) {
   *   if (error instanceof NotFoundError) {
   *     console.log('Record not found:', error.resourceId)
   *   }
   * }
   * ```
   */
  async getOrThrow(id: string): Promise<ProteusRecord> {
    const record = await this.get(id)
    if (!record) {
      throw NotFoundError.forRecord(id)
    }
    return record
  }

  /**
   * Update a ProteusRecord with MERGE behavior.
   *
   * MERGE behavior:
   * - `data`: New fields merged with existing, existing fields preserved
   * - `module_data`: Merged into the calling module's namespace
   * - `visibility`, `status`: Replaced if provided
   *
   * The adapter automatically:
   * - Sets modified_by_module from adapter's module ID
   * - Updates modified_at timestamp
   *
   * @param id - Record ID to update
   * @param params - Fields to update (merged with existing)
   * @returns The updated ProteusRecord
   * @throws {Error} If record doesn't exist
   *
   * @example
   * ```typescript
   * // Existing: { name: 'Jane', age: 30 }
   * const updated = await proteusRecords.update('rec_01abc...', {
   *   data: { email: 'jane@example.com' }
   * })
   * // Result: { name: 'Jane', age: 30, email: 'jane@example.com' }
   * ```
   */
  async update(id: string, params: RecordUpdate): Promise<ProteusRecord> {
    return this.adapter.updateProteusRecord(id, params)
  }

  /**
   * Delete a ProteusRecord (soft delete).
   *
   * Sets status to 'deleted'. The record remains in storage but is
   * marked as deleted. Use hardDelete() for permanent removal.
   *
   * @param id - Record ID to delete
   * @throws {Error} If record doesn't exist
   *
   * @example
   * ```typescript
   * await proteusRecords.delete('rec_01abc...')
   * const record = await proteusRecords.get('rec_01abc...')
   * console.log(record.status)  // 'deleted'
   * ```
   */
  async delete(id: string): Promise<void> {
    return this.adapter.deleteProteusRecord(id)
  }

  // ============================================================
  // Query Operations (Filtering, Pagination, Sorting)
  // ============================================================

  /**
   * List ProteusRecords with optional filtering, pagination, and sorting.
   *
   * @param params - Query parameters
   * @returns Array of matching ProteusRecords
   *
   * @example
   * ```typescript
   * // Get all contacts
   * const contacts = await proteusRecords.list({
   *   primitive_type: 'entity:person',
   *   record_type: 'contact'
   * })
   *
   * // Paginated results sorted by name
   * const page2 = await proteusRecords.list({
   *   primitive_type: 'entity:person',
   *   limit: 10,
   *   offset: 10,
   *   orderBy: 'data.name',
   *   order: 'asc'
   * })
   *
   * // Filter by data field
   * const activeContacts = await proteusRecords.list({
   *   where: { 'data.status': 'active' }
   * })
   * ```
   */
  async list(params?: ProteusQueryParams): Promise<ProteusRecord[]> {
    return this.adapter.listProteusRecords(params)
  }

  /**
   * Start a fluent query builder for ProteusRecords.
   *
   * @returns A new ProteusQueryBuilder instance
   *
   * @example
   * ```typescript
   * // Fluent API
   * const results = await proteusRecords.query()
   *   .primitiveType('entity:person')
   *   .recordType('contact')
   *   .where('data.status', 'active')
   *   .orderBy('data.name', 'asc')
   *   .limit(10)
   *   .offset(20)
   *   .execute()
   *
   * // Get first matching record
   * const first = await proteusRecords.query()
   *   .primitiveType('entity:person')
   *   .first()
   * ```
   */
  query(): ProteusQueryBuilder {
    return new ProteusQueryBuilder(this.adapter)
  }

  // ============================================================
  // Module Data Operations (Namespace Isolation)
  // ============================================================

  /**
   * Update module-specific data in this module's namespace.
   *
   * Data is stored at module_data[moduleId] and merged with existing data.
   * Each module can only write to its own namespace - this is enforced by
   * the adapter using its moduleId.
   *
   * @param id - Record ID to update
   * @param data - Data to merge into this module's namespace
   * @returns The updated ProteusRecord
   * @throws {NotFoundError} If record doesn't exist
   *
   * @example
   * ```typescript
   * // As module:crm, write lead score
   * const updated = await proteusRecords.updateModuleData('rec_01abc...', {
   *   lead_score: 85,
   *   stage: 'qualified'
   * })
   * // Result: record.module_data['module:crm'] = { lead_score: 85, stage: 'qualified' }
   * ```
   */
  async updateModuleData(
    id: string,
    data: Record<string, unknown>
  ): Promise<ProteusRecord> {
    // First check if record exists to throw NotFoundError
    const existing = await this.get(id)
    if (!existing) {
      throw NotFoundError.forRecord(id)
    }
    // Delegate to adapter - it handles namespace isolation via moduleId
    return this.adapter.updateProteusRecord(id, { module_data: data })
  }

  /**
   * Read this module's data from a record.
   *
   * Returns only the data in this module's namespace (module_data[moduleId]).
   * Other modules' data is not accessible through this method.
   *
   * @param id - Record ID to read
   * @returns This module's data, or empty object if none exists
   * @throws {NotFoundError} If record doesn't exist
   *
   * @example
   * ```typescript
   * // As module:crm, read CRM-specific data
   * const crmData = await proteusRecords.getModuleData('rec_01abc...')
   * // Returns: { lead_score: 85, stage: 'qualified' }
   * // Does NOT return data from other modules' namespaces
   * ```
   */
  async getModuleData(id: string): Promise<Record<string, unknown>> {
    const record = await this.getOrThrow(id)
    return record.module_data[this.adapter.moduleId] ?? {}
  }
}

/**
 * Fluent query builder for ProteusRecords.
 *
 * Provides a chainable API for building complex queries with
 * filtering, pagination, and sorting.
 *
 * @example
 * ```typescript
 * const results = await proteusRecords.query()
 *   .primitiveType('entity:person')
 *   .recordType('contact')
 *   .where('data.status', 'active')
 *   .orderBy('data.name', 'asc')
 *   .limit(10)
 *   .execute()
 * ```
 */
export class ProteusQueryBuilder {
  private params: ProteusQueryParams = {}

  constructor(private adapter: ProteusStorageAdapter) {}

  /**
   * Filter by primitive type.
   *
   * @param type - One of the 7 frozen primitive types
   * @returns this (for chaining)
   */
  primitiveType(type: PrimitiveType): this {
    this.params.primitive_type = type
    return this
  }

  /**
   * Filter by record type.
   *
   * @param type - Module-defined record type (e.g., 'contact', 'invoice')
   * @returns this (for chaining)
   */
  recordType(type: string): this {
    this.params.record_type = type
    return this
  }

  /**
   * Filter by data field value.
   *
   * Uses dot notation for nested fields (e.g., 'data.status').
   * Multiple calls are ANDed together.
   *
   * @param field - Field path (e.g., 'data.status')
   * @param value - Value to match
   * @returns this (for chaining)
   */
  where(field: string, value: unknown): this {
    if (!this.params.where) {
      this.params.where = {}
    }
    this.params.where[field] = value
    return this
  }

  /**
   * Limit the number of results.
   *
   * @param count - Maximum number of records to return
   * @returns this (for chaining)
   */
  limit(count: number): this {
    this.params.limit = count
    return this
  }

  /**
   * Skip a number of results (for pagination).
   *
   * @param count - Number of records to skip
   * @returns this (for chaining)
   */
  offset(count: number): this {
    this.params.offset = count
    return this
  }

  /**
   * Sort results by a field.
   *
   * Uses dot notation for nested fields (e.g., 'data.name').
   *
   * @param field - Field path to sort by
   * @param direction - Sort direction ('asc' or 'desc', default: 'asc')
   * @returns this (for chaining)
   */
  orderBy(field: string, direction: 'asc' | 'desc' = 'asc'): this {
    this.params.orderBy = field
    this.params.order = direction
    return this
  }

  /**
   * Execute the query and return all matching records.
   *
   * @returns Array of matching ProteusRecords
   */
  async execute(): Promise<ProteusRecord[]> {
    return this.adapter.listProteusRecords(this.params)
  }

  /**
   * Execute the query and return the first matching record.
   *
   * Sets limit to 1 internally for efficiency.
   *
   * @returns The first matching ProteusRecord, or null if none found
   */
  async first(): Promise<ProteusRecord | null> {
    this.params.limit = 1
    const results = await this.execute()
    return results[0] ?? null
  }

  /**
   * Execute the query and return the count of matching records.
   *
   * Note: This fetches all matching records and counts them.
   * In production, this should be optimized to use a count query.
   *
   * @returns Count of matching records
   */
  async count(): Promise<number> {
    // Remove pagination for counting
    const countParams = { ...this.params }
    delete countParams.limit
    delete countParams.offset
    const results = await this.adapter.listProteusRecords(countParams)
    return results.length
  }
}
