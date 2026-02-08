# Roadmap: @proteus/sdk

## Overview

This roadmap delivers a production TypeScript SDK for Proteus OS. We start with the type system and error handling foundation, then build core data operations (records, queries, relationships), add Kernel integrations (auth, credits), and finish with developer experience polish (npm packaging, docs, tests).

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3, 4): Planned milestone work
- Decimal phases (e.g., 2.1): Urgent insertions (marked with INSERTED)

- [x] **Phase 1: Foundation** - Type system, error hierarchy, and operation modes
- [x] **Phase 2: Core Data Operations** - Records, queries, and relationships
- [x] **Phase 3: Kernel Integration** - Authentication and credits system
- [x] **Phase 4: Developer Experience** - npm packaging, documentation, and tests

## Phase Details

### Phase 1: Foundation
**Goal**: Developers have a type-safe foundation with proper error handling and mode selection
**Depends on**: Nothing (first phase)
**Requirements**: TYPES-01, TYPES-02, TYPES-03, TYPES-04, TYPES-05, ERRORS-01, ERRORS-02, ERRORS-03, ERRORS-04, ERRORS-05, ERRORS-06, MODES-01, MODES-02, MODES-03, MODES-04
**Success Criteria** (what must be TRUE):
  1. Developer imports ProteusRecord and gets TypeScript autocomplete for all fields
  2. Developer catches ProteusError and can discriminate by error type (NetworkError, AuthError, etc.)
  3. Developer initializes SDK in dev mode and operations work without external connection
  4. Developer initializes SDK in proteus mode and it attempts Kernel connection
  5. Module ID validation rejects invalid formats with clear error message
**Plans**: 3 plans

Plans:
- [x] 01-01-PLAN.md — Core types and interfaces (ProteusRecord, primitives, validation)
- [x] 01-02-PLAN.md — Error hierarchy completion (aliases, type guards)
- [x] 01-03-PLAN.md — Operation modes with new types and module ID validation

### Phase 2: Core Data Operations
**Goal**: Developers can perform all CRUD operations on records and relationships
**Depends on**: Phase 1
**Requirements**: RECORDS-01, RECORDS-02, RECORDS-03, RECORDS-04, RECORDS-05, RECORDS-06, RECORDS-07, QUERY-01, QUERY-02, QUERY-03, QUERY-04, QUERY-05, RELATIONS-01, RELATIONS-02, RELATIONS-03
**Success Criteria** (what must be TRUE):
  1. Developer creates a record and it appears in storage with correct metadata (created_by_module, timestamps)
  2. Developer queries records by primitive_type and gets paginated, sorted results
  3. Developer updates record data and only modified fields change (MERGE behavior)
  4. Developer creates relationship between records and can query it from either side
  5. Developer writes to module_data namespace and SDK rejects writes to other modules' namespaces
**Plans**: 6 plans

Plans:
- [x] 02-01-PLAN.md — ProteusRecordsResource CRUD operations (TDD)
- [x] 02-02-PLAN.md — Query operations with filtering, pagination, sorting (TDD)
- [x] 02-03-PLAN.md — Module data namespace operations (TDD)
- [x] 02-04-PLAN.md — Relationship types and DevAdapter methods
- [x] 02-05-PLAN.md — RelationshipsResource (TDD)
- [x] 02-06-PLAN.md — Client integration and exports

### Phase 3: Kernel Integration
**Goal**: Developers can authenticate with Kernel and track credit usage
**Depends on**: Phase 2
**Requirements**: AUTH-01, AUTH-02, AUTH-03, CREDITS-01, CREDITS-02
**Success Criteria** (what must be TRUE):
  1. Developer authenticates with module credentials and receives session
  2. Developer can check credit balance before expensive operations
  3. Developer can list credit transactions for billing/audit purposes
  4. Developer can sign out and subsequent calls are rejected
**Plans**: 2 plans

Plans:
- [x] 03-01-PLAN.md — Authentication flow (authenticate, getSession, signOut)
- [x] 03-02-PLAN.md — Credits system (getBalance, getTransactions, tests)

### Phase 4: Developer Experience
**Goal**: SDK is production-ready with documentation, tests, and npm packaging
**Depends on**: Phase 3
**Requirements**: DX-01, DX-02, DX-03, DX-04, DX-05
**Success Criteria** (what must be TRUE):
  1. Developer runs `npm install @proteus/sdk` and import works
  2. Developer gets TypeScript autocomplete for all exported types and methods
  3. Developer hovers over method and sees JSDoc description with examples
  4. Developer reads README and can create first record within 5 minutes
  5. Test suite runs with >80% coverage and all tests pass
**Plans**: 3 plans

Plans:
- [x] 04-01-PLAN.md — Verify npm packaging and TypeScript exports
- [x] 04-02-PLAN.md — README documentation and JSDoc completion
- [x] 04-03-PLAN.md — Test coverage verification and E2E workflow test

## Progress

**Execution Order:**
Phases execute in numeric order: 1 -> 2 -> 3 -> 4

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation | 3/3 | Complete | 2026-02-06 |
| 2. Core Data Operations | 6/6 | Complete | 2026-02-07 |
| 3. Kernel Integration | 2/2 | Complete | 2026-02-08 |
| 4. Developer Experience | 3/3 | Complete | 2026-02-08 |

---
*Created: 2025-02-06*
*Phase 1 planned: 2025-02-06*
*Phase 2 planned: 2026-02-06*
*Phase 3 planned: 2026-02-07*
*Phase 4 planned: 2026-02-08*
