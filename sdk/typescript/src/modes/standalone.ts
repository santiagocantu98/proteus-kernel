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
import { NotSupportedError } from '../errors'
import type { SupabaseClient } from '@supabase/supabase-js'

interface StandaloneConfig {
  supabaseUrl: string
  supabaseKey: string
}

/**
 * Standalone mode adapter
 * Uses developer's own Supabase instance
 */
export class StandaloneAdapter extends BaseStorageAdapter {
  private supabase: SupabaseClient | null = null
  private _moduleId = 'module:standalone'

  get moduleId(): string {
    return this._moduleId
  }

  constructor(private config: StandaloneConfig) {
    super()
  }

  protected async doInitialize(): Promise<void> {
    // Dynamically import Supabase to keep it optional
    const { createClient } = await import('@supabase/supabase-js')
    this.supabase = createClient(this.config.supabaseUrl, this.config.supabaseKey)
    console.log('[Proteus SDK] Standalone mode initialized')
  }

  protected async doDispose(): Promise<void> {
    this.supabase = null
  }

  private getClient(): SupabaseClient {
    if (!this.supabase) {
      throw new Error('Adapter not initialized. Call initialize() first.')
    }
    return this.supabase
  }

  async createRecord(params: CreateRecordParams): Promise<LegacyRecord> {
    const { data, error } = await this.getClient()
      .from('records')
      .insert({
        record_type: params.type,
        data: params.data,
        visibility: params.visibility ?? 'module_only',
      })
      .select()
      .single()

    if (error) throw error
    return this.mapToRecord(data)
  }

