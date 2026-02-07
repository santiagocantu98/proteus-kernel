import { BaseStorageAdapter } from '../adapters/storage'
import type {
  LegacyRecord,
  CreateRecordParams,
  ListRecordsParams,
  User,
  Session,
  CreditTransaction,
  TransactionParams,
} from '../types'
import type { ProteusRecord, RecordCreate, RecordUpdate } from '../types/record'
import type { PrimitiveType } from '../types/primitives'

// Browser-compatible UUID generation
function generateUUID(): string {
  // Use Web Crypto API (available in modern browsers and Node 19+)
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  // Fallback for older environments
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    const v = c === 'x' ? r : (r & 0x3) | 0x8
    return v.toString(16)
  })
}

interface DevConfig {
  dbPath?: string
}

/**
 * Development mode adapter
 * Uses in-memory storage by default, optional SQLite file
 *
 * Supports both LegacyRecord (for backwards compatibility) and ProteusRecord
 * (KERNEL_SCHEMA compliant). Data updates use MERGE behavior - new data is
 * merged with existing data rather than replacing it.
 */
export class DevAdapter extends BaseStorageAdapter {
  private records: Map<string, LegacyRecord> = new Map()
  private proteusRecords: Map<string, ProteusRecord> = new Map()
  private mockUser: User | null = null
  private mockCredits = 1000 // Start with free credits for dev
  private moduleId = 'module:dev' // Default module ID for dev mode

  private dbPath?: string

  constructor(config: DevConfig = {}) {
    super()
    this.dbPath = config.dbPath
  }

  protected async doInitialize(): Promise<void> {
    // In-memory by default, no setup needed
    // TODO: If dbPath provided, use better-sqlite3
    if (this.dbPath) {
      console.log(`[Proteus SDK] Dev mode initialized (SQLite: ${this.dbPath})`)
    } else {
      console.log('[Proteus SDK] Dev mode initialized (in-memory storage)')
    }
  }

  protected async doDispose(): Promise<void> {
    this.records.clear()
    this.proteusRecords.clear()
    this.mockUser = null
  }

  async createRecord(params: CreateRecordParams): Promise<LegacyRecord> {
    const record: LegacyRecord = {
      id: generateUUID(),
      type: params.type,
      data: params.data as Record<string, unknown>,
      visibility: params.visibility ?? 'module_only',
      createdAt: new Date(),
      updatedAt: new Date(),
    }
    this.records.set(record.id, record)
    return record
  }

  async getRecord(id: string): Promise<LegacyRecord | null> {
    return this.records.get(id) ?? null
  }

  async listRecords(params?: ListRecordsParams): Promise<LegacyRecord[]> {
    let records = Array.from(this.records.values())

    if (params?.type) {
      records = records.filter((r) => r.type === params.type)
    }

    const offset = params?.offset ?? 0
    const limit = params?.limit ?? 100

    return records.slice(offset, offset + limit)
  }

  async updateRecord(id: string, data: Partial<LegacyRecord['data']>): Promise<LegacyRecord> {
    const existing = this.records.get(id)
    if (!existing) {
      throw new Error(`Record ${id} not found`)
    }

    const updated: LegacyRecord = {
      ...existing,
      data: { ...existing.data, ...data },
      updatedAt: new Date(),
    }
    this.records.set(id, updated)
    return updated
  }

  async deleteRecord(id: string): Promise<void> {
    if (!this.records.has(id)) {
      throw new Error(`Record ${id} not found`)
    }
    this.records.delete(id)
  }

  async getUser(): Promise<User | null> {
    // In dev mode, auto-create a mock user
    if (!this.mockUser) {
      this.mockUser = {
        id: 'dev-user-' + generateUUID().slice(0, 8),
        email: 'dev@localhost',
        displayName: 'Developer',
      }
    }
    return this.mockUser
  }

  async getSession(): Promise<Session | null> {
    if (!this.mockUser) return null
    return {
      accessToken: 'dev-token-' + generateUUID(),
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24h
    }
  }

  async signOut(): Promise<void> {
    this.mockUser = null
  }

  async getBalance(): Promise<number> {
    return this.mockCredits
  }

  async getTransactions(_params?: TransactionParams): Promise<CreditTransaction[]> {
    // Return mock transaction for dev
    return [
      {
        id: 'dev-tx-1',
        amount: this.mockCredits,
        type: 'credit',
        description: 'Development credits',
        createdAt: new Date(),
      },
    ]
  }

