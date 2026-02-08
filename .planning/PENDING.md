# What's Missing - Proteus SDK

**Purpose**: Quick reference for pending work. Check here to see what's next.
**Last Updated**: 2026-02-08

---

## Status Overview

| Area | Status | Notes |
|------|--------|-------|
| SDK v0.1.0 | ✅ Complete | 12 plans, 278 tests, >80% coverage |
| SDK Milestone 2 | ⏳ Pending | Dev mode improvements + Standalone adapter |
| Kernel API | ⏳ Pending | Backend server doesn't exist yet |
| Documentation | ⏳ Pending | Internal exists, external doesn't |

---

## SDK Milestone 2 - Next Up

### 1. Dev Mode Improvements

| Item | Priority | Status | Notes |
|------|----------|--------|-------|
| SQLite as default storage | HIGH | ⏳ | Currently in-memory, should persist like Firebase/Supabase |
| In-memory as opt-in flag | HIGH | ⏳ | `createProteus({ mode: 'dev', inMemory: true })` |
| Seed data system | MEDIUM | ⏳ | Pre-populate dev DB with sample records |
| Reset command | LOW | ⏳ | Clear dev DB for fresh start |

**Why**: Devs expect data to persist between runs. In-memory is confusing default.

### 2. StandaloneAdapter Complete

| Operation | Status | Notes |
|-----------|--------|-------|
| LegacyRecord CRUD | ✅ | Already works |
| ProteusRecord CRUD | ❌ | Throws `NotSupportedError` |
| Relationships | ❌ | Throws `NotSupportedError` |
| Query operations | ❌ | Throws `NotSupportedError` |

**File**: `sdk/typescript/src/modes/standalone.ts`
**Why**: SDK Dual Mode (ECOS-05) requires same operations across all adapters.

### 3. SQL Migrations for Standalone

| Item | Status | Notes |
|------|--------|-------|
| proteus_records table | ⏳ | Match KERNEL_SCHEMA |
| relationships table | ⏳ | Match KERNEL_SCHEMA |
| RLS policies | ⏳ | Security rules |
| Setup guide | ⏳ | Step-by-step for dev's Supabase |

**Output**: `sdk/typescript/migrations/` folder with SQL files

### 4. Tools Manifest (Brain Integration)

| Item | Status | Notes |
|------|--------|-------|
| Tools field in manifest | ⏳ | JSON schema for tool definitions |
| SDK helper to register | ⏳ | `client.registerTool()` |
| Documentation | ⏳ | How to create Brain-compatible tools |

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
| `GET /v1/credits/balance` | Get balance | `credits.getBalance()` |
| `GET /v1/credits/transactions` | List transactions | `credits.getTransactions()` |

**File**: `sdk/typescript/src/modes/proteus.ts` - Currently all ProteusRecord ops throw `NotSupportedError`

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
| Migration guide | LOW | Moving between modes |
| Changelog | LOW | Version history |

### Research Needed

Best SDK documentation to study:
- **Stripe**: Gold standard - clear, examples in multiple languages
- **Supabase**: Interactive, shows request/response
- **Prisma**: Guides + reference, searchable
- **Twilio**: Step-by-step tutorials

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
NOW (SDK Milestone 2)
├── 1. SQLite default for dev mode
├── 2. StandaloneAdapter ProteusRecord ops
├── 3. SQL migrations for standalone
└── 4. Tools manifest system

NEXT (Kernel Project - separate)
├── 5. Kernel API server (REST endpoints)
├── 6. Supabase backend with KERNEL_SCHEMA
└── 7. Auth flow for modules

THEN (SDK Milestone 3)
├── 8. ProteusAdapter complete (uses Kernel API)
└── 9. E2E tests against real Kernel

PARALLEL (Documentation)
├── Research best SDK docs
├── Build docs site
├── Write guides
└── Create examples repo
```

---

## Quick Commands

```bash
# Check this file
cat proteus-kernel/.planning/PENDING.md

# See adapter status
grep -A5 "NotSupportedError" proteus-kernel/sdk/typescript/src/modes/*.ts

# Run SDK tests
cd proteus-kernel/sdk/typescript && npm test

# Check coverage
cd proteus-kernel/sdk/typescript && npm run test:coverage
```

---

*Updated after each milestone. Delete sections as they're completed.*
