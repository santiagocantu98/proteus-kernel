# Requirements: @proteus/sdk

**Defined:** 2026-02-06
**Core Value:** Enable developers to build modules that read and write user data through a type-safe, well-documented API

---

## v0.1.0 Requirements (Complete)

All v0.1.0 requirements completed. See MILESTONES.md for details.

### Summary
- ✓ TYPES-01 to TYPES-05: Type system complete
- ✓ ERRORS-01 to ERRORS-06: Error handling complete
- ✓ MODES-01 to MODES-04: Mode system complete
- ✓ RECORDS-01 to RECORDS-07: Record operations complete (dev mode)
- ✓ QUERY-01 to QUERY-05: Query operations complete (dev mode)
- ✓ RELATIONS-01 to RELATIONS-03: Relationships complete (dev mode)
- ✓ AUTH-01 to AUTH-03: Authentication stubs complete
- ✓ CREDITS-01 to CREDITS-02: Credits stubs complete
- ✓ DX-01 to DX-05: Developer experience complete

---

## v0.2.0 Requirements (Current Milestone)

### DUAL - SDK Dual Mode (ECOS-05)

- [x] **DUAL-01**: StandaloneAdapter supports createProteusRecord identical to DevAdapter
- [x] **DUAL-02**: StandaloneAdapter supports getProteusRecord identical to DevAdapter
- [x] **DUAL-03**: StandaloneAdapter supports listProteusRecords with same query params as DevAdapter
- [x] **DUAL-04**: StandaloneAdapter supports updateProteusRecord with MERGE behavior
- [x] **DUAL-05**: StandaloneAdapter supports deleteProteusRecord (soft delete)
- [x] **DUAL-06**: StandaloneAdapter supports createRelationship identical to DevAdapter
- [x] **DUAL-07**: StandaloneAdapter supports listRelationships with same filters as DevAdapter
- [x] **DUAL-08**: StandaloneAdapter supports deleteRelationship

### MIGRATE - SQL Migrations

- [x] **MIGRATE-01**: SQL migration creates proteus_records table matching KERNEL_SCHEMA
- [x] **MIGRATE-02**: SQL migration creates relationships table matching KERNEL_SCHEMA
- [x] **MIGRATE-03**: SQL migration includes RLS policies for module isolation
- [x] **MIGRATE-04**: Migration README explains setup steps for Supabase

### PROTEUS - ProteusAdapter Interface

- [ ] **PROTEUS-01**: ProteusAdapter has proper HTTP endpoints for all ProteusRecord operations
- [ ] **PROTEUS-02**: ProteusAdapter has proper HTTP endpoints for all Relationship operations
- [ ] **PROTEUS-03**: ProteusAdapter error handling maps API errors to SDK error types

---

## v0.3.0 Requirements (Deferred)

- **SQLITE-01**: DevAdapter uses SQLite by default instead of in-memory
- **SQLITE-02**: DevAdapter supports inMemory: true flag for explicit in-memory mode
- **TOOLS-01**: SDK supports tools field in module manifest
- **TOOLS-02**: SDK provides helper to register tools for Brain

---

## Out of Scope

| Feature | Reason |
|---------|--------|
| Kernel API server | Separate project (proteus-kernel/server) |
| Field-level tracking | Deferred to v1.2 |
| Local-first sync | Future phase |
| React/Vue bindings | Separate packages |
| CLI tool | Separate package |

---

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| MIGRATE-01 | 5 | Complete |
| MIGRATE-02 | 5 | Complete |
| MIGRATE-03 | 5 | Complete |
| MIGRATE-04 | 5 | Complete |
| DUAL-01 | 6 | Complete |
| DUAL-02 | 6 | Complete |
| DUAL-03 | 6 | Complete |
| DUAL-04 | 6 | Complete |
| DUAL-05 | 6 | Complete |
| DUAL-06 | 6 | Complete |
| DUAL-07 | 6 | Complete |
| DUAL-08 | 6 | Complete |
| PROTEUS-01 | 7 | Pending |
| PROTEUS-02 | 7 | Pending |
| PROTEUS-03 | 7 | Pending |

**Coverage:**
- v0.2.0 requirements: 15 total
- Mapped to phases: 15
- Unmapped: 0 ✓

---
*Requirements defined: 2026-02-06*
*Last updated: 2026-02-08 after v0.2.0 milestone start*
