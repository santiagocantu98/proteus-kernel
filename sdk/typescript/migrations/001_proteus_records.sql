-- ============================================================================
-- Migration: 001_proteus_records
-- Purpose: Create proteus_records table for standalone mode
-- ============================================================================
--
-- This migration creates the core proteus_records table that matches the
-- KERNEL_SCHEMA architecture. It stores all Proteus records with their
-- classification, data layers, provenance, and sync metadata.
--
-- STANDALONE MODE NOTE:
-- This is a simplified schema for developers using the SDK standalone.
-- The full Kernel has additional features (badges, encryption tiers, etc.)
-- that are included here as placeholders with sensible defaults.
--
-- IDEMPOTENCY:
-- Safe to run multiple times. Uses CREATE TABLE IF NOT EXISTS.

-- ============================================================================
-- Main Table
-- ============================================================================

CREATE TABLE IF NOT EXISTS proteus_records (
  -- ── Identity ──
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- ── Organization Context ──
  -- In standalone mode, developers manage organization_id themselves.
  -- No foreign key constraint - flexibility for different auth systems.
  organization_id UUID NOT NULL,

  -- ── Classification ──
  -- primitive_type: One of 7 frozen primitive types (never changes)
  -- record_type: Module-defined specialization (e.g., 'contact', 'meeting')
  primitive_type TEXT NOT NULL CHECK (
    primitive_type IN (
      'entity:person',
      'entity:organization',
      'entity:event',
      'entity:item',
      'entity:content',
      'entity:transaction',
      'entity:relationship'
    )
  ),
  record_type TEXT NOT NULL,

  -- ── Data Layers ──
  -- data: FACTS layer - shared, universal data accessible to all modules
  -- module_data: OPINIONS layer - namespaced by module ID
  --   Example: { "module:crm": {...}, "module:ai": {...} }
  data JSONB NOT NULL,
  module_data JSONB DEFAULT '{}',

  -- ── Provenance ──
  -- Tracks which modules created and modified this record.
  -- Format: 'module:<name>' (e.g., 'module:crm')
  created_by_module TEXT NOT NULL CHECK (created_by_module LIKE 'module:%'),
  modified_by_module TEXT CHECK (modified_by_module IS NULL OR modified_by_module LIKE 'module:%'),

  -- ── Lifecycle & Visibility ──
  status TEXT DEFAULT 'active' CHECK (
    status IN ('draft', 'active', 'archived', 'deleted')
  ),
  visibility TEXT DEFAULT 'module_only' CHECK (
    visibility IN ('module_only', 'brain_enabled', 'ecosystem', 'public')
  ),

  -- ── Badge System (Kernel feature - placeholder for standalone) ──
  -- badge_score: 0-100 quality score
  -- badge_level: Visual indicator (warning, bronze, silver, gold, diamond)
  badge_score INTEGER DEFAULT 0 CHECK (badge_score >= 0 AND badge_score <= 100),
  badge_level TEXT DEFAULT 'warning' CHECK (
    badge_level IN ('warning', 'bronze', 'silver', 'gold', 'diamond')
  ),

  -- ── External References ──
  -- Links to records in external systems (Salesforce, LinkedIn, etc.)
  -- Format: [{ platform, external_id, url?, synced_at? }, ...]
  external_refs JSONB DEFAULT '[]',

  -- ── Encryption & Permissions (Kernel features - placeholders) ──
  encryption_level VARCHAR(50) DEFAULT 'cloud',
  permissions JSONB DEFAULT '{}',

  -- ── Sync Status (for bi-directional sync) ──
  sync_status VARCHAR(50) DEFAULT 'synced' CHECK (
    sync_status IN ('synced', 'pending', 'error')
  ),
  last_synced_at TIMESTAMPTZ,

  -- ── Timestamps ──
  created_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT NOW() NOT NULL,
  deleted_at TIMESTAMPTZ DEFAULT NULL
);

-- ============================================================================
-- Indexes
-- ============================================================================

-- Module isolation: Most queries filter by created_by_module
CREATE INDEX IF NOT EXISTS idx_proteus_records_created_by_module
  ON proteus_records(created_by_module);

-- Organization queries
CREATE INDEX IF NOT EXISTS idx_proteus_records_organization_id
  ON proteus_records(organization_id);

-- Classification queries (find all records of a type)
CREATE INDEX IF NOT EXISTS idx_proteus_records_primitive_type
  ON proteus_records(primitive_type);

CREATE INDEX IF NOT EXISTS idx_proteus_records_record_type
  ON proteus_records(record_type);

-- Composite index for common query pattern: org + module + type
CREATE INDEX IF NOT EXISTS idx_proteus_records_org_module_type
  ON proteus_records(organization_id, created_by_module, record_type);

-- Status and visibility filters
CREATE INDEX IF NOT EXISTS idx_proteus_records_status
  ON proteus_records(status) WHERE status != 'deleted';

-- Soft-delete queries
CREATE INDEX IF NOT EXISTS idx_proteus_records_deleted_at
  ON proteus_records(deleted_at) WHERE deleted_at IS NOT NULL;

-- ============================================================================
-- Trigger: Update updated_at on modification
-- ============================================================================

CREATE OR REPLACE FUNCTION update_proteus_records_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_proteus_records_updated_at
  BEFORE UPDATE ON proteus_records
  FOR EACH ROW
  EXECUTE FUNCTION update_proteus_records_updated_at();

-- ============================================================================
-- Comments
-- ============================================================================

COMMENT ON TABLE proteus_records IS
  'Core table for all Proteus records. Matches KERNEL_SCHEMA architecture with simplified standalone mode.';

COMMENT ON COLUMN proteus_records.primitive_type IS
  'One of 7 frozen primitive types. Determines fundamental category.';

COMMENT ON COLUMN proteus_records.record_type IS
  'Module-defined specialization of primitive_type (e.g., contact, meeting, invoice).';

COMMENT ON COLUMN proteus_records.data IS
  'FACTS layer: Shared data accessible to all modules.';

COMMENT ON COLUMN proteus_records.module_data IS
  'OPINIONS layer: Module-namespaced data. Structure: { "module:id": {...} }';

COMMENT ON COLUMN proteus_records.visibility IS
  'Controls access: module_only < brain_enabled < ecosystem < public';
