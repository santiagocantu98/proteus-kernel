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
 */
export class DevAdapter extends BaseStorageAdapter {
  private records: Map<string, LegacyRecord> = new Map()
  private mockUser: User | null = null
  private mockCredits = 1000 // Start with free credits for dev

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
}
