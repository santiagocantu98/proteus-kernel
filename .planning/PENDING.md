# What's Missing - Proteus SDK

**Purpose**: Quick reference for pending work. Check here to see what's next.
**Last Updated**: 2026-02-08

---

## Status Overview

| Area | Status | Notes |
|------|--------|-------|
| SDK v0.1.0 | ✅ Complete | 12 plans, 278 tests, >80% coverage |
| SDK v0.2.0 | ⏳ In Progress | Dual Mode (ECOS-05) |
| SDK v0.3.0 | 📋 Planned | SQLite default + Tools manifest |
| Kernel API | ⏳ Pending | Backend server doesn't exist yet |
| Documentation | ⏳ Pending | Internal exists, external doesn't |

---

## SDK v0.2.0 - Dual Mode (Current)

### Phase 5: SQL Migrations ✅ Complete

| Item | Status | Notes |
|------|--------|-------|
| proteus_records table | ✅ | 165 lines, all KERNEL_SCHEMA fields |
| relationships table | ✅ | 105 lines, CASCADE FKs, indexes |
| RLS policies | ✅ | 207 lines, 8 policies, helper functions |
| Setup guide | ✅ | 317 lines README |

**Output**: `sdk/typescript/migrations/` (4 files, 794 lines total)

### Phase 6: StandaloneAdapter Complete (Current)

| Operation | Status | Notes |
|-----------|--------|-------|
| LegacyRecord CRUD | ✅ | Already works |
| ProteusRecord CRUD | ❌ | Throws `NotSupportedError` |
| Relationships | ❌ | Throws `NotSupportedError` |
| Query operations | ❌ | Throws `NotSupportedError` |

**File**: `sdk/typescript/src/modes/standalone.ts`
**Why**: SDK Dual Mode (ECOS-05) requires same operations across all adapters.

### Phase 7: ProteusAdapter Interface

| Item | Status | Notes |
|------|--------|-------|
| HTTP fetch for ProteusRecord ops | ⏳ | Ready for Kernel API |
| HTTP fetch for Relationship ops | ⏳ | Ready for Kernel API |
| Error mapping | ⏳ | 404 → NotFoundError, etc. |

**File**: `sdk/typescript/src/modes/proteus.ts`
**Note**: Can't fully test until Kernel API exists, but interface will be ready.

---

## SDK v0.3.0 - Deferred

### SQLite Default for Dev Mode

| Item | Priority | Status | Notes |
|------|----------|--------|-------|
| SQLite as default storage | HIGH | 📋 | Currently in-memory, should persist |
| In-memory as opt-in flag | HIGH | 📋 | `createProteus({ mode: 'dev', inMemory: true })` |
| Seed data system | MEDIUM | 📋 | Pre-populate dev DB with sample records |

**Why deferred**: StandaloneAdapter is higher priority (enables ECOS-05 platform promise).

### Tools Manifest (Brain Integration)

| Item | Status | Notes |
|------|--------|-------|
| Tools field in manifest | 📋 | JSON schema for tool definitions |
| SDK helper to register | 📋 | `client.registerTool()` |
| Documentation | 📋 | How to create Brain-compatible tools |

**From**: ECOS-07 decision - tools are optional but incentivized

---

## Kernel API - Blocked

**Status**: Cannot complete `ProteusAdapter` until Kernel API exists.

| Endpoint | Purpose | SDK Method |
|----------|---------|------------|
| `POST /auth/module/token` | Exchange API key for JWT | `authenticate()` |
| `GET /v1/proteus-records` | List records | `proteusRecords.list()` |
| `POST /v1/proteus-records` | Create record | `proteusRecords.create()` |
| `GET /v1/proteus-records/:id` | Get record | `proteusRecords.get()` |
| `PATCH /v1/proteus-records/:id` | Update record | `proteusRecords.update()` |
| `DELETE /v1/proteus-records/:id` | Delete record | `proteusRecords.delete()` |
| `GET /v1/relationships` | List relationships | `relationships.list()` |
| `POST /v1/relationships` | Create relationship | `relationships.create()` |
| `DELETE /v1/relationships/:id` | Delete relationship | `relationships.delete()` |

