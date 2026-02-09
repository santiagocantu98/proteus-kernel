# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-09)

**Core value:** Enable developers to build modules that read and write user data through a type-safe, well-documented API
**Current focus:** v0.3.0 Tools API (ECOS-07) — permite que Brain llame funciones de módulos

## Current Position

Milestone: v0.2.0 Dual Mode — COMPLETE
Phase: —
Plan: —
Status: Ready for next milestone
Last activity: 2026-02-09 — v0.2.0 milestone complete

Progress: Milestone archived

## Previous Milestones

### v0.2.0 — Dual Mode (2026-02-09)
- 3 phases (5, 6, 7), 8 plans
- 15 requirements shipped
- StandaloneAdapter complete, ProteusAdapter HTTP ready
- Archive: milestones/v0.2.0-ROADMAP.md

### v0.1.0 — Foundation SDK (2026-02-08)
- 4 phases, 12 plans
- 278 tests with >80% coverage
- Dev mode fully functional
- Archive: milestones/v0.1.0-ROADMAP.md

## Accumulated Context

### Decisions

Key decisions carried forward:

| Decision | Rationale | Impact |
|----------|-----------|--------|
| Session-based RLS | set_current_module() for module isolation | All Supabase queries filtered by module |
| REST + JSON API | Industry standard, Stripe-like DX | ProteusAdapter ready for Kernel |
| Stripe-style errors | Consistent error handling | 7 error types mapped to SDK |
| MERGE behavior | Data fields merge, never replace | Consistent across all adapters |

### Pending Todos

None.

### Blockers/Concerns

- ProteusAdapter requires Kernel API for full integration testing

## Session Continuity

Last session: 2026-02-09
Stopped at: v0.2.0 milestone archived
Resume file: None
