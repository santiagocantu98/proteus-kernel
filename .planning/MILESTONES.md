# Milestones: @proteus/sdk

## Completed Milestones

### v0.2.0 — Dual Mode (2026-02-09)

**Goal:** Enable SDK Dual Mode (ECOS-05) — same code works with Kernel or standalone Supabase

**Phases:**
5. SQL Migrations — Supabase schema for standalone mode
6. StandaloneAdapter Complete — Full ProteusRecord and Relationship support
7. ProteusAdapter Interface — HTTP endpoints ready for Kernel API

**Delivered:**
- SQL migrations (proteus_records, relationships, RLS policies)
- StandaloneAdapter with all 9 CRUD operations
- RLS module isolation via set_current_module()
- ProteusAdapter HTTP interface (REST + JSON)
- Stripe-style error mapping (7 error types)
- X-Proteus-User header for RLS
- 52 new tests (34 unit + 18 integration)

**Stats:**
- 8 plans across 3 phases
- 15 requirements shipped
- 312 total tests passing

**Key decisions:**
- Session-based module context for RLS
- Stripe-style API errors (industry standard)
- REST + JSON with /v1/ versioning
- MERGE behavior for updates (consistent with dev mode)
- Soft delete for records, hard delete for relationships

**Archive:** `milestones/v0.2.0-ROADMAP.md`

---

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

**Archive:** `milestones/v0.1.0-ROADMAP.md`

---

*Last updated: 2026-02-09*
