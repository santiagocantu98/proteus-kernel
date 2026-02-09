# Roadmap: @proteus/sdk

## Overview

This roadmap delivers SDK Dual Mode (ECOS-05) - enabling the same SDK code to work with either the Proteus Kernel or a developer's own Supabase instance.

## Milestones

### v0.1.0 (Complete)
- [x] **Phase 1: Foundation** - Type system, error hierarchy, and operation modes
- [x] **Phase 2: Core Data Operations** - Records, queries, and relationships
- [x] **Phase 3: Kernel Integration** - Authentication and credits system
- [x] **Phase 4: Developer Experience** - npm packaging, documentation, and tests

### v0.2.0 (Current)
- [x] **Phase 5: SQL Migrations** - Supabase schema for standalone mode
- [x] **Phase 6: StandaloneAdapter Complete** - Full ProteusRecord and Relationship support
- [x] **Phase 7: ProteusAdapter Interface** - HTTP endpoints ready for Kernel API

---

## Phase Details

### Phase 5: SQL Migrations
**Goal**: Create Supabase schema that developers can use for standalone mode
**Depends on**: Phase 4
**Requirements**: MIGRATE-01, MIGRATE-02, MIGRATE-03, MIGRATE-04
**Success Criteria** (what must be TRUE):
  1. SQL creates proteus_records table matching KERNEL_SCHEMA
  2. SQL creates relationships table matching KERNEL_SCHEMA
  3. RLS policies enforce module isolation (module can only see its own records)
  4. Migration is idempotent (can run multiple times safely)
  5. README explains step-by-step Supabase setup
**Plans**: 2 plans
Plans:
- [x] 05-01-PLAN.md — SQL schema files (proteus_records, relationships, RLS policies)
- [x] 05-02-PLAN.md — README documentation for Supabase setup

### Phase 6: StandaloneAdapter Complete
**Goal**: StandaloneAdapter supports all ProteusRecord and Relationship operations identical to DevAdapter
**Depends on**: Phase 5 (needs tables to exist)
**Requirements**: DUAL-01, DUAL-02, DUAL-03, DUAL-04, DUAL-05, DUAL-06, DUAL-07, DUAL-08
**Success Criteria** (what must be TRUE):
  1. Developer creates ProteusRecord with `mode: 'standalone'` and it persists to their Supabase
  2. Developer queries records with same filters/pagination as dev mode
  3. Developer creates relationship between records and can query from either side
  4. All existing DevAdapter tests pass when run against StandaloneAdapter
  5. No breaking changes to dev mode
**Plans**: 3 plans
Plans:
- [x] 06-01-PLAN.md — ProteusRecord CRUD (create, get, list, update, delete)
- [x] 06-02-PLAN.md — Relationship CRUD (create, get, list, delete)
- [x] 06-03-PLAN.md — StandaloneAdapter tests mirroring DevAdapter coverage

### Phase 7: ProteusAdapter Interface
**Goal**: ProteusAdapter has proper HTTP interface ready for Kernel API
**Depends on**: Phase 6
**Requirements**: PROTEUS-01, PROTEUS-02, PROTEUS-03
**Success Criteria** (what must be TRUE):
  1. ProteusAdapter has HTTP fetch calls for all ProteusRecord operations
  2. ProteusAdapter has HTTP fetch calls for all Relationship operations
  3. API errors are mapped to SDK error types (404 → NotFoundError, 401 → AuthError, etc.)
  4. Interface matches expected Kernel API contract
**Plans**: 3 plans
Plans:
- [x] 07-01-PLAN.md — ProteusRecord HTTP operations (create, get, list, update, delete)
- [x] 07-02-PLAN.md — Relationship HTTP operations (create, get, list, delete) + error mapping
- [x] 07-03-PLAN.md — Unit tests with mocked HTTP layer

---

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4 -> 5 -> 6 -> 7

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 3/3 | ✓ Complete | 2026-02-06 |
| 2. Core Data Operations | 6/6 | ✓ Complete | 2026-02-07 |
| 3. Kernel Integration | 2/2 | ✓ Complete | 2026-02-08 |
| 4. Developer Experience | 3/3 | ✓ Complete | 2026-02-08 |
| 5. SQL Migrations | 2/2 | ✓ Complete | 2026-02-08 |
| 6. StandaloneAdapter | 3/3 | ✓ Complete | 2026-02-08 |
| 7. ProteusAdapter Interface | 3/3 | ✓ Complete | 2026-02-08 |

---
*Created: 2026-02-06*
*v0.1.0 completed: 2026-02-08*
*v0.2.0 started: 2026-02-08*
