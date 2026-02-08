-- ============================================================================
-- Migration: 002_relationships
-- Purpose: Create relationships table for connecting Proteus records
-- ============================================================================
--
-- This migration creates the relationships table that connects two Proteus
-- records. Relationships are bidirectional queryable - you can find
-- relationships FROM a record or TO a record.
--
-- EXAMPLES:
-- - person "works_at" organization
-- - event "has_attendee" person
-- - organization "owns" item
-- - person "created" content
--
-- IDEMPOTENCY:
-- Safe to run multiple times. Uses CREATE TABLE IF NOT EXISTS.

-- ============================================================================
-- Main Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS relationships (
  -- ── Identity ──
  -- SDK uses simple id field (KERNEL uses composite key for performance)
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- ── Record References ──
  -- Both records must exist in proteus_records.
  -- CASCADE deletion: if either record is deleted, relationship is too.
  source_id UUID NOT NULL REFERENCES proteus_records(id) ON DELETE CASCADE,
  target_id UUID NOT NULL REFERENCES proteus_records(id) ON DELETE CASCADE,

  -- ── Relationship Type ──
  -- Module-defined relationship type (e.g., 'works_at', 'has_attendee', 'owns')
  -- No enum constraint - modules define their own types
  relationship_type TEXT NOT NULL,

  -- ── Relationship Data ──
  -- Optional metadata about the relationship
  -- Example: { "title": "Engineer", "start_date": "2024-01-01" } for works_at
  data JSONB DEFAULT '{}',

  -- ── Provenance ──
  -- Tracks which module created this relationship
  created_by_module TEXT NOT NULL CHECK (created_by_module LIKE 'module:%'),

  -- ── Timestamps ──
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,

  -- ── Uniqueness Constraint ──
  -- Prevent duplicate relationships between the same records
  -- Example: Can't have person works_at organization twice
  CONSTRAINT unique_relationship UNIQUE (source_id, target_id, relationship_type)
);

-- ============================================================================
-- Indexes
-- ============================================================================

-- Query relationships FROM a record (most common pattern)
CREATE INDEX IF NOT EXISTS idx_relationships_source_id
  ON relationships(source_id);

-- Query relationships TO a record (reverse lookup)
CREATE INDEX IF NOT EXISTS idx_relationships_target_id
  ON relationships(target_id);

-- Filter by relationship type
CREATE INDEX IF NOT EXISTS idx_relationships_type
  ON relationships(relationship_type);

-- Module isolation queries
CREATE INDEX IF NOT EXISTS idx_relationships_created_by_module
  ON relationships(created_by_module);

-- Composite index for common query: source + type
CREATE INDEX IF NOT EXISTS idx_relationships_source_type
  ON relationships(source_id, relationship_type);

-- Composite index for reverse query: target + type
CREATE INDEX IF NOT EXISTS idx_relationships_target_type
  ON relationships(target_id, relationship_type);

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE relationships IS
  'Connects two proteus_records. Bidirectional queryable via source_id and target_id.';

COMMENT ON COLUMN relationships.source_id IS
  'The record this relationship originates FROM.';

COMMENT ON COLUMN relationships.target_id IS
  'The record this relationship points TO.';

COMMENT ON COLUMN relationships.relationship_type IS
  'Module-defined type (e.g., works_at, has_attendee, owns, created).';

COMMENT ON COLUMN relationships.data IS
  'Optional metadata about the relationship (e.g., role, start_date).';

COMMENT ON CONSTRAINT unique_relationship ON relationships IS
  'Prevents duplicate relationships. Same source + target + type can only exist once.';
