/**
 * Proteus Relationship Types
 *
 * Relationships connect two records in the Proteus ecosystem.
 * They are bidirectional queryable - you can find relationships
 * from either the source or target record.
 */

/**
 * A relationship between two Proteus records.
 *
 * @example
 * ```typescript
 * const employment: Relationship = {
 *   id: 'rel_abc123',
 *   source_id: 'rec_person_123',      // The person
 *   target_id: 'rec_org_456',         // The organization
 *   relationship_type: 'works_at',
 *   data: { title: 'Engineer', start_date: '2024-01-01' },
 *   created_by_module: 'module:crm',
 *   created_at: new Date()
 * };
 * ```
 */
export interface Relationship {
  /** Unique relationship identifier (format: rel_<ulid>) */
  id: string;

  /** ID of the source record */
  source_id: string;

  /** ID of the target record */
  target_id: string;

  /** Type of relationship (e.g., 'works_at', 'has_attendee', 'owns') */
  relationship_type: string;

  /** Optional data about the relationship */
  data?: Record<string, unknown>;

  /** Module that created this relationship */
  created_by_module: string;

  /** When this relationship was created */
  created_at: Date;
}

/**
 * Parameters for creating a new relationship.
 */
export interface RelationshipCreate {
  /** ID of the source record */
  source_id: string;

  /** ID of the target record */
  target_id: string;

  /** Type of relationship */
  relationship_type: string;

  /** Optional data about the relationship */
  data?: Record<string, unknown>;
}
