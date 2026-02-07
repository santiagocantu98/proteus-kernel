import type {
  LegacyRecord,
  CreateRecordParams,
  ListRecordsParams,
  User,
  Session,
  CreditTransaction,
  TransactionParams,
  ProteusRecord,
  RecordCreate,
  RecordUpdate,
  Relationship,
  RelationshipCreate,
  ModuleCredentials,
} from '../types'
import type { ProteusQueryParams } from '../resources/proteus-records'

/**
 * Abstract storage adapter interface
 * Each mode implements this interface with its storage backend
 *
 * Note: This interface is created by both Plan 10 and Plan 11 running in parallel.
 * Plan 10 creates the mode adapters (DevAdapter, StandaloneAdapter, etc.)
 * Plan 11 creates the resources that use this interface.
 */
export interface StorageAdapter {
  // Module identification
  readonly moduleId: string

  // Legacy Records (for backwards compatibility)
  createRecord(params: CreateRecordParams): Promise<LegacyRecord>
  getRecord(id: string): Promise<LegacyRecord | null>
  listRecords(params?: ListRecordsParams): Promise<LegacyRecord[]>
  updateRecord(id: string, data: Partial<LegacyRecord['data']>): Promise<LegacyRecord>
  deleteRecord(id: string): Promise<void>

  // ProteusRecord operations (KERNEL_SCHEMA compliant)
  createProteusRecord(params: RecordCreate): Promise<ProteusRecord>
  getProteusRecord(id: string): Promise<ProteusRecord | null>
  listProteusRecords(params?: ProteusQueryParams): Promise<ProteusRecord[]>
  updateProteusRecord(id: string, update: RecordUpdate): Promise<ProteusRecord>
  deleteProteusRecord(id: string): Promise<void>

  // Relationship operations
  createRelationship(params: RelationshipCreate): Promise<Relationship>
  getRelationship(id: string): Promise<Relationship | null>
  listRelationships(params?: {
    record_id?: string
    source_id?: string
    target_id?: string
    relationship_type?: string
    limit?: number
    offset?: number
  }): Promise<Relationship[]>
  deleteRelationship(id: string): Promise<void>

  // Auth
  getUser(): Promise<User | null>
  getSession(): Promise<Session | null>
  signOut(): Promise<void>
  authenticate(credentials: ModuleCredentials): Promise<Session>
  isAuthenticated(): boolean

  // Credits
  getBalance(): Promise<number>
  getTransactions(params?: TransactionParams): Promise<CreditTransaction[]>

  // Lifecycle
  initialize(): Promise<void>
  dispose(): Promise<void>
}

/**
 * Base class with common functionality
 */
export abstract class BaseStorageAdapter implements StorageAdapter {
  protected initialized = false

  abstract readonly moduleId: string

  async initialize(): Promise<void> {
    if (this.initialized) return
    await this.doInitialize()
    this.initialized = true
  }

  async dispose(): Promise<void> {
    if (!this.initialized) return
    await this.doDispose()
    this.initialized = false
  }

  protected abstract doInitialize(): Promise<void>
  protected abstract doDispose(): Promise<void>

  // Legacy Records
  abstract createRecord(params: CreateRecordParams): Promise<LegacyRecord>
  abstract getRecord(id: string): Promise<LegacyRecord | null>
  abstract listRecords(params?: ListRecordsParams): Promise<LegacyRecord[]>
  abstract updateRecord(id: string, data: Partial<LegacyRecord['data']>): Promise<LegacyRecord>
  abstract deleteRecord(id: string): Promise<void>

  // ProteusRecord operations (KERNEL_SCHEMA compliant)
  abstract createProteusRecord(params: RecordCreate): Promise<ProteusRecord>
  abstract getProteusRecord(id: string): Promise<ProteusRecord | null>
  abstract listProteusRecords(params?: ProteusQueryParams): Promise<ProteusRecord[]>
  abstract updateProteusRecord(id: string, update: RecordUpdate): Promise<ProteusRecord>
  abstract deleteProteusRecord(id: string): Promise<void>

  // Relationship operations
  abstract createRelationship(params: RelationshipCreate): Promise<Relationship>
  abstract getRelationship(id: string): Promise<Relationship | null>
  abstract listRelationships(params?: {
    record_id?: string
    source_id?: string
    target_id?: string
    relationship_type?: string
    limit?: number
    offset?: number
  }): Promise<Relationship[]>
  abstract deleteRelationship(id: string): Promise<void>

  // Auth
  abstract getUser(): Promise<User | null>
  abstract getSession(): Promise<Session | null>
  abstract signOut(): Promise<void>
  abstract authenticate(credentials: ModuleCredentials): Promise<Session>
  abstract isAuthenticated(): boolean

  // Credits
  abstract getBalance(): Promise<number>
  abstract getTransactions(params?: TransactionParams): Promise<CreditTransaction[]>
}