  // ============================================================
  // ProteusRecord API (KERNEL_SCHEMA compliant)
  // ============================================================

  /**
   * Create a new ProteusRecord.
   *
   * Generates unique record ID, sets provenance, and stores in memory.
   */
  async createProteusRecord(params: RecordCreate): Promise<ProteusRecord> {
    const now = new Date()
    const record: ProteusRecord = {
      id: `rec_${generateUUID().replace(/-/g, '').slice(0, 26)}`,
      organization_id: 'org_dev',
      primitive_type: params.primitive_type,
      record_type: params.record_type,
      data: { ...params.data },
      module_data: {},
      created_by_module: this.moduleId,
      modified_by_module: null,
      external_refs: params.external_refs ?? [],
      visibility: params.visibility ?? 'module_only',
      status: params.status ?? 'active',
      created_at: now,
      modified_at: now,
    }
    this.proteusRecords.set(record.id, record)
    return record
  }

  /**
   * Get a ProteusRecord by ID.
   */
  async getProteusRecord(id: string): Promise<ProteusRecord | null> {
    return this.proteusRecords.get(id) ?? null
  }

  /**
   * List ProteusRecords with optional filtering.
   */
  async listProteusRecords(params?: {
    primitive_type?: PrimitiveType
    record_type?: string
    limit?: number
    offset?: number
  }): Promise<ProteusRecord[]> {
    let records = Array.from(this.proteusRecords.values())

    if (params?.primitive_type) {
      records = records.filter((r) => r.primitive_type === params.primitive_type)
    }

    if (params?.record_type) {
      records = records.filter((r) => r.record_type === params.record_type)
    }

    const offset = params?.offset ?? 0
    const limit = params?.limit ?? 100

    return records.slice(offset, offset + limit)
  }

  /**
   * Update a ProteusRecord with MERGE behavior.
   *
   * MERGE behavior:
   * - `data`: New fields are merged with existing data, not replaced
   * - `module_data`: Merged into the calling module's namespace
   * - Other fields (visibility, status) are replaced if provided
   *
   * @example
   * ```typescript
   * // Existing record: { data: { name: 'John', age: 30 } }
   * await adapter.updateProteusRecord('rec_123', { data: { email: 'john@example.com' } })
   * // Result: { data: { name: 'John', age: 30, email: 'john@example.com' } }
   * ```
   */
  async updateProteusRecord(id: string, update: RecordUpdate): Promise<ProteusRecord> {
    const existing = this.proteusRecords.get(id)
    if (!existing) {
      throw new Error(`ProteusRecord ${id} not found`)
    }

    // MERGE behavior: merge data fields, don't replace
    const mergedData = update.data
      ? { ...existing.data, ...update.data }
      : existing.data

    // MERGE module_data into this module's namespace
    const mergedModuleData = { ...existing.module_data }
    if (update.module_data) {
      mergedModuleData[this.moduleId] = {
        ...(mergedModuleData[this.moduleId] ?? {}),
        ...update.module_data,
      }
    }

    const updated: ProteusRecord = {
      ...existing,
      data: mergedData,
      module_data: mergedModuleData,
      visibility: update.visibility ?? existing.visibility,
      status: update.status ?? existing.status,
      modified_by_module: this.moduleId,
      modified_at: new Date(),
    }

    this.proteusRecords.set(id, updated)
    return updated
  }

  /**
   * Delete a ProteusRecord (soft delete - sets status to 'deleted').
   */
  async deleteProteusRecord(id: string): Promise<void> {
    const existing = this.proteusRecords.get(id)
    if (!existing) {
      throw new Error(`ProteusRecord ${id} not found`)
    }

    // Soft delete: set status to 'deleted'
    const deleted: ProteusRecord = {
      ...existing,
      status: 'deleted',
      modified_by_module: this.moduleId,
      modified_at: new Date(),
    }
    this.proteusRecords.set(id, deleted)
  }

  /**
   * Hard delete a ProteusRecord (permanent removal).
   * Use with caution - this cannot be undone.
   */
  async hardDeleteProteusRecord(id: string): Promise<void> {
    if (!this.proteusRecords.has(id)) {
      throw new Error(`ProteusRecord ${id} not found`)
    }
    this.proteusRecords.delete(id)
  }
}
