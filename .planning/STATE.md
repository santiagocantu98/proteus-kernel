# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-02-14)

**Core value:** Enable developers to build modules in under 30 minutes
**Current focus:** SDK packages + supporting Kernel development

## Current Position

Milestone: SDK v0.2.0 — COMPLETE
Phase: —
Plan: —
Status: SDK stable, supporting Kernel development
Last activity: 2026-02-14 — Repo structure organized per CSYN-036

## What's Here

| Component | Status |
|-----------|--------|
| `@proteus/sdk` | ✅ v0.2.0 (312 tests) |
| DB Schema (public) | ✅ In kernel/supabase/ |
| `@proteus/sdk-react` | ⏳ Folder created |
| `@proteus/sdk-bridge` | ⏳ Folder created |
| `create-proteus-module` | ⏳ Folder created |

## Repo Rename Pending

This repo should be renamed:
- From: `proteus-kernel`
- To: `proteus-dev`

See `RESTRUCTURE_PLAN.md` for steps.

## Current SDK Location

The SDK code is still at:
```
sdk/typescript/
```

Should be moved to:
```
packages/sdk/
```

Use `git mv` to preserve history.

## Next Steps for This Repo

1. Rename repo to `proteus-dev`
2. Move SDK to `packages/sdk/`
3. Build `@proteus/sdk-react`
4. Build `@proteus/sdk-bridge`
5. Build `create-proteus-module` CLI

## What Moved

The **Kernel HTTP Server** is now in **proteus-platform**:
- `proteus-platform/infrastructure/kernel/`
- This repo only has the PUBLIC SDK and schema

## Previous Milestones

### SDK v0.2.0 — Dual Mode (2026-02-09)
- StandaloneAdapter + ProteusAdapter HTTP
- 312 tests

### SDK v0.1.0 — Foundation (2026-02-08)
- Dev mode, types, 278 tests

## Session Continuity

Last session: 2026-02-14
Stopped at: Repo structure updated, supporting Kernel development
Resume file: None

---

*Updated: 2026-02-14*
