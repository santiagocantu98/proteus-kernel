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
import {
  NetworkError,
  errorFromResponse,
  NotFoundError,
  AuthenticationError,
  PermissionDeniedError,
  ValidationError,
  AlreadyExistsError,
  RateLimitError,
  ProteusError,
} from '../errors'

interface ProteusConfig {
  moduleId: string
  apiKey: string
  kernelUrl?: string
  /** Optional initial user context for RLS */
  userId?: string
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

interface ProteusRecordsListResponse {
  records: Record<string, unknown>[]
}

interface TransactionsResponse {
  transactions: Record<string, unknown>[]
}

interface RelationshipsListResponse {
  relationships: Record<string, unknown>[]
}

interface UserResponse {
  id: string
  email?: string
  display_name?: string
}

/**
 * Stripe-style API error response from Kernel API
 */
interface ApiErrorResponse {
  error: {
    type: string
    code: string
    message: string
    param?: string
    doc_url?: string
  }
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
  private userContext: string | null = null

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

    // Set initial user context if provided
    if (config.userId) {
      this.userContext = config.userId
    }
  }

  /**
   * Set the user context for RLS (Row Level Security).
   * This user ID will be included in the X-Proteus-User header
   * for all subsequent API requests.
   *
   * @param userId - The user ID to set as the current context
   */
  setUserContext(userId: string): void {
    this.userContext = userId
  }

  /**
   * Clear the user context.
   */
  clearUserContext(): void {
    this.userContext = null
  }

