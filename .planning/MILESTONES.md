# Milestones: @proteus/sdk

## Completed Milestones

### v0.1.0 — Foundation SDK (2026-02-08)

**Goal:** Create production TypeScript SDK with dev mode fully functional

**Phases:**
1. Foundation — Type system, error hierarchy, operation modes
2. Core Data Operations — Records, queries, relationships
3. Kernel Integration — Authentication and credits stubs
4. Developer Experience — npm packaging, documentation, tests

**Delivered:**
- Full ProteusRecord interface matching KERNEL_SCHEMA.md
- 7 primitive types with validation
- data vs module_data separation
- CRUD operations for records (dev mode)
- Relationship management (dev mode)
- Query builder with filters, pagination, sorting
- Error hierarchy (network, auth, validation, not found)
- Dev mode with in-memory storage
- 278 tests with >80% coverage
- npm publish ready

**Stats:**
- 12 plans across 4 phases
- 91 minutes total execution
- Average 8 min per plan

**Key decisions:**
- Type guards named as `is{ErrorType}Error()` for consistency
- MERGE behavior: data field merges with existing, never replaces
- Dot notation for nested field access in queries
- Thin resource layer: adapter handles all logic
- Relationships are directional but queryable bidirectionally

---

## In Progress

### v0.2.0 — Dual Mode (Started 2026-02-08)

**Goal:** Enable SDK Dual Mode (ECOS-05) — same code works with Kernel or standalone Supabase

**Target:**
- StandaloneAdapter supports all ProteusRecord CRUD
- StandaloneAdapter supports all Relationship operations
- SQL migrations for standalone Supabase setup
- ProteusAdapter interface ready for Kernel API

---

*Last updated: 2026-02-08*
