# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-08)

**Core value:** Enable developers to build modules that read and write user data through a type-safe, well-documented API
**Current focus:** Milestone v0.2.0 - Dual Mode (Defining requirements)

## Current Position

Milestone: v0.2.0 Dual Mode
Phase: 05 of ? (sql-migrations)
Plan: 2 of 2 in phase
Status: Phase complete
Last activity: 2026-02-08 — Completed 05-02-PLAN.md (Migrations documentation)

Progress: [██░░░░░░░░░░] 17% (2/? plans complete)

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

### Pending Todos

None yet.

### Blockers/Concerns

- ProteusAdapter cannot be fully tested until Kernel API exists
- StandaloneAdapter is the priority for this milestone

## Session Continuity

Last session: 2026-02-08T22:50:31Z
Stopped at: Completed 05-02-PLAN.md (Migrations documentation for standalone mode)
Resume file: None
