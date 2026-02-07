/**
 * Proteus SDK Types
 *
 * This module exports all type definitions for the Proteus SDK.
 * The type system is organized into:
 *
 * - **Primitives**: The 7 frozen primitive types (entity:person, etc.)
 * - **Record**: ProteusRecord interface and related types
 * - **Validation**: Module ID validation utilities
 * - **Config**: SDK configuration types for different modes
 * - **Resources**: Interfaces for SDK resources (records, auth, credits)
 */

// ============================================================
// New Type System (KERNEL_SCHEMA compliant)
// ============================================================

/**
 * Re-export primitive types
 */
export { PRIMITIVE_TYPES } from './primitives';
export type { PrimitiveType } from './primitives';

/**
 * Re-export record types (KERNEL_SCHEMA compliant)
 *
 * Note: ProteusRecord is the canonical KERNEL_SCHEMA type.
 * For internal adapter use, see LegacyRecord below.
 */
export type {
  ProteusRecord,
  Visibility,
  Status,
  ExternalRef,
  RecordCreate,
  RecordUpdate,
} from './record';

/**
 * Re-export relationship types
 */
export type { Relationship, RelationshipCreate } from './relationship';

/**
 * Re-export validation utilities
 */
export {
  MODULE_ID_REGEX,
  isValidModuleId,
  validateModuleId,
} from './validation';

// ============================================================
// Legacy Record Type (for adapter compatibility)
// ============================================================

/**
 * Legacy record type used by mode adapters.
 *
 * This is a simplified record structure used internally by adapters
 * during the transition to the full KERNEL_SCHEMA ProteusRecord.
 *
 * @internal - Use ProteusRecord for public API
 */
export interface LegacyRecord {
  id: string;
  type: string;
  data: Record<string, unknown>;
  visibility: string;
  createdAt: Date;
  updatedAt: Date;
}

// ============================================================
// SDK Configuration Types
// ============================================================

/**
 * SDK operation modes
 */
export type ProteusMode = 'dev' | 'standalone' | 'proteus' | 'tools_only';

/**
 * Base configuration shared by all modes
 */
interface BaseConfig {
  mode: ProteusMode;
}

/**
 * Development mode - local SQLite storage
 */
interface DevConfig extends BaseConfig {
  mode: 'dev';
  dbPath?: string;
}

/**
 * Standalone mode - your own Supabase instance
 */
interface StandaloneConfig extends BaseConfig {
  mode: 'standalone';
  supabaseUrl: string;
  supabaseKey: string;
}

/**
 * Proteus mode - connected to Proteus Kernel
 */
interface ProteusKernelConfig extends BaseConfig {
  mode: 'proteus';
  moduleId: string;
  apiKey: string;
  kernelUrl?: string;
}

/**
 * Tools-only mode - own DB but expose tools to ProteusBrain
 */
interface ToolsOnlyConfig extends BaseConfig {
  mode: 'tools_only';
  moduleId: string;
  apiKey: string;
  toolsManifest: Record<string, ToolDefinition>;
}

/**
 * Tool definition for tools_only mode
 */
export interface ToolDefinition {
  description: string;
  parameters: Record<string, ParameterDefinition>;
  handler: (...args: unknown[]) => Promise<unknown>;
}

export interface ParameterDefinition {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description: string;
  required?: boolean;
}

/**
 * Union of all config types
 */
export type ProteusConfig = DevConfig | StandaloneConfig | ProteusKernelConfig | ToolsOnlyConfig;

// ============================================================
// SDK Resource Interfaces
// ============================================================

// Import types for resource interfaces
import type { ProteusRecord, RecordCreate, RecordUpdate, Visibility } from './record';

/**
 * Proteus client interface
 */
export interface ProteusClient {
  readonly mode: ProteusMode;
  readonly records: RecordsResource;
  readonly auth: AuthResource;
  readonly credits: CreditsResource;
}

/**
 * Records resource interface
 *
 * Provides CRUD operations for Proteus records.
 */
export interface RecordsResource {
  /**
   * Create a new record
   */
  create(params: RecordCreate): Promise<ProteusRecord>;

  /**
   * Get a record by ID
   */
  get(id: string): Promise<ProteusRecord | null>;

  /**
   * List records with optional filtering
   */
  list(params?: ListRecordsParams): Promise<ProteusRecord[]>;

  /**
   * Update an existing record
   */
  update(id: string, params: RecordUpdate): Promise<ProteusRecord>;

  /**
   * Delete a record (soft delete)
   */
  delete(id: string): Promise<void>;
}

/**
 * @deprecated Use RecordCreate from './record' instead.
 * This interface is maintained for backwards compatibility.
 */
export interface CreateRecordParams {
  type: string;
  data: Record<string, unknown>;
  visibility?: Visibility;
}

export interface ListRecordsParams {
  /** Filter by record_type */
  type?: string;
  /** Maximum number of records to return */
  limit?: number;
  /** Number of records to skip */
  offset?: number;
}

/**
 * Auth resource interface
 */
export interface AuthResource {
  getUser(): Promise<User | null>;
  getSession(): Promise<Session | null>;
  signOut(): Promise<void>;
}

export interface User {
  id: string;
  email?: string;
  displayName?: string;
}

export interface Session {
  accessToken: string;
  expiresAt: Date;
}

/**
 * Module credentials for authentication
 * Used by modules to authenticate with the Kernel
 */
export interface ModuleCredentials {
  /** Module ID in format 'module:<name>' */
  moduleId: string;
  /** API key for the module */
  apiKey: string;
}

/**
 * Credits resource interface
 */
export interface CreditsResource {
  getBalance(): Promise<number>;
  getTransactions(params?: TransactionParams): Promise<CreditTransaction[]>;
}

export interface TransactionParams {
  limit?: number;
  offset?: number;
}

export interface CreditTransaction {
  id: string;
  amount: number;
  type: 'credit' | 'debit';
  description: string;
  createdAt: Date;
}
