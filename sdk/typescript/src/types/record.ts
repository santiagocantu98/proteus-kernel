/**
 * Proteus Record Types
 *
 * This module defines the core data structures for Proteus records,
 * matching the KERNEL_SCHEMA architecture. All data in Proteus flows
 * through these record types.
 */

import type { PrimitiveType } from './primitives';

/**
 * Visibility levels for Proteus records.
 *
 * Controls who can access and interact with a record:
 * - `module_only`: Only the creating module can access
 * - `brain_enabled`: ProteusBrain can read for AI context
 * - `ecosystem`: Other modules can discover and read
 * - `public`: Visible to end users in their data views
 */
export type Visibility = 'module_only' | 'brain_enabled' | 'ecosystem' | 'public';

/**
 * Status values for Proteus records.
 *
 * Represents the lifecycle state of a record:
 * - `draft`: Work in progress, not finalized
 * - `active`: Normal operational state
 * - `archived`: Retained but hidden from normal views
 * - `deleted`: Soft-deleted, pending permanent removal
 */
export type Status = 'draft' | 'active' | 'archived' | 'deleted';

/**
 * External reference linking a Proteus record to external systems.
 *
 * Used for bi-directional sync with platforms like Salesforce, LinkedIn,
 * Google Calendar, etc.
 *
 * @example
 * ```typescript
 * const ref: ExternalRef = {
 *   platform: 'salesforce',
 *   external_id: '003xx000004TmiGAAS',
 *   url: 'https://yourorg.salesforce.com/003xx000004TmiGAAS',
 *   synced_at: new Date()
 * };
 * ```
 */
export interface ExternalRef {
  /** Platform identifier (e.g., 'linkedin', 'salesforce', 'google_calendar') */
  platform: string;
  /** ID of the record in the external system */
  external_id: string;
  /** Optional URL to view the record in the external system */
  url?: string;
  /** When this reference was last synced */
  synced_at?: Date;
}

/**
 * The core Proteus record interface matching KERNEL_SCHEMA.
 *
 * ProteusRecord is the fundamental data unit in the platform. It combines:
 * - Classification (primitive_type + record_type)
 * - Data layers (shared facts vs module-specific opinions)
 * - Provenance (who created/modified)
 * - Sync (links to external systems)
 * - Visibility and status
 *
 * @example
 * ```typescript
 * const contact: ProteusRecord = {
 *   id: 'rec_abc123',
 *   organization_id: 'org_xyz789',
 *   primitive_type: 'entity:person',
 *   record_type: 'contact',
 *   data: {
 *     first_name: 'Jane',
 *     last_name: 'Doe',
 *     email: 'jane@example.com'
 *   },
 *   module_data: {
 *     'module:crm': { lead_score: 85 },
 *     'module:email_tracker': { last_opened: '2024-01-15' }
 *   },
 *   created_by_module: 'module:crm',
 *   modified_by_module: 'module:email_tracker',
 *   external_refs: [],
 *   visibility: 'ecosystem',
 *   status: 'active',
 *   created_at: new Date('2024-01-01'),
 *   modified_at: new Date('2024-01-15')
 * };
 * ```
 */
export interface ProteusRecord {
  /** Unique record identifier (format: rec_<ulid>) */
  id: string;

  /** Organization this record belongs to */
  organization_id: string;

  // ── Classification ──────────────────────────────────────────

  /**
   * One of 7 frozen primitive types.
   * Determines the fundamental category of this record.
   */
  primitive_type: PrimitiveType;

  /**
   * Module-defined record type.
   * Specializes the primitive_type (e.g., 'contact', 'meeting', 'invoice').
   */
  record_type: string;

  // ── Data Layers ─────────────────────────────────────────────

  /**
   * FACTS layer: Shared, universal data.
   * Any module can read this data. Updates merge with existing data.
   */
  data: Record<string, unknown>;

  /**
   * OPINIONS layer: Module-specific data, namespaced by module ID.
   * Each module's data is isolated: { 'module:crm': {...}, 'module:ai': {...} }
   */
  module_data: Record<string, Record<string, unknown>>;

  // ── Provenance ──────────────────────────────────────────────

  /** Module that created this record (format: module:<name>) */
  created_by_module: string;

  /** Module that last modified this record, or null if never modified */
  modified_by_module: string | null;

  // ── Sync ────────────────────────────────────────────────────

  /** Links to this record in external systems */
  external_refs: ExternalRef[];

  // ── Visibility & Status ─────────────────────────────────────

  /** Who can access this record */
  visibility: Visibility;

  /** Lifecycle state of this record */
  status: Status;

  // ── Timestamps ──────────────────────────────────────────────

  /** When this record was created */
  created_at: Date;

  /** When this record was last modified */
  modified_at: Date;
}

/**
 * Parameters for creating a new Proteus record.
 *
 * Minimal required fields for record creation. The SDK and Kernel
 * will populate id, organization_id, timestamps, and provenance.
 *
 * @example
 * ```typescript
 * const createParams: RecordCreate = {
 *   primitive_type: 'entity:person',
 *   record_type: 'contact',
 *   data: {
 *     first_name: 'John',
 *     last_name: 'Smith',
 *     email: 'john@example.com'
 *   },
 *   visibility: 'ecosystem'
 * };
 *
 * const record = await proteus.records.create(createParams);
 * ```
 */
export interface RecordCreate {
  /** One of 7 frozen primitive types */
  primitive_type: PrimitiveType;

  /** Module-defined record type */
  record_type: string;

  /** Initial data for the record */
  data: Record<string, unknown>;

  /** Visibility level (defaults to 'module_only' if not specified) */
  visibility?: Visibility;

  /** Initial status (defaults to 'active' if not specified) */
  status?: Status;

  /** Optional external references to link on creation */
  external_refs?: ExternalRef[];
}

/**
 * Parameters for updating an existing Proteus record.
 *
 * All fields are optional. Provided fields are merged with existing data:
 * - `data`: Merged with existing `data` object
 * - `module_data`: Merged into the calling module's namespace
 *
 * @example
 * ```typescript
 * const update: RecordUpdate = {
 *   data: { email: 'new-email@example.com' },  // Merged with existing
 *   module_data: { lead_score: 90 },           // Goes into module's namespace
 *   status: 'archived'
 * };
 *
 * const updated = await proteus.records.update('rec_abc123', update);
 * ```
 */
export interface RecordUpdate {
  /** Data to merge with existing record data */
  data?: Record<string, unknown>;

  /** Module-specific data to merge into calling module's namespace */
  module_data?: Record<string, unknown>;

  /** New visibility level */
  visibility?: Visibility;

  /** New status */
  status?: Status;
}
