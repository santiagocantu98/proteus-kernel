-- ============================================================================
-- Migration: 003_rls_policies
-- Purpose: Enable Row Level Security (RLS) for module isolation
-- ============================================================================
--
-- This migration enables RLS on proteus_records and relationships tables,
-- enforcing module isolation: each module can only see records it created.
--
-- STANDALONE MODE APPROACH:
-- Unlike the full Kernel (which has organizations/memberships tables), standalone
-- mode uses a simpler session-based approach:
--
-- 1. Before queries, call: SELECT set_current_module('module:your-module-name')
-- 2. RLS policies check: created_by_module = current_setting('proteus.current_module')
-- 3. Module can only access records it created
--
-- CUSTOMIZATION:
-- These policies are a starting point. Developers can modify them to integrate
-- with their own authentication/authorization system (e.g., Supabase Auth,
-- Firebase Auth, custom JWT).
--
-- IDEMPOTENCY:
-- Safe to run multiple times. Uses DROP POLICY IF EXISTS before CREATE POLICY.

-- ============================================================================
-- Helper Function: Set Current Module Context
-- ============================================================================

-- This function sets a session variable identifying the current module.
-- Call this at the start of your database session or transaction.
--
-- Usage:
--   SELECT set_current_module('module:crm');
--   -- Now all queries will be filtered to module:crm's records
--
CREATE OR REPLACE FUNCTION set_current_module(module_id TEXT)
RETURNS void AS $$
BEGIN
  -- Validate module_id format
  IF module_id IS NULL OR module_id NOT LIKE 'module:%' THEN
    RAISE EXCEPTION 'Invalid module_id format. Must start with "module:"';
  END IF;

  -- Set session variable
  PERFORM set_config('proteus.current_module', module_id, false);
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION set_current_module IS
  'Sets the current module context for RLS policies. Call at session start.';

-- ============================================================================
-- Helper Function: Get Current Module Context
-- ============================================================================

-- Returns the current module ID from session settings.
-- Returns NULL if not set (which will cause RLS to deny access).
--
CREATE OR REPLACE FUNCTION get_current_module()
RETURNS TEXT AS $$
BEGIN
  RETURN current_setting('proteus.current_module', true);
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

COMMENT ON FUNCTION get_current_module IS
  'Returns the current module context set by set_current_module().';

-- ============================================================================
-- Enable RLS on Tables
-- ============================================================================

ALTER TABLE proteus_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE relationships ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- RLS Policies: proteus_records
-- ============================================================================

-- Policy: SELECT (read records)
-- Modules can only read records they created
DROP POLICY IF EXISTS select_own_records ON proteus_records;
CREATE POLICY select_own_records ON proteus_records
  FOR SELECT
  USING (created_by_module = get_current_module());

-- Policy: INSERT (create records)
-- Modules can create records, and created_by_module will be set
DROP POLICY IF EXISTS insert_records ON proteus_records;
CREATE POLICY insert_records ON proteus_records
  FOR INSERT
  WITH CHECK (created_by_module = get_current_module());

-- Policy: UPDATE (modify records)
-- Modules can only update records they created
DROP POLICY IF EXISTS update_own_records ON proteus_records;
CREATE POLICY update_own_records ON proteus_records
  FOR UPDATE
  USING (created_by_module = get_current_module())
  WITH CHECK (created_by_module = get_current_module());

-- Policy: DELETE (remove records)
-- Modules can only delete records they created
DROP POLICY IF EXISTS delete_own_records ON proteus_records;
CREATE POLICY delete_own_records ON proteus_records
  FOR DELETE
  USING (created_by_module = get_current_module());

-- ============================================================================
-- RLS Policies: relationships
-- ============================================================================

-- Policy: SELECT (read relationships)
-- Modules can only read relationships they created
DROP POLICY IF EXISTS select_own_relationships ON relationships;
CREATE POLICY select_own_relationships ON relationships
  FOR SELECT
  USING (created_by_module = get_current_module());

-- Policy: INSERT (create relationships)
-- Modules can create relationships
DROP POLICY IF EXISTS insert_relationships ON relationships;
CREATE POLICY insert_relationships ON relationships
  FOR INSERT
  WITH CHECK (created_by_module = get_current_module());

-- Policy: UPDATE (modify relationships)
-- Modules can only update relationships they created
DROP POLICY IF EXISTS update_own_relationships ON relationships;
CREATE POLICY update_own_relationships ON relationships
  FOR UPDATE
  USING (created_by_module = get_current_module())
  WITH CHECK (created_by_module = get_current_module());

-- Policy: DELETE (remove relationships)
-- Modules can only delete relationships they created
DROP POLICY IF EXISTS delete_own_relationships ON relationships;
CREATE POLICY delete_own_relationships ON relationships
  FOR DELETE
  USING (created_by_module = get_current_module());

-- ============================================================================
-- Usage Instructions
-- ============================================================================

-- To use these RLS policies in your application:
--
-- 1. Initialize your database session with the current module:
--    ```sql
--    SELECT set_current_module('module:your-module-name');
--    ```
--
-- 2. Execute your queries normally - RLS will automatically filter:
--    ```sql
--    SELECT * FROM proteus_records WHERE record_type = 'contact';
--    -- Only returns contacts created by 'module:your-module-name'
--    ```
--
-- 3. The SDK's StandaloneAdapter handles this automatically.
--
-- CUSTOMIZATION FOR YOUR AUTH SYSTEM:
--
-- If you're using Supabase Auth, Firebase Auth, or custom JWT:
--
-- Option A: Modify policies to use your auth system's user ID instead
--   Example for Supabase Auth:
--   USING (auth.uid() = organization_id)
--
-- Option B: Map your auth user to a module ID in set_current_module()
--   Example: User 'abc123' always uses 'module:user-abc123'
--
-- Option C: Disable RLS entirely and handle access control in your app:
--   ALTER TABLE proteus_records DISABLE ROW LEVEL SECURITY;
--   ALTER TABLE relationships DISABLE ROW LEVEL SECURITY;
--   (Only do this if you have app-level access control!)

-- ============================================================================
-- Testing RLS (Optional)
-- ============================================================================

-- Uncomment to test RLS policies:

-- -- Set module context
-- SELECT set_current_module('module:test');
--
-- -- Insert a test record
-- INSERT INTO proteus_records (
--   organization_id, primitive_type, record_type, data, created_by_module
-- ) VALUES (
--   gen_random_uuid(), 'entity:person', 'test_record', '{}', 'module:test'
-- );
--
-- -- Should see the record
-- SELECT COUNT(*) FROM proteus_records WHERE created_by_module = 'module:test';
--
-- -- Switch module
-- SELECT set_current_module('module:other');
--
-- -- Should NOT see the record (returns 0)
-- SELECT COUNT(*) FROM proteus_records WHERE created_by_module = 'module:test';
--
-- -- Clean up
-- SELECT set_current_module('module:test');
-- DELETE FROM proteus_records WHERE record_type = 'test_record';
