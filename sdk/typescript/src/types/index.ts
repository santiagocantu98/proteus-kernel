/**
 * SDK operation modes
 */
export type ProteusMode = 'dev' | 'standalone' | 'proteus' | 'tools_only'

/**
 * Base configuration shared by all modes
 */
interface BaseConfig {
  mode: ProteusMode
}

/**
 * Development mode - local SQLite storage
 */
interface DevConfig extends BaseConfig {
  mode: 'dev'
  dbPath?: string
}

/**
 * Standalone mode - your own Supabase instance
 */
interface StandaloneConfig extends BaseConfig {
  mode: 'standalone'
  supabaseUrl: string
  supabaseKey: string
}

/**
 * Proteus mode - connected to Proteus Kernel
 */
interface ProteusKernelConfig extends BaseConfig {
  mode: 'proteus'
  moduleId: string
  apiKey: string
  kernelUrl?: string
}

/**
 * Tools-only mode - own DB but expose tools to ProteusBrain
 */
interface ToolsOnlyConfig extends BaseConfig {
  mode: 'tools_only'
  moduleId: string
  apiKey: string
  toolsManifest: Record<string, ToolDefinition>
}

/**
 * Tool definition for tools_only mode
 */
export interface ToolDefinition {
  description: string
  parameters: Record<string, ParameterDefinition>
  handler: (...args: unknown[]) => Promise<unknown>
}

export interface ParameterDefinition {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array'
  description: string
  required?: boolean
}

/**
 * Union of all config types
 */
export type ProteusConfig = DevConfig | StandaloneConfig | ProteusKernelConfig | ToolsOnlyConfig

/**
 * Proteus client interface
 */
export interface ProteusClient {
  readonly mode: ProteusMode
  readonly records: RecordsResource
  readonly auth: AuthResource
  readonly credits: CreditsResource
}

/**
 * Records resource interface
 */
export interface RecordsResource {
  create(params: CreateRecordParams): Promise<ProteusRecord>
  get(id: string): Promise<ProteusRecord | null>
  list(params?: ListRecordsParams): Promise<ProteusRecord[]>
  update(id: string, data: Partial<ProteusRecord['data']>): Promise<ProteusRecord>
  delete(id: string): Promise<void>
}

export interface CreateRecordParams {
  type: string
  data: Record<string, unknown>
  visibility?: 'module_only' | 'brain_enabled' | 'ecosystem' | 'public'
}

export interface ListRecordsParams {
  type?: string
  limit?: number
  offset?: number
}

/**
 * A Proteus record - the core data unit in the platform
 */
export interface ProteusRecord {
  id: string
  type: string
  data: Record<string, unknown>
  visibility: string
  createdAt: Date
  updatedAt: Date
}

/**
 * Auth resource interface
 */
export interface AuthResource {
  getUser(): Promise<User | null>
  getSession(): Promise<Session | null>
  signOut(): Promise<void>
}

export interface User {
  id: string
  email?: string
  displayName?: string
}

export interface Session {
  accessToken: string
  expiresAt: Date
}

/**
 * Credits resource interface
 */
export interface CreditsResource {
  getBalance(): Promise<number>
  getTransactions(params?: TransactionParams): Promise<CreditTransaction[]>
}

export interface TransactionParams {
  limit?: number
  offset?: number
}

export interface CreditTransaction {
  id: string
  amount: number
  type: 'credit' | 'debit'
  description: string
  createdAt: Date
}
