import { BaseStorageAdapter } from '../adapters/storage'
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
import { validateModuleId } from '../types/validation'
import { NetworkError, errorFromResponse, NotSupportedError } from '../errors'

interface ProteusConfig {
  moduleId: string
  apiKey: string
  kernelUrl?: string
}

const DEFAULT_KERNEL_URL = 'https://api.proteus-os.com'

// Response types for API calls
interface TokenResponse {
  access_token: string
}

interface RecordsListResponse {
  records: Record<string, unknown>[]
}

interface BalanceResponse {
  balance: number
}

interface TransactionsResponse {
  transactions: Record<string, unknown>[]
}

interface UserResponse {
  id: string
  email?: string
  display_name?: string
}

/**
 * Proteus mode adapter
 * Connects to Proteus Kernel API
 *
 * Validates module ID format on construction. Module IDs must match
 * the pattern `module:<lowercase_alphanumeric_underscore>`.
 *
 * @throws {ValidationError} If module ID format is invalid
 */
export class ProteusAdapter extends BaseStorageAdapter {
  private baseUrl: string
  private _moduleId: string
  private apiKey: string
  private accessToken: string | null = null

  get moduleId(): string {
    return this._moduleId
  }

  constructor(config: ProteusConfig) {
    super()

    // Validate module ID format during construction
    validateModuleId(config.moduleId)

    this._moduleId = config.moduleId
    this.apiKey = config.apiKey
    this.baseUrl = config.kernelUrl ?? DEFAULT_KERNEL_URL
  }

  protected async doInitialize(): Promise<void> {
    // Exchange API key for access token
    const response = await this.fetch('/auth/module/token', {
      method: 'POST',
      body: JSON.stringify({
        module_id: this.moduleId,
        api_key: this.apiKey,
      }),
    })

    const data = (await response.json()) as TokenResponse
    this.accessToken = data.access_token
    console.log('[Proteus SDK] Proteus mode initialized')
  }

  protected async doDispose(): Promise<void> {
    this.accessToken = null
  }

