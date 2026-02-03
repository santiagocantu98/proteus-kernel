import type {
  ProteusRecord,
  CreateRecordParams,
  ListRecordsParams,
  User,
  Session,
  CreditTransaction,
  TransactionParams,
} from '../types'

/**
 * Abstract storage adapter interface
 * Each mode implements this interface with its storage backend
 *
 * Note: This interface is created by both Plan 10 and Plan 11 running in parallel.
 * Plan 10 creates the mode adapters (DevAdapter, StandaloneAdapter, etc.)
 * Plan 11 creates the resources that use this interface.
 */
export interface StorageAdapter {
  // Records
  createRecord(params: CreateRecordParams): Promise<ProteusRecord>
  getRecord(id: string): Promise<ProteusRecord | null>
  listRecords(params?: ListRecordsParams): Promise<ProteusRecord[]>
  updateRecord(id: string, data: Partial<ProteusRecord['data']>): Promise<ProteusRecord>
  deleteRecord(id: string): Promise<void>

  // Auth
  getUser(): Promise<User | null>
  getSession(): Promise<Session | null>
  signOut(): Promise<void>

  // Credits
  getBalance(): Promise<number>
  getTransactions(params?: TransactionParams): Promise<CreditTransaction[]>

  // Lifecycle
  initialize(): Promise<void>
  dispose(): Promise<void>
}
