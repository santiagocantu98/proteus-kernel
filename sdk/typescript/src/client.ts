import type { ProteusConfig, ProteusClient } from './types'

/**
 * Create a Proteus SDK client
 *
 * @example
 * ```typescript
 * import { createProteus } from '@proteus/sdk'
 *
 * // Development mode (local SQLite)
 * const proteus = createProteus({ mode: 'dev' })
 *
 * // Standalone mode (your own Supabase)
 * const proteus = createProteus({
 *   mode: 'standalone',
 *   supabaseUrl: 'https://xxx.supabase.co',
 *   supabaseKey: 'your-anon-key'
 * })
 *
 * // Proteus mode (connected to Kernel)
 * const proteus = createProteus({
 *   mode: 'proteus',
 *   moduleId: 'ghost',
 *   apiKey: 'pk_xxx'
 * })
 *
 * // Tools-only mode (own DB, expose tools)
 * const proteus = createProteus({
 *   mode: 'tools_only',
 *   moduleId: 'external-crm',
 *   apiKey: 'pk_xxx',
 *   toolsManifest: { ... }
 * })
 * ```
 */
export function createProteus(_config: ProteusConfig): ProteusClient {
  // TODO: Implement in 10-PLAN
  throw new Error('Not implemented')
}
