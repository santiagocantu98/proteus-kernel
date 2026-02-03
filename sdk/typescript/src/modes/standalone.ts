import { BaseStorageAdapter } from '../adapters/storage'
import type {
  ProteusRecord,
  CreateRecordParams,
  ListRecordsParams,
  User,
  Session,
  CreditTransaction,
  TransactionParams,
} from '../types'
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

  async createRecord(params: CreateRecordParams): Promise<ProteusRecord> {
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

  async getRecord(id: string): Promise<ProteusRecord | null> {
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

  async listRecords(params?: ListRecordsParams): Promise<ProteusRecord[]> {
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

  async updateRecord(id: string, data: Partial<ProteusRecord['data']>): Promise<ProteusRecord> {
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

  private mapToRecord(data: Record<string, unknown>): ProteusRecord {
    return {
      id: data.id as string,
      type: data.record_type as string,
      data: data.data as Record<string, unknown>,
      visibility: data.visibility as string,
      createdAt: new Date(data.created_at as string),
      updatedAt: new Date(data.updated_at as string),
    }
  }
}
