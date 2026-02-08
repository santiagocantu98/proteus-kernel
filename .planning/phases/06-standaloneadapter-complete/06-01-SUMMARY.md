---
phase: 06-standaloneadapter-complete
plan: 01
subsystem: sdk
tags: [typescript, supabase, proteus-records, rls, standalone-mode]

# Dependency graph
requires:
  - phase: 05-sql-migrations
    provides: proteus_records table schema with RLS policies and set_current_module RPC
provides:
  - Full CRUD operations for ProteusRecords in StandaloneAdapter
  - MERGE behavior for data and module_data updates
  - Soft delete (status='deleted')
  - JSONB filtering and sorting support
affects: [standalone-relationships, standalone-testing, developer-documentation]

# Tech tracking
tech-stack:
  added: []
  patterns:
    - "Supabase JSONB filtering with ->> operator for where clauses"
    - "set_current_module RPC call before every query for RLS compliance"
    - "MERGE behavior: fetch existing, merge fields, update"

key-files:
  created: []
  modified:
    - sdk/typescript/src/modes/standalone.ts

key-decisions:
  - "Use crypto.randomUUID() for generating rec_ IDs (consistent with DevAdapter)"
  - "JSONB filtering with ->> operator for string values in data fields"
  - "Always call set_current_module before queries to ensure RLS compliance"
  - "Return null for missing records in getProteusRecord (not throw)"

patterns-established:
  - "Module context pattern: await this.getClient().rpc('set_current_module', { module_id: this.moduleId })"
  - "mapToProteusRecord helper converts database rows to typed ProteusRecord with Date objects"
  - "MERGE behavior for updateProteusRecord: spread existing data, merge new data"

# Metrics
duration: 2min
completed: 2026-02-08
---

# Phase 06 Plan 01: StandaloneAdapter ProteusRecord CRUD Summary

**Full CRUD operations for ProteusRecords in StandaloneAdapter with Supabase persistence, JSONB filtering, and RLS compliance**

## Performance

- **Duration:** 2 min
- **Started:** 2026-02-08T22:55:51Z
- **Completed:** 2026-02-08T22:58:02Z
- **Tasks:** 3
- **Files modified:** 1

## Accomplishments
- Implemented createProteusRecord with rec_ ID generation and Supabase insert
- Implemented getProteusRecord with null return for missing records (PGRST116 error handling)
- Implemented listProteusRecords with primitive_type, record_type, where clause, orderBy/order, limit/offset
- Implemented updateProteusRecord with MERGE behavior for data and module_data
- Implemented deleteProteusRecord with soft delete (status='deleted')
- All methods set module context via set_current_module for RLS compliance

## Task Commits

Each task was committed atomically:

1. **Task 1: Implement createProteusRecord and getProteusRecord** - `d17d661` (feat)
2. **Task 2: Implement listProteusRecords with full query support** - `647e426` (feat)
3. **Task 3: Implement updateProteusRecord and deleteProteusRecord** - `210ab82` (feat)

## Files Created/Modified
- `sdk/typescript/src/modes/standalone.ts` - Added ProteusRecord CRUD methods (createProteusRecord, getProteusRecord, listProteusRecords, updateProteusRecord, deleteProteusRecord) and mapToProteusRecord helper

## Decisions Made

**1. Use crypto.randomUUID() for rec_ ID generation**
- Rationale: Consistent with DevAdapter implementation
- Impact: Same ID format across all adapters

**2. JSONB filtering with ->> operator for data.* fields**
- Rationale: Supabase PostgREST uses ->> for text extraction from JSONB
- Impact: Enables where clause filtering on nested data fields

**3. Always call set_current_module before queries**
- Rationale: RLS policies require current module context for access control
- Impact: Every method starts with await this.getClient().rpc('set_current_module', ...)

**4. Return null for missing records in getProteusRecord**
- Rationale: Matches DevAdapter behavior, avoids throwing for not-found (PGRST116)
- Impact: Callers must handle null checks

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None - implementation followed DevAdapter pattern closely with straightforward Supabase query translations.

## User Setup Required

None - no external service configuration required. Developers must have already completed Phase 05 migrations (proteus_records table and RLS setup).

## Next Phase Readiness

Ready for Phase 06 Plan 02 (Relationship operations for StandaloneAdapter).

**Blockers:** None
**Dependencies met:** proteus_records table exists with RLS policies and set_current_module RPC function

---
*Phase: 06-standaloneadapter-complete*
*Completed: 2026-02-08*
