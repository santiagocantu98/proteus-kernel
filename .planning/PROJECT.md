# Project: @proteus/sdk

## What This Is

Production TypeScript SDK for Proteus OS that enables developers to create modules that interact with the Kernel. The SDK is the interface between modules and the central data platform where users own their data absolutely.

## Core Value

**Enable developers to build modules that read and write user data through a type-safe, well-documented API** — without needing to understand Kernel internals.

## Current Milestone: v0.2.0 Dual Mode

**Goal:** Make StandaloneAdapter fully functional with the same operations as DevAdapter, enabling SDK Dual Mode (ECOS-05).

**Target features:**
- StandaloneAdapter supports all ProteusRecord CRUD operations
- StandaloneAdapter supports all Relationship operations
- SQL migrations for developers to set up their own Supabase
- ProteusAdapter interface ready for Kernel API (stubs with proper interface)

## Context

Proteus OS is a platform where:
- Users own their data absolutely
- Modules are views/lenses over user data
- A central Kernel stores all data with 7 frozen primitives
- An AI Brain can orchestrate modules and manage user data

The SDK is the primary interface for module developers. It must be:
- Open source (npm publishable)
- Type-safe (full TypeScript support)
- Well-documented (developers can build without asking questions)
- Production-ready (error handling, retries, proper auth)

## Architecture Source of Truth

All architecture decisions are documented in:
- `proteus-OS/platform/SDK_ARCHITECTURE_MASTER.md` - Complete SDK design
- `proteus-OS/platform/KERNEL_SCHEMA.md` - Database schema
- `proteus-OS/platform/DECISIONS_CONSOLIDATION.md` - Single source of truth
- `proteus-OS/platform/decisions/` - CSYN decision documents

## Key Architectural Decisions

### 7 Frozen Primitives
- `entity:person` - People (contacts, users, profiles)
- `entity:organization` - Companies, teams, groups
- `event` - Time-bound occurrences (meetings, appointments)
- `item` - Tangible objects (products, assets)
- `content` - Created media (documents, posts, files)
- `transaction` - Value exchanges (payments, transfers)
- `relationship` - Connections between records

### Data Separation
- `data` - User facts (objective truth, any module can read)
- `module_data` - Module opinions (namespaced, only owner can write)

### SDK Dual Mode (ECOS-05)
- Same code works with Kernel or standalone Supabase
- Only config changes, API is identical
- Rejected modules can still use SDK with own infrastructure

### Adapter Status (after v0.1.0)
| Mode | LegacyRecord | ProteusRecord | Relationships | Auth |
|------|--------------|---------------|---------------|------|
| `dev` | ✅ | ✅ | ✅ | ✅ Stub |
| `standalone` | ✅ | ❌ | ❌ | ❌ |
| `proteus` | ✅ | ❌ | ❌ | ✅ Stub |
| `tools_only` | ❌ | ❌ | ❌ | ✅ Stub |

## Constraints

- Output location: `proteus-kernel/sdk/typescript/`
- Package name: `@proteus/sdk`
- Must be publishable to npm (open source)
- TypeScript with full type exports
- No breaking changes to existing dev mode users

## Requirements

### Validated

- ✓ Full ProteusRecord interface matching KERNEL_SCHEMA.md — v0.1.0
- ✓ 7 primitive types with validation — v0.1.0
- ✓ data vs module_data separation — v0.1.0
- ✓ CRUD operations for records (dev mode) — v0.1.0
- ✓ Relationship management (dev mode) — v0.1.0
- ✓ Query builder with filters — v0.1.0
- ✓ Error hierarchy (network, auth, validation, not found) — v0.1.0
- ✓ Dev mode with in-memory storage — v0.1.0
- ✓ 278 tests with >80% coverage — v0.1.0
- ✓ npm publish ready — v0.1.0

### Active

- [ ] StandaloneAdapter ProteusRecord CRUD
- [ ] StandaloneAdapter Relationship operations
- [ ] SQL migrations for standalone Supabase
- [ ] ProteusAdapter interface ready for Kernel API

### Out of Scope

- Kernel API server (separate project)
- SQLite default for dev mode (deferred to v0.3.0)
- Tools manifest for Brain (deferred to v0.3.0)
- Field-level tracking (deferred to V1.2)
- Local-first sync (future phase)
- React/Vue bindings (separate packages)
- CLI tool (separate package)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| ext → module_data | Clearer naming for module-specific data | ✓ CSYN-012 |
| Eliminate synthetic | Redundant with created_by_module | ✓ CSYN-011 |
| SDK Dual Mode | ECOS-05: Rejected modules can still use SDK | — Pending |
| StandaloneAdapter first | Can complete without Kernel API | — Pending |
| Supabase for standalone | Matches what devs already use | — Pending |

## Success Looks Like

1. Developer can use SDK with `mode: 'standalone'` and their own Supabase
2. All ProteusRecord operations work identically to dev mode
3. All Relationship operations work identically to dev mode
4. SQL migrations are provided for easy Supabase setup
5. Switching from standalone to proteus mode requires only config change

---
*Last updated: 2026-02-08 after v0.2.0 milestone start*
