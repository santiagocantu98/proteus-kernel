import type { ProteusConfig, ProteusMode } from './types'
import type { StorageAdapter } from './adapters/storage'
import { DevAdapter } from './modes/dev'
import { StandaloneAdapter } from './modes/standalone'
import { ProteusAdapter } from './modes/proteus'
import { ToolsOnlyAdapter } from './modes/tools-only'
import { RecordsResource } from './resources/records'
import { ProteusRecordsResource } from './resources/proteus-records'
import { RelationshipsResource } from './resources/relationships'
import { AuthResource } from './resources/auth'
import { CreditsResource } from './resources/credits'
import { ConfigurationError, NotInitializedError } from './errors'
// Note: Module ID validation is performed in ProteusAdapter and ToolsOnlyAdapter constructors

/**
 * Proteus SDK client instance.
 *
 * The main entry point for interacting with Proteus. Use `createProteus()`
 * to create an instance, then call `initialize()` before using resources.
 *
 * @example
 * ```typescript
 * const proteus = createProteus({ mode: 'dev' })
 * await proteus.initialize()
 *
 * // Use resources
 * const record = await proteus.proteusRecords.create({
 *   primitive_type: 'entity:person',
 *   record_type: 'contact',
 *   data: { name: 'Jane Doe' }
 * })
 *
 * // Clean up
 * await proteus.dispose()
 * ```
 */
export class Proteus {
  private _adapter: StorageAdapter
  private _initialized = false

  readonly mode: ProteusMode

  /**
   * Legacy records resource.
   *
   * Uses the original LegacyRecord structure. For new development,
   * use `proteusRecords` which provides KERNEL_SCHEMA compliance.
   *
   * @deprecated Use `proteusRecords` for new development
   */
  readonly records: RecordsResource

  /**
   * Records resource (KERNEL_SCHEMA compliant).
   *
   * Use this API for new development. Provides full ProteusRecord
   * support with MERGE behavior, module_data namespacing, and
   * proper type classification.
   *
   * @example
   * ```typescript
   * const record = await proteus.proteusRecords.create({
   *   primitive_type: 'entity:person',
   *   record_type: 'contact',
   *   data: { name: 'Jane Doe', email: 'jane@example.com' }
   * })
   * ```
   */
  readonly proteusRecords: ProteusRecordsResource

  /**
   * Relationships resource.
   *
   * Create and query relationships between records.
   *
   * @example
   * ```typescript
   * await proteus.relationships.create({
   *   source_id: personId,
   *   target_id: companyId,
   *   relationship_type: 'works_at',
   *   data: { title: 'Engineer' }
   * })
   *
   * const employment = await proteus.relationships.forRecord(personId)
   * ```
   */
  readonly relationships: RelationshipsResource

  /**
   * Auth resource for authentication and session management.
   *
   * @example
   * ```typescript
   * await proteus.auth.authenticate({
   *   moduleId: 'module:my_app',
   *   apiKey: 'your-api-key'
   * })
   *
   * if (proteus.auth.isAuthenticated()) {
   *   const user = await proteus.auth.getUser()
   * }
   * ```
   */
  readonly auth: AuthResource

  /**
   * Credits resource for balance and transaction management.
   *
   * @example
   * ```typescript
   * const balance = await proteus.credits.getBalance()
   * if (await proteus.credits.canAfford(50)) {
   *   await performOperation()
   * }
   * ```
   */
  readonly credits: CreditsResource

  constructor(adapter: StorageAdapter, mode: ProteusMode) {
    this._adapter = adapter
    this.mode = mode
    this.records = new RecordsResource(adapter)
    this.proteusRecords = new ProteusRecordsResource(adapter)
    this.relationships = new RelationshipsResource(adapter)
    this.auth = new AuthResource(adapter)
    this.credits = new CreditsResource(adapter)
  }

  /**
   * Initialize the SDK (required before use).
   *
   * Must be called before using any resources. Safe to call multiple
   * times - subsequent calls are no-ops.
   *
   * @example
   * ```typescript
   * const proteus = createProteus({ mode: 'dev' })
   * await proteus.initialize()
   * // Now ready to use
   * ```
   */
  async initialize(): Promise<void> {
    if (this._initialized) return
    await this._adapter.initialize()
    this._initialized = true
  }

  /**
   * Dispose resources and clean up.
   *
   * Call this when done with the SDK to release resources.
   * After disposal, the instance cannot be used without
   * calling initialize() again.
   *
   * @example
   * ```typescript
   * try {
   *   await proteus.initialize()
   *   // ... use SDK
   * } finally {
   *   await proteus.dispose()
   * }
   * ```
   */
  async dispose(): Promise<void> {
    if (!this._initialized) return
    await this._adapter.dispose()
    this._initialized = false
  }