**Separate Project**: Kernel API is its own project, not part of SDK milestone.

---

## Documentation - Gaps

### What EXISTS (Internal)

| Document | Location | Purpose |
|----------|----------|---------|
| KERNEL_SCHEMA.md | proteus-OS/platform/ | Data model, RLS, visibility |
| SDK_ARCHITECTURE_MASTER.md | proteus-OS/platform/ | SDK design, modes, adapters |
| DECISIONS_CONSOLIDATION.md | proteus-OS/platform/ | All CSYN decisions |
| PROJECT.md | proteus-kernel/.planning/ | SDK project context |
| README.md | proteus-kernel/sdk/typescript/ | Basic usage |

### What DOESN'T EXIST (External/Developer-facing)

| Item | Priority | Notes |
|------|----------|-------|
| Documentation site | HIGH | Like Stripe/Supabase docs |
| Getting Started guide | HIGH | 5-minute first record |
| API Reference | HIGH | All methods with examples |
| Mode comparison | MEDIUM | When to use dev/standalone/proteus |
| Examples repo | MEDIUM | Real-world usage patterns |

---

## Adapter Status Matrix

| Mode | LegacyRecord | ProteusRecord | Relationships | Auth | Credits |
|------|--------------|---------------|---------------|------|---------|
| `dev` | ✅ | ✅ | ✅ | ✅ Stub | ✅ Stub |
| `standalone` | ✅ | ❌ | ❌ | ❌ | ✅ |
| `proteus` | ✅ | ❌ | ❌ | ✅ Stub | ✅ |
| `tools_only` | ❌ | ❌ | ❌ | ✅ Stub | ❌ |

**Legend**:
- ✅ = Implemented and working
- ❌ = Throws `NotSupportedError`
- ✅ Stub = Interface exists, needs real backend

---

## Execution Order

```
v0.2.0 (Current)
├── Phase 5: SQL Migrations (create tables)
├── Phase 6: StandaloneAdapter (use tables)
└── Phase 7: ProteusAdapter Interface (ready for Kernel)

v0.3.0 (Next)
├── SQLite default for dev mode
└── Tools manifest for Brain

Kernel Project (Separate)
├── Kernel API server (REST endpoints)
├── Supabase backend with KERNEL_SCHEMA
└── Auth flow for modules

Documentation (Parallel)
├── Research best SDK docs
├── Build docs site
└── Write guides
```

---

## Quick Commands

```bash
# Check this file
cat proteus-kernel/.planning/PENDING.md

# Check roadmap
cat proteus-kernel/.planning/ROADMAP.md

# See adapter status
grep -A5 "NotSupportedError" proteus-kernel/sdk/typescript/src/modes/*.ts

# Run SDK tests
cd proteus-kernel/sdk/typescript && npm test
```

---

## Tech Debt / Future Improvements

### SQL Migrations (Low Priority)

| Item | Impact | Notes |
|------|--------|-------|
| `badge_level` has extra 'diamond' | None | KERNEL_SCHEMA has 4 values, we have 5. More permissive, doesn't break anything. |
| GIN indexes for JSONB | Performance | Add `CREATE INDEX ... USING GIN (data)` if queries inside JSONB become slow |
| Down migrations | Rollback | No undo scripts. Add if needed for CI/CD pipelines |
| Real Supabase test | Validation | Migrations not tested against live Supabase instance |

**Decision**: These are non-blocking. Address when:
- Badge system is fully implemented in Kernel
- JSONB query performance becomes an issue
- CI/CD requires rollback capability

---

*Updated after each milestone. Delete sections as they're completed.*
