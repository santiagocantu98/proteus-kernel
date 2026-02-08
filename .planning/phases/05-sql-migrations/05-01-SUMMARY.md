---
phase: 05-sql-migrations
plan: 01
subsystem: database
tags: [sql, postgresql, supabase, rls, migrations, standalone]

# Dependency graph
requires:
  - phase: 02-core-data-operations
    provides: ProteusRecord and Relationship TypeScript types
provides:
  - SQL migrations for proteus_records table with all 7 primitive types
  - SQL migrations for relationships table with bidirectional foreign keys
  - RLS policies enforcing module isolation in standalone mode
  - Helper functions for session-based module context
affects: [06-standalone-adapter, standalone-mode, database-setup]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Session-based module isolation using set_current_module()
    - RLS policies for multi-tenant module separation
    - Idempotent migrations with IF NOT EXISTS/IF EXISTS/OR REPLACE

key-files:
  created:
    - sdk/typescript/migrations/001_proteus_records.sql
    - sdk/typescript/migrations/002_relationships.sql
    - sdk/typescript/migrations/003_rls_policies.sql
  modified: []

key-decisions:
  - "Use session variables (proteus.current_module) for RLS context instead of Supabase Auth"
  - "Simplified schema for standalone mode (no organizations/memberships tables)"
  - "Include KERNEL_SCHEMA extensions (badges, encryption, sync) as placeholders with defaults"
  - "SDK uses simple id field for relationships (KERNEL uses composite key)"

patterns-established:
  - "Migration numbering: 001_, 002_, 003_ prefix for ordering"
  - "Idempotency: All CREATE statements use IF NOT EXISTS or DROP IF EXISTS"
  - "Comprehensive comments explaining purpose, structure, and usage"
  - "Module isolation: created_by_module is the primary access control field"

# Metrics
duration: 2min
completed: 2026-02-08
---

# Phase 5 Plan 1: SQL Migrations Summary

**Three idempotent SQL migrations creating proteus_records and relationships tables with RLS-enforced module isolation for standalone Supabase instances**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-08T21:43:54Z
- **Completed:** 2026-02-08T21:46:16Z
- **Tasks:** 3
- **Files created:** 3

## Accomplishments

- proteus_records table with all 7 frozen primitive types, FACTS/OPINIONS data layers, and KERNEL_SCHEMA extensions
- relationships table with CASCADE foreign keys, bidirectional indexes, and uniqueness constraints
- RLS policies enabling module isolation via session-based module context (set_current_module)
- Comprehensive inline documentation for standalone developers

## Task Commits

Each task was committed atomically:

1. **Task 1: Create proteus_records table migration** - `df3d978` (feat)
2. **Task 2: Create relationships table migration** - `20cecf9` (feat)
3. **Task 3: Create RLS policies migration** - `27681be` (feat)

## Files Created/Modified

- `sdk/typescript/migrations/001_proteus_records.sql` - Core table with 18 columns including primitive_type, data/module_data layers, provenance, badges, external_refs, and 8 indexes
- `sdk/typescript/migrations/002_relationships.sql` - Relationships table with CASCADE FKs, unique constraint, and 6 bidirectional indexes
- `sdk/typescript/migrations/003_rls_policies.sql` - RLS policies for both tables, helper functions for module context, usage documentation

## Decisions Made

**Session-based module context:** Use `set_current_module('module:name')` session variable instead of Supabase Auth user ID. This provides flexibility for developers to integrate with any auth system.

**Simplified organization handling:** No foreign keys to organizations table (doesn't exist in standalone). Developers manage organization_id as a simple UUID field.

**Placeholder fields for KERNEL extensions:** Included badge_score, badge_level, encryption_level, permissions, sync_status to match KERNEL_SCHEMA even though standalone mode doesn't use them yet. Allows forward compatibility.

**Simple relationship IDs:** Use UUID id field instead of Kernel's composite key (source_id, target_id, relationship_type). Easier for developers, matches SDK Relationship interface.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None.

## User Setup Required

None - no external service configuration required.

These migrations are provided as SQL files for developers to run on their own Supabase instances. The SDK documentation will guide them through:
1. Creating a Supabase project
2. Running these migrations via Supabase dashboard or CLI
3. Setting SUPABASE_URL and SUPABASE_KEY environment variables
4. Calling set_current_module() at session start

## Next Phase Readiness

**Ready for:** StandaloneAdapter implementation (Phase 06)

**What's ready:**
- Database schema matches ProteusRecord and Relationship TypeScript types
- Module isolation enforced at database level via RLS
- Idempotent migrations safe to run in development and production
- Clear documentation for standalone developers

**What to document:**
- Migration running instructions in SDK README
- set_current_module() usage pattern in StandaloneAdapter
- Alternative RLS approaches for Supabase Auth integration

---
*Phase: 05-sql-migrations*
*Completed: 2026-02-08*
