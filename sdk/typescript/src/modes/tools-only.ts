import { BaseStorageAdapter } from '../adapters/storage'
import type {
  LegacyRecord,
  CreateRecordParams,
  ListRecordsParams,
  User,
  Session,
  CreditTransaction,
  TransactionParams,
  ToolDefinition,
  ProteusRecord,
  RecordCreate,
  RecordUpdate,
  Relationship,
  RelationshipCreate,
  ModuleCredentials,
} from '../types'
import type { ProteusQueryParams } from '../resources/proteus-records'
import { validateModuleId } from '../types/validation'
import { NotSupportedError } from '../errors'

interface ToolsOnlyConfig {
  moduleId: string
  apiKey: string
  toolsManifest: Record<string, ToolDefinition>
}

/**
 * Tools-only mode adapter
 * Own database + expose tools to ProteusBrain
 * Records operations are not supported - use your own storage
 *
 * Validates module ID format on construction. Module IDs must match
 * the pattern `module:<lowercase_alphanumeric_underscore>`.
 *
 * @throws {ValidationError} If module ID format is invalid
 */
export class ToolsOnlyAdapter extends BaseStorageAdapter {
  private _moduleId: string
  private apiKey: string
  private toolsManifest: Record<string, ToolDefinition>
  private registered = false

  get moduleId(): string {
    return this._moduleId
  }

  constructor(config: ToolsOnlyConfig) {
    super()

    // Validate module ID format during construction
    validateModuleId(config.moduleId)

    this._moduleId = config.moduleId
    this.apiKey = config.apiKey
    this.toolsManifest = config.toolsManifest
  }

  protected async doInitialize(): Promise<void> {
    // Register tools with ProteusBrain
    await this.registerTools()
    console.log('[Proteus SDK] Tools-only mode initialized')
  }

  protected async doDispose(): Promise<void> {
    if (this.registered) {
      await this.unregisterTools()
    }
  }

  private async registerTools(): Promise<void> {
    const manifest = Object.entries(this.toolsManifest).map(
      ([name, def]) => ({
        name,
        description: def.description,
        parameters: def.parameters,
      })
    )

    const response = await fetch('https://api.proteus-os.com/v1/tools/register', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Module-Id': this.moduleId,
        'X-Api-Key': this.apiKey,
      },
      body: JSON.stringify({ tools: manifest }),
    })

    if (!response.ok) {
      throw new Error(`Failed to register tools: ${response.statusText}`)
    }

    this.registered = true
    console.log(`[Proteus SDK] Registered ${manifest.length} tools`)
  }

  private async unregisterTools(): Promise<void> {
    await fetch('https://api.proteus-os.com/v1/tools/unregister', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Module-Id': this.moduleId,
        'X-Api-Key': this.apiKey,
      },
    })
    this.registered = false
  }

  /**
   * Execute a tool (called by ProteusBrain)
   */
  async executeTool(
    name: string,
    args: Record<string, unknown>
  ): Promise<unknown> {
    const tool = this.toolsManifest[name]
    if (!tool) {
      throw new Error(`Tool not found: ${name}`)
    }
    return tool.handler(args)
  }

  // Records are not supported in tools_only mode
  async createRecord(_params: CreateRecordParams): Promise<LegacyRecord> {
    throw new NotSupportedError('createRecord', 'tools_only')
  }

  async getRecord(_id: string): Promise<LegacyRecord | null> {
    throw new NotSupportedError('getRecord', 'tools_only')
  }

  async listRecords(_params?: ListRecordsParams): Promise<LegacyRecord[]> {
    throw new NotSupportedError('listRecords', 'tools_only')
  }

  async updateRecord(
    _id: string,
    _data: Partial<LegacyRecord['data']>
  ): Promise<LegacyRecord> {
    throw new NotSupportedError('updateRecord', 'tools_only')
  }

  async deleteRecord(_id: string): Promise<void> {
    throw new NotSupportedError('deleteRecord', 'tools_only')
  }

  // Auth is not managed by SDK in tools_only mode
  async getUser(): Promise<User | null> {
    return null
  }

  async getSession(): Promise<Session | null> {
    return null
  }

  async signOut(): Promise<void> {
    // No-op
  }

  /**
   * Module credential authentication is not supported in tools_only mode.
   * Tools-only mode manages its own auth via the tools registration API.
   *
   * @throws {NotSupportedError} Always - tools_only mode uses different auth
   */
  async authenticate(_credentials: ModuleCredentials): Promise<Session> {
    throw new NotSupportedError('authenticate', 'tools_only')
  }

  /**
   * Check if currently authenticated.
   * Tools-only mode doesn't track auth state via this method.
   */
  isAuthenticated(): boolean {
    return false
  }

  // Credits are not managed by SDK in tools_only mode
  async getBalance(): Promise<number> {
    return 0
  }

  async getTransactions(_params?: TransactionParams): Promise<CreditTransaction[]> {
    return []
  }

  // ProteusRecord operations - not supported in tools_only mode
  async createProteusRecord(_params: RecordCreate): Promise<ProteusRecord> {
    throw new NotSupportedError('createProteusRecord', 'tools_only')
  }

  async getProteusRecord(_id: string): Promise<ProteusRecord | null> {
    throw new NotSupportedError('getProteusRecord', 'tools_only')
  }

  async listProteusRecords(_params?: ProteusQueryParams): Promise<ProteusRecord[]> {
    throw new NotSupportedError('listProteusRecords', 'tools_only')
  }

  async updateProteusRecord(_id: string, _update: RecordUpdate): Promise<ProteusRecord> {
    throw new NotSupportedError('updateProteusRecord', 'tools_only')
  }

  async deleteProteusRecord(_id: string): Promise<void> {
    throw new NotSupportedError('deleteProteusRecord', 'tools_only')
  }

  // Relationship operations - not supported in tools_only mode
  async createRelationship(_params: RelationshipCreate): Promise<Relationship> {
    throw new NotSupportedError('createRelationship', 'tools_only')
  }

  async getRelationship(_id: string): Promise<Relationship | null> {
    throw new NotSupportedError('getRelationship', 'tools_only')
  }

  async listRelationships(_params?: {
    record_id?: string
    source_id?: string
    target_id?: string
    relationship_type?: string
    limit?: number
    offset?: number
  }): Promise<Relationship[]> {
    throw new NotSupportedError('listRelationships', 'tools_only')
  }

  async deleteRelationship(_id: string): Promise<void> {
    throw new NotSupportedError('deleteRelationship', 'tools_only')
  }
}