  private async fetch(
    path: string,
    options: RequestInit = {}
  ): Promise<Response> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    }

    if (this.accessToken) {
      headers['Authorization'] = `Bearer ${this.accessToken}`
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers,
      })

      if (!response.ok) {
        throw await errorFromResponse(response)
      }

      return response
    } catch (error) {
      if (error instanceof Error && error.name === 'TypeError') {
        throw NetworkError.fromFetch(error)
      }
      throw error
    }
  }

  async createRecord(params: CreateRecordParams): Promise<LegacyRecord> {
    const response = await this.fetch('/v1/records', {
      method: 'POST',
      body: JSON.stringify({
        type: params.type,
        data: params.data,
        visibility: params.visibility ?? 'module_only',
      }),
    })
    const data = (await response.json()) as Record<string, unknown>
    return this.mapToRecord(data)
  }

  async getRecord(id: string): Promise<LegacyRecord | null> {
    try {
      const response = await this.fetch(`/v1/records/${id}`)
      const data = (await response.json()) as Record<string, unknown>
      return this.mapToRecord(data)
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 404) {
        return null
      }
      throw error
    }
  }

  async listRecords(params?: ListRecordsParams): Promise<LegacyRecord[]> {
    const query = new URLSearchParams()
    if (params?.type) query.set('type', params.type)
    if (params?.limit) query.set('limit', String(params.limit))
    if (params?.offset) query.set('offset', String(params.offset))

    const response = await this.fetch(`/v1/records?${query}`)
    const data = (await response.json()) as RecordsListResponse
    return (data.records ?? []).map((r) => this.mapToRecord(r))
  }

  async updateRecord(
    id: string,
    data: Partial<LegacyRecord['data']>
  ): Promise<LegacyRecord> {
    const response = await this.fetch(`/v1/records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ data }),
    })
    const result = (await response.json()) as Record<string, unknown>
    return this.mapToRecord(result)
  }

  async deleteRecord(id: string): Promise<void> {
    await this.fetch(`/v1/records/${id}`, { method: 'DELETE' })
  }

  async getUser(): Promise<User | null> {
    try {
      const response = await this.fetch('/v1/auth/user')
      const data = (await response.json()) as UserResponse
      return {
        id: data.id,
        email: data.email,
        displayName: data.display_name,
      }
    } catch {
      return null
    }
  }

  async getSession(): Promise<Session | null> {
    if (!this.accessToken) return null
    // Kernel sessions don't expire in the same way
    return {
      accessToken: this.accessToken,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }
  }

  async signOut(): Promise<void> {
    if (this.accessToken) {
      await this.fetch('/v1/auth/signout', { method: 'POST' })
      this.accessToken = null
    }
  }

  /**
   * Authenticate with module credentials.
   * If already initialized (has accessToken), returns existing session.
   * Otherwise performs token exchange.
   */
  async authenticate(credentials: ModuleCredentials): Promise<Session> {
    // If already authenticated, return existing session
    if (this.accessToken) {
      return {
        accessToken: this.accessToken,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      }
    }

    // Use provided credentials for token exchange
    const response = await fetch(`${this.baseUrl}/auth/module/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        module_id: credentials.moduleId,
        api_key: credentials.apiKey,
      }),
    })

    if (!response.ok) {
      throw await errorFromResponse(response)
    }

    const data = (await response.json()) as TokenResponse
    this.accessToken = data.access_token

    return {
      accessToken: this.accessToken,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
    }
  }

  /**
   * Check if currently authenticated.
   */
  isAuthenticated(): boolean {
    return this.accessToken !== null
  }

  async getBalance(): Promise<number> {
    const response = await this.fetch('/v1/credits/balance')
    const data = (await response.json()) as BalanceResponse
    return data.balance
  }

  async getTransactions(params?: TransactionParams): Promise<CreditTransaction[]> {
    const query = new URLSearchParams()
    if (params?.limit) query.set('limit', String(params.limit))
    if (params?.offset) query.set('offset', String(params.offset))

    const response = await this.fetch(`/v1/credits/transactions?${query}`)
    const data = (await response.json()) as TransactionsResponse
    return (data.transactions ?? []).map((tx) => ({
      id: tx.id as string,
      amount: tx.amount as number,
      type: tx.type as 'credit' | 'debit',
      description: tx.description as string,
      createdAt: new Date(tx.created_at as string),
    }))
  }

  private mapToRecord(data: Record<string, unknown>): LegacyRecord {
    return {
      id: data.id as string,
      type: data.type as string,
      data: data.data as Record<string, unknown>,
      visibility: data.visibility as string,
      createdAt: new Date(data.created_at as string),
      updatedAt: new Date(data.updated_at as string),
    }
  }

  // ProteusRecord operations - not yet implemented for proteus mode
  async createProteusRecord(_params: RecordCreate): Promise<ProteusRecord> {
    throw new NotSupportedError('createProteusRecord', 'proteus')
  }

  async getProteusRecord(_id: string): Promise<ProteusRecord | null> {
    throw new NotSupportedError('getProteusRecord', 'proteus')
  }

  async listProteusRecords(_params?: ProteusQueryParams): Promise<ProteusRecord[]> {
    throw new NotSupportedError('listProteusRecords', 'proteus')
  }

  async updateProteusRecord(_id: string, _update: RecordUpdate): Promise<ProteusRecord> {
    throw new NotSupportedError('updateProteusRecord', 'proteus')
  }

  async deleteProteusRecord(_id: string): Promise<void> {
    throw new NotSupportedError('deleteProteusRecord', 'proteus')
  }

  // Relationship operations - not yet implemented for proteus mode
  async createRelationship(_params: RelationshipCreate): Promise<Relationship> {
    throw new NotSupportedError('createRelationship', 'proteus')
  }

  async getRelationship(_id: string): Promise<Relationship | null> {
    throw new NotSupportedError('getRelationship', 'proteus')
  }

  async listRelationships(_params?: {
    record_id?: string
    source_id?: string
    target_id?: string
    relationship_type?: string
    limit?: number
    offset?: number
  }): Promise<Relationship[]> {
    throw new NotSupportedError('listRelationships', 'proteus')
  }

  async deleteRelationship(_id: string): Promise<void> {
    throw new NotSupportedError('deleteRelationship', 'proteus')
  }
}