  /**
   * Get the current user context.
   */
  getUserContext(): string | null {
    return this.userContext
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

    // Include user context for RLS when set
    if (this.userContext) {
      headers['X-Proteus-User'] = this.userContext
    }

    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        ...options,
        headers,
      })

      if (!response.ok) {
        // Try to parse Stripe-style API error first
        let errorData: ApiErrorResponse | null = null
        try {
          errorData = (await response.json()) as ApiErrorResponse
        } catch {
          // Fall back to generic error if JSON parsing fails
        }

        if (errorData?.error) {
          throw this.mapApiErrorToSdkError(response.status, errorData.error)
        }

        // Fall back to generic error handling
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

  /**
   * Map Stripe-style API errors to SDK error types.
   */
  private mapApiErrorToSdkError(
    status: number,
    apiError: ApiErrorResponse['error']
  ): ProteusError {
    const message = apiError.message

    switch (apiError.type) {
      case 'not_found_error':
        return new NotFoundError(message)
      case 'authentication_error':
        return new AuthenticationError(message)
      case 'authorization_error':
        return new PermissionDeniedError(message)
      case 'invalid_request_error':
        return new ValidationError(message)
      case 'conflict_error':
        return new AlreadyExistsError(message)
      case 'rate_limit_error':
        return new RateLimitError(message)
      case 'api_error':
      default:
        // 500+ server errors and unknown types fall through to ProteusError
        return new ProteusError(message, apiError.code, status)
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

  private mapToProteusRecord(data: Record<string, unknown>): ProteusRecord {
    return {
      id: data.id as string,
      organization_id: data.organization_id as string,
      primitive_type: data.primitive_type as ProteusRecord['primitive_type'],
      record_type: data.record_type as string,
      data: data.data as Record<string, unknown>,
      module_data: (data.module_data as Record<string, Record<string, unknown>>) ?? {},
      created_by_module: data.created_by_module as string,
      modified_by_module: data.modified_by_module as string | null,
      external_refs: (data.external_refs as ProteusRecord['external_refs']) ?? [],
      visibility: data.visibility as ProteusRecord['visibility'],
      status: data.status as ProteusRecord['status'],
      created_at: new Date(data.created_at as string),
      modified_at: new Date(data.modified_at as string),
    }
  }

  private mapToRelationship(data: Record<string, unknown>): Relationship {
    return {
      id: data.id as string,
      source_id: data.source_id as string,
      target_id: data.target_id as string,
      relationship_type: data.relationship_type as string,
      data: data.data as Record<string, unknown> | undefined,
      created_by_module: data.created_by_module as string,
      created_at: new Date(data.created_at as string),
    }
  }

  // ProteusRecord operations - HTTP fetch to Kernel API
  async createProteusRecord(params: RecordCreate): Promise<ProteusRecord> {
    const response = await this.fetch('/v1/proteus-records', {
      method: 'POST',
      body: JSON.stringify({
        primitive_type: params.primitive_type,
        record_type: params.record_type,
        data: params.data,
        visibility: params.visibility ?? 'module_only',
        status: params.status ?? 'active',
        external_refs: params.external_refs ?? [],
      }),
    })
    const data = (await response.json()) as Record<string, unknown>
    return this.mapToProteusRecord(data)
  }

  async getProteusRecord(id: string): Promise<ProteusRecord | null> {
    try {
      const response = await this.fetch(`/v1/proteus-records/${id}`)
      const data = (await response.json()) as Record<string, unknown>
      return this.mapToProteusRecord(data)
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 404) {
        return null
      }
      throw error
    }
  }

  async listProteusRecords(params?: ProteusQueryParams): Promise<ProteusRecord[]> {
    const query = new URLSearchParams()
    if (params?.primitive_type) query.set('primitive_type', params.primitive_type)
    if (params?.record_type) query.set('record_type', params.record_type)
    if (params?.limit) query.set('limit', String(params.limit))
    if (params?.offset) query.set('offset', String(params.offset))
    if (params?.orderBy) query.set('order_by', params.orderBy)
    if (params?.order) query.set('order', params.order)

    // Handle where clause by adding data.* filters
    if (params?.where) {
      for (const [key, value] of Object.entries(params.where)) {
        query.set(key, String(value))
      }
    }

    const queryString = query.toString()
    const path = queryString ? `/v1/proteus-records?${queryString}` : '/v1/proteus-records'
    const response = await this.fetch(path)
    const data = (await response.json()) as ProteusRecordsListResponse
    return (data.records ?? []).map((r) => this.mapToProteusRecord(r))
  }

  async updateProteusRecord(id: string, update: RecordUpdate): Promise<ProteusRecord> {
    const body: Record<string, unknown> = {}
    if (update.data !== undefined) body.data = update.data
    if (update.module_data !== undefined) body.module_data = update.module_data
    if (update.visibility !== undefined) body.visibility = update.visibility
    if (update.status !== undefined) body.status = update.status

    const response = await this.fetch(`/v1/proteus-records/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    })
    const data = (await response.json()) as Record<string, unknown>
    return this.mapToProteusRecord(data)
  }

  async deleteProteusRecord(id: string): Promise<void> {
    await this.fetch(`/v1/proteus-records/${id}`, { method: 'DELETE' })
  }

  // Relationship operations - HTTP fetch to Kernel API
  async createRelationship(params: RelationshipCreate): Promise<Relationship> {
    const response = await this.fetch('/v1/relationships', {
      method: 'POST',
      body: JSON.stringify({
        source_id: params.source_id,
        target_id: params.target_id,
        relationship_type: params.relationship_type,
        data: params.data,
      }),
    })
    const data = (await response.json()) as Record<string, unknown>
    return this.mapToRelationship(data)
  }

  async getRelationship(id: string): Promise<Relationship | null> {
    try {
      const response = await this.fetch(`/v1/relationships/${id}`)
      const data = (await response.json()) as Record<string, unknown>
      return this.mapToRelationship(data)
    } catch (error) {
      if ((error as { statusCode?: number }).statusCode === 404) {
        return null
      }
      throw error
    }
  }

  async listRelationships(params?: {
    record_id?: string
    source_id?: string
    target_id?: string
    relationship_type?: string
    limit?: number
    offset?: number
  }): Promise<Relationship[]> {
    const query = new URLSearchParams()
    if (params?.record_id) query.set('record_id', params.record_id)
    if (params?.source_id) query.set('source_id', params.source_id)
    if (params?.target_id) query.set('target_id', params.target_id)
    if (params?.relationship_type) query.set('relationship_type', params.relationship_type)
    if (params?.limit) query.set('limit', String(params.limit))
    if (params?.offset) query.set('offset', String(params.offset))

    const queryString = query.toString()
    const path = queryString ? `/v1/relationships?${queryString}` : '/v1/relationships'
    const response = await this.fetch(path)
    const data = (await response.json()) as RelationshipsListResponse
    return (data.relationships ?? []).map((r) => this.mapToRelationship(r))
  }

  async deleteRelationship(id: string): Promise<void> {
    await this.fetch(`/v1/relationships/${id}`, { method: 'DELETE' })
  }
}