  /**
   * Check if SDK is initialized.
   *
   * @returns true if initialize() has been called, false otherwise
   *
   * @example
   * ```typescript
   * if (!proteus.isInitialized) {
   *   await proteus.initialize()
   * }
   * ```
   */
  get isInitialized(): boolean {
    return this._initialized
  }

  /**
   * Throw if not initialized.
   *
   * Use as a guard at the start of methods that require initialization.
   *
   * @throws {NotInitializedError} If SDK is not initialized
   *
   * @example
   * ```typescript
   * proteus.assertInitialized()
   * // Code here only runs if initialized
   * ```
   */
  assertInitialized(): void {
    if (!this._initialized) {
      throw new NotInitializedError()
    }
  }
}

/**
 * Create a Proteus SDK client.
 *
 * Factory function to create a Proteus instance with the specified
 * configuration. Remember to call `initialize()` before using.
 *
 * @param config - Configuration object with mode and mode-specific options
 * @returns A new Proteus client instance
 * @throws {ConfigurationError} If required configuration is missing
 *
 * @example
 * ```typescript
 * import { createProteus } from '@proteus/sdk'
 *
 * // Development mode (in-memory storage)
 * const proteus = createProteus({ mode: 'dev' })
 * await proteus.initialize()
 *
 * // Standalone mode (your own Supabase)
 * const proteus = createProteus({
 *   mode: 'standalone',
 *   supabaseUrl: 'https://xxx.supabase.co',
 *   supabaseKey: 'your-anon-key'
 * })
 *
 * // Proteus mode (connected to Kernel)
 * // Note: moduleId must match format "module:<name>" (e.g., "module:ghost")
 * const proteus = createProteus({
 *   mode: 'proteus',
 *   moduleId: 'module:ghost',
 *   apiKey: 'pk_xxx'
 * })
 *
 * // Tools-only mode (own DB, expose tools)
 * // Note: moduleId must match format "module:<name>" (e.g., "module:external_crm")
 * const proteus = createProteus({
 *   mode: 'tools_only',
 *   moduleId: 'module:external_crm',
 *   apiKey: 'pk_xxx',
 *   toolsManifest: { ... }
 * })
 * ```
 */
export function createProteus(config: ProteusConfig): Proteus {
  const adapter = createAdapter(config)
  return new Proteus(adapter, config.mode)
}

/**
 * Create the appropriate adapter based on mode
 */
function createAdapter(config: ProteusConfig): StorageAdapter {
  switch (config.mode) {
    case 'dev':
      return new DevAdapter({ dbPath: config.dbPath })

    case 'standalone':
      if (!config.supabaseUrl || !config.supabaseKey) {
        throw ConfigurationError.missingField(
          config.supabaseUrl ? 'supabaseKey' : 'supabaseUrl'
        )
      }
      return new StandaloneAdapter({
        supabaseUrl: config.supabaseUrl,
        supabaseKey: config.supabaseKey,
      })

    case 'proteus':
      if (!config.moduleId || !config.apiKey) {
        throw ConfigurationError.missingField(
          config.moduleId ? 'apiKey' : 'moduleId'
        )
      }
      return new ProteusAdapter({
        moduleId: config.moduleId,
        apiKey: config.apiKey,
        kernelUrl: config.kernelUrl,
      })

    case 'tools_only':
      if (!config.moduleId || !config.apiKey || !config.toolsManifest) {
        throw ConfigurationError.missingField(
          !config.moduleId
            ? 'moduleId'
            : !config.apiKey
              ? 'apiKey'
              : 'toolsManifest'
        )
      }
      return new ToolsOnlyAdapter({
        moduleId: config.moduleId,
        apiKey: config.apiKey,
        toolsManifest: config.toolsManifest,
      })

    default:
      throw new ConfigurationError(
        `Invalid mode: ${(config as { mode: string }).mode}`
      )
  }
}

/**
 * Create and initialize a Proteus client in one step.
 *
 * Convenience function that creates a client and calls initialize().
 * Equivalent to calling createProteus() then initialize().
 *
 * @param config - Configuration object with mode and mode-specific options
 * @returns An initialized Proteus client instance
 * @throws {ConfigurationError} If required configuration is missing
 *
 * @example
 * ```typescript
 * // One-step initialization
 * const proteus = await createAndInitialize({ mode: 'dev' })
 * // Ready to use immediately
 * const record = await proteus.proteusRecords.create({...})
 * ```
 */
export async function createAndInitialize(config: ProteusConfig): Promise<Proteus> {
  const proteus = createProteus(config)
  await proteus.initialize()
  return proteus
}
