# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-08)

**Core value:** Enable developers to build modules that read and write user data through a type-safe, well-documented API
**Current focus:** Milestone v0.2.0 - Dual Mode

## Current Position

Milestone: v0.2.0 Dual Mode
Phase: 6 complete, ready for Phase 7
Plan: —
Status: Phase 6 verified and complete
Last activity: 2026-02-08 — Phase 6 StandaloneAdapter Complete verified (3 plans, 8/8 requirements)

Progress: [████████░░░░] 67% (2/3 phases complete)

## Previous Milestone: v0.1.0

Completed 2026-02-08. See MILESTONES.md for details.

**Summary:**
- 4 phases, 12 plans, 91 minutes total
- 278 tests with >80% coverage
- Dev mode fully functional

## Accumulated Context

### Decisions

Decisions from v0.1.0 that affect v0.2.0:

- Thin resource layer: adapter handles all logic, resource just delegates
- StorageAdapter extended with ProteusRecord and Relationship operations
- Non-dev adapters throw NotSupportedError for KERNEL_SCHEMA operations (this is what we're fixing)
- StandaloneAdapter uses Supabase client
- ProteusAdapter uses HTTP fetch to Kernel API

Decisions from v0.2.0 Phase 05:

| Phase | Decision | Rationale | Impact |
|-------|----------|-----------|---------|
| 05-01 | Session-based module context via set_current_module() | Flexible auth integration | Developers can use any auth system with RLS |
| 05-01 | No organizations table FKs in standalone | Simplified schema | Developers manage organization_id themselves |
| 05-01 | Include KERNEL badge/encryption fields as placeholders | Forward compatibility | Schema ready for future features |
| 05-01 | Simple UUID id for relationships | SDK simplicity | Easier than Kernel's composite key |
| 05-02 | Dashboard-first migration instructions | Beginner accessibility | SQL Editor more approachable than CLI for new developers |
| 05-02 | Document RLS customization options | Flexibility for different auth systems | Developers can integrate with Supabase Auth, Firebase, or custom auth |
| 05-02 | 10-minute setup time goal | Developer experience priority | Faster time-to-value encourages standalone mode adoption |

Decisions from v0.2.0 Phase 06:

| Phase | Decision | Rationale | Impact |
|-------|----------|-----------|---------|
| 06-01 | Use crypto.randomUUID() for rec_ ID generation | Consistent with DevAdapter | Same ID format across all adapters |
| 06-01 | JSONB filtering with ->> operator | Supabase PostgREST standard | Enables where clause filtering on nested data fields |
| 06-01 | Always call set_current_module before queries | RLS policies require module context | Every StandaloneAdapter method sets context first |
| 06-01 | Return null for missing records in getProteusRecord | Matches DevAdapter behavior | Callers must handle null checks |
| 06-02 | Hard delete for relationships | Simpler join records with CASCADE cleanup | deleteRelationship uses .delete() not status update |
| 06-02 | Bidirectional queries with .or() filter | record_id must find source OR target | Uses Supabase .or() pattern for bidirectional search |
| 06-02 | rel_ ID generation with crypto.randomUUID() | Consistent with DevAdapter | Same ID pattern across all adapters |
| 06-03 | Tests skip automatically without credentials | CI-friendly integration tests | Uses describe.skipIf() pattern |
| 06-03 | Hard delete cleanup in afterEach | Prevent test pollution | Raw Supabase client bypasses RLS |
| 06-03 | Mirror DevAdapter test structure | Consistency and behavior parity verification | Same test descriptions and assertions |

### Pending Todos

None yet.

### Blockers/Concerns

- ProteusAdapter cannot be fully tested until Kernel API exists
- StandaloneAdapter is the priority for this milestone

## Session Continuity

Last session: 2026-02-08T23:34:59Z
Stopped at: Completed 06-03-PLAN.md (StandaloneAdapter Tests) - Phase 06 complete
Resume file: None