  async getRecord(id: string): Promise<LegacyRecord | null> {
    const { data, error } = await this.getClient()
      .from('records')
      .select()
      .eq('id', id)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null // Not found
      throw error
    }
    return this.mapToRecord(data)
  }

  async listRecords(params?: ListRecordsParams): Promise<LegacyRecord[]> {
    let query = this.getClient().from('records').select()

    if (params?.type) {
      query = query.eq('record_type', params.type)
    }

    const offset = params?.offset ?? 0
    const limit = params?.limit ?? 100

    const { data, error } = await query.range(offset, offset + limit - 1)

    if (error) throw error
    return (data ?? []).map((d) => this.mapToRecord(d))
  }

  async updateRecord(id: string, data: Partial<LegacyRecord['data']>): Promise<LegacyRecord> {
    const existing = await this.getRecord(id)
    if (!existing) throw new Error(`Record ${id} not found`)

    const { data: updated, error } = await this.getClient()
      .from('records')
      .update({
        data: { ...existing.data, ...data },
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return this.mapToRecord(updated)
  }

  async deleteRecord(id: string): Promise<void> {
    const { error } = await this.getClient().from('records').delete().eq('id', id)
    if (error) throw error
  }

  async getUser(): Promise<User | null> {
    const {
      data: { user },
    } = await this.getClient().auth.getUser()
    if (!user) return null

    return {
      id: user.id,
      email: user.email,
      displayName: user.user_metadata?.display_name,
    }
  }

  async getSession(): Promise<Session | null> {
    const {
      data: { session },
    } = await this.getClient().auth.getSession()
    if (!session) return null

    return {
      accessToken: session.access_token,
      expiresAt: new Date(session.expires_at! * 1000),
    }
  }

  async signOut(): Promise<void> {
    await this.getClient().auth.signOut()
  }

  /**
   * Module credential authentication is not supported in standalone mode.
   * Standalone mode uses Supabase's built-in auth instead.
   *
   * @throws {NotSupportedError} Always - use Supabase auth methods instead
   */
  async authenticate(_credentials: ModuleCredentials): Promise<Session> {
    throw new NotSupportedError('authenticate', 'standalone')
  }

  /**
   * Check if currently authenticated via Supabase session.
   */
  isAuthenticated(): boolean {
    // Synchronous check - returns false if we can't verify
    // For async check, use getSession() !== null
    return false
  }

  async getBalance(): Promise<number> {
    const user = await this.getUser()
    if (!user) return 0

    const { data, error } = await this.getClient()
      .from('credit_balances')
      .select('balance')
      .eq('user_id', user.id)
      .single()

    if (error || !data) return 0
    return data.balance
  }

  async getTransactions(params?: TransactionParams): Promise<CreditTransaction[]> {
    const user = await this.getUser()
    if (!user) return []

    const offset = params?.offset ?? 0
    const limit = params?.limit ?? 100

    const { data, error } = await this.getClient()
      .from('credit_transactions')
      .select()
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .range(offset, offset + limit - 1)

    if (error) return []
    return (data ?? []).map((tx) => ({
      id: tx.id,
      amount: tx.amount,
      type: tx.type,
      description: tx.description,
      createdAt: new Date(tx.created_at),
    }))
  }

  private mapToRecord(data: Record<string, unknown>): LegacyRecord {
    return {
      id: data.id as string,
      type: data.record_type as string,
      data: data.data as Record<string, unknown>,
      visibility: data.visibility as string,
      createdAt: new Date(data.created_at as string),
      updatedAt: new Date(data.updated_at as string),
    }
  }

  // ProteusRecord operations
  /**
   * Create a new ProteusRecord in standalone mode.
   *
   * Sets module context via set_current_module RPC, generates rec_ ID,
   * and persists to proteus_records table in developer's Supabase instance.
   */
  async createProteusRecord(params: RecordCreate): Promise<ProteusRecord> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    // Generate unique record ID
    const id = `rec_${crypto.randomUUID().replace(/-/g, '').slice(0, 26)}`

    const now = new Date().toISOString()

    const { data, error } = await this.getClient()
      .from('proteus_records')
      .insert({
        id,
        organization_id: 'org_standalone',
        primitive_type: params.primitive_type,
        record_type: params.record_type,
        data: params.data,
        module_data: {},
        created_by_module: this.moduleId,
        modified_by_module: null,
        external_refs: params.external_refs ?? [],
        visibility: params.visibility ?? 'module_only',
        status: params.status ?? 'active',
        created_at: now,
        modified_at: now,
      })
      .select()
      .single()

    if (error) throw error
    return this.mapToProteusRecord(data)
  }

  /**
   * Get a ProteusRecord by ID.
   *
   * Returns null for non-existent records (not throw).
   */
  async getProteusRecord(id: string): Promise<ProteusRecord | null> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    const { data, error } = await this.getClient()
      .from('proteus_records')
      .select()
      .eq('id', id)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null // Not found
      throw error
    }

    return this.mapToProteusRecord(data)
  }

  /**
   * Map database row to ProteusRecord with Date objects for timestamps.
   */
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

  /**
   * List ProteusRecords with filtering, sorting, and pagination.
   *
   * Supports primitive_type, record_type, where clause (JSONB filtering),
   * orderBy/order (sorting), and limit/offset (pagination).
   */
  async listProteusRecords(params?: ProteusQueryParams): Promise<ProteusRecord[]> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    let query = this.getClient().from('proteus_records').select()

    // Filter by primitive_type
    if (params?.primitive_type) {
      query = query.eq('primitive_type', params.primitive_type)
    }

    // Filter by record_type
    if (params?.record_type) {
      query = query.eq('record_type', params.record_type)
    }

    // Filter by data fields (where clause)
    if (params?.where) {
      for (const [key, value] of Object.entries(params.where)) {
        // Handle dot notation for JSONB fields
        // 'data.status' -> filter on data->>status
        if (key.startsWith('data.')) {
          const field = key.substring(5) // Remove 'data.' prefix
          query = query.filter(`data->>${field}`, 'eq', value)
        } else {
          // Non-nested field
          query = query.eq(key, value)
        }
      }
    }

    // Apply sorting
    if (params?.orderBy) {
      const orderBy = params.orderBy
      const ascending = params.order !== 'desc'

      // Handle dot notation for sorting on JSONB fields
      if (orderBy.startsWith('data.')) {
        const field = orderBy.substring(5) // Remove 'data.' prefix
        // Use JSONB path for sorting
        query = query.order(`data->${field}`, { ascending })
      } else {
        query = query.order(orderBy, { ascending })
      }
    }

    // Apply pagination
    const offset = params?.offset ?? 0
    const limit = params?.limit ?? 100
    query = query.range(offset, offset + limit - 1)

    const { data, error } = await query

    if (error) throw error
    return (data ?? []).map((d) => this.mapToProteusRecord(d))
  }

  /**
   * Update a ProteusRecord with MERGE behavior.
   *
   * MERGE behavior:
   * - `data`: New fields merged with existing data
   * - `module_data`: Merged into this module's namespace
   * - Other fields (visibility, status) replaced if provided
   */
  async updateProteusRecord(id: string, update: RecordUpdate): Promise<ProteusRecord> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    // Fetch existing record to enable MERGE behavior
    const existing = await this.getProteusRecord(id)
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

    const { data, error } = await this.getClient()
      .from('proteus_records')
      .update({
        data: mergedData,
        module_data: mergedModuleData,
        visibility: update.visibility ?? existing.visibility,
        status: update.status ?? existing.status,
        modified_by_module: this.moduleId,
        modified_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single()

    if (error) throw error
    return this.mapToProteusRecord(data)
  }

  /**
   * Delete a ProteusRecord (soft delete).
   *
   * Sets status to 'deleted' rather than removing the record from the database.
   */
  async deleteProteusRecord(id: string): Promise<void> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    const { error } = await this.getClient()
      .from('proteus_records')
      .update({
        status: 'deleted',
        modified_by_module: this.moduleId,
        modified_at: new Date().toISOString(),
      })
      .eq('id', id)

    if (error) throw error
  }

  // Relationship operations
  /**
   * Create a relationship between two records in standalone mode.
   *
   * Sets module context via set_current_module RPC, generates rel_ ID,
   * and persists to relationships table in developer's Supabase instance.
   */
  async createRelationship(params: RelationshipCreate): Promise<Relationship> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    // Generate unique relationship ID
    const id = `rel_${crypto.randomUUID().replace(/-/g, '').slice(0, 26)}`

    const { data, error } = await this.getClient()
      .from('relationships')
      .insert({
        id,
        source_id: params.source_id,
        target_id: params.target_id,
        relationship_type: params.relationship_type,
        data: params.data ?? null,
        created_by_module: this.moduleId,
      })
      .select()
      .single()

    if (error) throw error
    return this.mapToRelationship(data)
  }

  /**
   * Get a relationship by ID.
   *
   * Returns null for non-existent relationships (not throw).
   */
  async getRelationship(id: string): Promise<Relationship | null> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    const { data, error } = await this.getClient()
      .from('relationships')
      .select()
      .eq('id', id)
      .single()

    if (error) {
      if (error.code === 'PGRST116') return null // Not found
      throw error
    }

    return this.mapToRelationship(data)
  }

  /**
   * Map database row to Relationship with Date object for created_at.
   */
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

  /**
   * List relationships with filtering and pagination.
   *
   * Supports filtering by record_id (either direction), source_id, target_id,
   * relationship_type, and pagination with limit/offset.
   */
  async listRelationships(params?: {
    record_id?: string
    source_id?: string
    target_id?: string
    relationship_type?: string
    limit?: number
    offset?: number
  }): Promise<Relationship[]> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    let query = this.getClient().from('relationships').select()

    // Filter by record_id (either source OR target)
    if (params?.record_id) {
      query = query.or(`source_id.eq.${params.record_id},target_id.eq.${params.record_id}`)
    }

    // Filter by source_id
    if (params?.source_id) {
      query = query.eq('source_id', params.source_id)
    }

    // Filter by target_id
    if (params?.target_id) {
      query = query.eq('target_id', params.target_id)
    }

    // Filter by relationship_type
    if (params?.relationship_type) {
      query = query.eq('relationship_type', params.relationship_type)
    }

    // Apply pagination
    const offset = params?.offset ?? 0
    const limit = params?.limit ?? 100
    query = query.range(offset, offset + limit - 1)

    const { data, error } = await query

    if (error) throw error
    return (data ?? []).map((d) => this.mapToRelationship(d))
  }

  /**
   * Delete a relationship (hard delete).
   *
   * Unlike ProteusRecords which use soft delete, relationships are permanently
   * removed from the database. CASCADE foreign keys handle cleanup.
   */
  async deleteRelationship(id: string): Promise<void> {
    // Set module context for RLS
    await this.getClient().rpc('set_current_module', { module_id: this.moduleId })

    const { error } = await this.getClient()
      .from('relationships')
      .delete()
      .eq('id', id)

    if (error) throw error
  }
}
