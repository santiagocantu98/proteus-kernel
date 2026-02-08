/**
 * RelationshipsResource - CRUD operations for Proteus relationships
 *
 * Relationships connect two records in the Proteus ecosystem. They are
 * bidirectional queryable - you can find relationships from either the
 * source or target record.
 *
 * @example
 * ```typescript
 * const proteus = createProteus({ mode: 'dev' })
 * await proteus.initialize()
 *
 * // Create a relationship
 * const employment = await proteus.relationships.create({
 *   source_id: 'rec_person_123',
 *   target_id: 'rec_org_456',
 *   relationship_type: 'works_at',
 *   data: { title: 'Engineer' }
 * })
 *
 * // Query relationships
 * const outgoing = await proteus.relationships.from('rec_person_123')
 * const incoming = await proteus.relationships.to('rec_org_456')
 * const all = await proteus.relationships.forRecord('rec_person_123')
 * ```
 */

import type { Relationship, RelationshipCreate } from '../types';
import { NotFoundError } from '../errors';

/**
 * Query options for relationship queries.
 */
export interface RelationshipQueryOptions {
  /** Filter by relationship type */
  relationship_type?: string;
  /** Maximum number of relationships to return */
  limit?: number;
  /** Number of relationships to skip */
  offset?: number;
}

/**
 * Interface for storage adapter relationship operations.
 * Implemented by DevAdapter and production adapters.
 */
export interface RelationshipStorageAdapter {
  createRelationship(params: RelationshipCreate): Promise<Relationship>;
  getRelationship(id: string): Promise<Relationship | null>;
  listRelationships(params?: {
    record_id?: string;
    source_id?: string;
    target_id?: string;
    relationship_type?: string;
    limit?: number;
    offset?: number;
  }): Promise<Relationship[]>;
  deleteRelationship(id: string): Promise<void>;
}

/**
 * RelationshipsResource - Full CRUD for Proteus relationships.
 *
 * Key behaviors:
 * - `create()`: Creates relationship, adapter auto-sets created_by_module, timestamps
 * - `get()`: Returns relationship or null
 * - `getOrThrow()`: Returns relationship or throws NotFoundError
 * - `forRecord()`: Returns all relationships where record is source OR target
 * - `from()`: Returns outgoing relationships (record is source)
 * - `to()`: Returns incoming relationships (record is target)
 * - `delete()`: Removes relationship, throws NotFoundError if not found
 */
export class RelationshipsResource {
  constructor(private adapter: RelationshipStorageAdapter) {}

  /**
   * Create a relationship between two records.
   *
   * The adapter automatically:
   * - Generates a unique ID (rel_<ulid>)
   * - Sets created_by_module from adapter's module ID
   * - Sets created_at timestamp
   *
   * @param params - Relationship creation parameters
   * @returns The created Relationship
   *
   * @example
   * ```typescript
   * const rel = await relationships.create({
   *   source_id: 'rec_person_123',
   *   target_id: 'rec_org_456',
   *   relationship_type: 'works_at',
   *   data: { title: 'Engineer' }
   * })
   * ```
   */
  async create(params: RelationshipCreate): Promise<Relationship> {
    return this.adapter.createRelationship(params);
  }

  /**
   * Get a relationship by ID.
   *
   * @param id - Relationship ID (format: rel_<ulid>)
   * @returns The Relationship or null if not found
   *
   * @example
   * ```typescript
   * const rel = await relationships.get('rel_abc123')
   * if (rel) {
   *   console.log(`${rel.source_id} -> ${rel.target_id}`)
   * }
   * ```
   */
  async get(id: string): Promise<Relationship | null> {
    return this.adapter.getRelationship(id);
  }

  /**
   * Get a relationship by ID, throwing if not found.
   *
   * @param id - Relationship ID (format: rel_<ulid>)
   * @returns The Relationship
   * @throws {NotFoundError} If relationship doesn't exist
   *
   * @example
   * ```typescript
   * try {
   *   const rel = await relationships.getOrThrow('rel_abc123')
   *   console.log(rel.relationship_type)
   * } catch (error) {
   *   if (error instanceof NotFoundError) {
   *     console.log('Relationship not found')
   *   }
   * }
   * ```
   */
  async getOrThrow(id: string): Promise<Relationship> {
    const rel = await this.get(id);
    if (!rel) {
      throw new NotFoundError(`Relationship ${id} not found`, 'relationship', id);
    }
    return rel;
  }

  /**
   * Get all relationships involving a record (as source OR target).
   *
   * @param recordId - The record ID to find relationships for
   * @param options - Optional query parameters
   * @returns Array of relationships involving the record
   *
   * @example
   * ```typescript
   * // Get all relationships for a person (both directions)
   * const rels = await relationships.forRecord('rec_person_123')
   * ```
   */
  async forRecord(
    recordId: string,
    options?: RelationshipQueryOptions
  ): Promise<Relationship[]> {
    return this.adapter.listRelationships({
      record_id: recordId,
      ...options,
    });
  }

  /**
   * Get relationships where record is the source (outgoing).
   *
   * @param recordId - The source record ID
   * @param options - Optional query parameters
   * @returns Array of outgoing relationships
   *
   * @example
   * ```typescript
   * // Get all relationships FROM a person
   * const outgoing = await relationships.from('rec_person_123')
   *
   * // Filter by relationship type
   * const employment = await relationships.from('rec_person_123', {
   *   relationship_type: 'works_at'
   * })
   * ```
   */
  async from(
    recordId: string,
    options?: RelationshipQueryOptions
  ): Promise<Relationship[]> {
    return this.adapter.listRelationships({
      source_id: recordId,
      ...options,
    });
  }

  /**
   * Get relationships where record is the target (incoming).
   *
   * @param recordId - The target record ID
   * @param options - Optional query parameters
   * @returns Array of incoming relationships
   *
   * @example
   * ```typescript
   * // Get all relationships TO an organization
   * const incoming = await relationships.to('rec_org_456')
   * ```
   */
  async to(
    recordId: string,
    options?: RelationshipQueryOptions
  ): Promise<Relationship[]> {
    return this.adapter.listRelationships({
      target_id: recordId,
      ...options,
    });
  }

  /**
   * Delete a relationship.
   *
   * @param id - Relationship ID to delete
   * @throws {NotFoundError} If relationship doesn't exist
   *
   * @example
   * ```typescript
   * await relationships.delete('rel_abc123')
   * ```
   */
  async delete(id: string): Promise<void> {
    // Check exists first to throw NotFoundError
    await this.getOrThrow(id);
    return this.adapter.deleteRelationship(id);
  }
}
