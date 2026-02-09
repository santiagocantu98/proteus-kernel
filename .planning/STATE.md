# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-08)

**Core value:** Enable developers to build modules that read and write user data through a type-safe, well-documented API
**Current focus:** Milestone v0.2.0 - Dual Mode

## Current Position

Milestone: v0.2.0 Dual Mode
Phase: 7 of 7 (ProteusAdapter Interface) - COMPLETE
Plan: 3 of 3 complete
Status: Phase complete
Last activity: 2026-02-09 - Completed 07-03-PLAN.md (ProteusAdapter Unit Tests)

Progress: [████████████] 100% (3/3 phases + all plans complete)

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

Decisions from v0.2.0 Phase 07:

| Phase | Decision | Rationale | Impact |
|-------|----------|-----------|--------|
| 07-00 | REST + JSON API style | Universal tooling, cacheable, matches developer expectations | Stripe/Supabase-like DX |
| 07-00 | URL path versioning (/v1/) | Explicit, cacheable, easy routing | Clear API evolution path |
| 07-00 | Direct object response (no envelope) | primitive_type already provides type info | Cleaner responses |
| 07-00 | Stripe-style error format | Industry standard, debuggable | Consistent error handling |
| 07-00 | Module API Key + User Context header | Module auth + per-request user | RLS-compatible auth |
| 07-00 | Cursor-based pagination | Scalable, consistent ordering | Enterprise-ready |
| 07-00 | Idempotency keys for writes | Prevent duplicates on retry | Production reliability |
| 07-01 | null on 404 for getProteusRecord | Matches DevAdapter behavior | Consistent null handling across adapters |
| 07-01 | userId in ProteusConfig for initial user context | Simplifies single-user scenarios | Can set user at construction time |
| 07-01 | where clause passthrough to API | Server handles filtering | SDK stays thin, API handles complexity |
| 07-02 | Parse Stripe-style errors before fallback | Richer error info for debugging | Better DX when Kernel returns structured errors |
| 07-03 | Use global fetch mock for HTTP testing | Simpler than dependency injection | mockFetch pattern for all adapter tests |
| 07-03 | Group tests by operation type | Logical organization | Easier to find and maintain tests |

### Pending Todos

None yet.

### Blockers/Concerns

- ProteusAdapter cannot be fully tested until Kernel API exists
- StandaloneAdapter is the priority for this milestone

## Session Continuity

Last session: 2026-02-09T00:22:00Z
Stopped at: Completed 07-03-PLAN.md (ProteusAdapter Unit Tests) - Phase 07 complete with all 3 plans
Resume file: None
