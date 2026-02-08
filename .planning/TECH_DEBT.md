# Technical Debt: @proteus/sdk

*Captured: 2026-02-08*
*Context: SDK v1 milestone complete, documenting what needs real implementation*

## Overview

The SDK is **feature-complete** for its public API, but some adapters are **stubs** that return mock data. This is intentional - the real backends don't exist yet.

## Stub Implementations (Need Real Backend)

### 1. ProteusAdapter (`src/modes/proteus.ts`)

**Status:** STUB - returns mock data
**Blocked by:** Kernel backend doesn't exist

**What it should do:**
- Connect to Proteus Kernel via HTTP/WebSocket
- Authenticate modules with real credentials
- Store records in Kernel's database
- Track real credit usage

**To implement:**
- [ ] Kernel backend with REST API
- [ ] Authentication service (JWT/session management)
- [ ] Credits service (balance, transactions)
- [ ] Real Supabase connection for Kernel's data layer

**Estimated scope:** Large (requires Kernel backend infrastructure)

---

### 2. StandaloneAdapter (`src/modes/standalone.ts`)

**Status:** STUB - returns mock data
**Blocked by:** Schema definitions for developer's Supabase

**What it should do:**
- Connect to developer's own Supabase instance
- Use their credentials (supabaseUrl, supabaseKey)
- Create tables matching KERNEL_SCHEMA
- Full CRUD without Proteus dependency

**To implement:**
- [ ] Supabase client initialization
- [ ] Table creation scripts (or migration guide)
- [ ] Real query translation (SDK queries → Supabase queries)
- [ ] Connection pooling / error handling

**Estimated scope:** Medium (Supabase client work, no new backend)

---

### 3. ToolsOnlyAdapter (`src/modes/tools-only.ts`)

**Status:** Not started
**Purpose:** External database, expose tools to Brain

**What it should do:**
- Accept external database connection
- Expose SDK methods as "tools" for AI agents
- No storage responsibility

**To implement:**
- [ ] Define tool interface format
- [ ] Adapter that wraps external connection
- [ ] Tool registration mechanism

**Estimated scope:** Medium (depends on Brain tool interface spec)

---

## Security Architecture (Not Yet Implemented)

From discussion on 2026-02-08:

### Module Credential Management

**Decision needed:** How to securely manage API keys for modules

**Options discussed:**

| Approach | Security | Use Case |
|----------|----------|----------|
| Runtime injection | High | Proteus-hosted modules (keys never leave infra) |
| Scoped keys | Medium | Self-hosted partners (rate-limited, IP-restricted) |
| Repo handoff | High | Dev gives repo, Proteus injects keys at deploy |

**To implement:**
- [ ] Key generation service (per-module scoped keys)
- [ ] Permission enforcement middleware
- [ ] Rate limiting (Redis-based, per-module)
- [ ] Audit logging (all API access)
- [ ] Key rotation without downtime

---

## What's Working (No Debt)

These are **fully implemented** with real logic:

- ✅ DevAdapter - Full in-memory implementation, all features work
- ✅ ProteusRecordsResource - CRUD, queries, module_data
- ✅ RelationshipsResource - Create, query, bidirectional
- ✅ AuthResource - Session management, guards
- ✅ CreditsResource - Balance caching, transactions, pagination
- ✅ Error hierarchy - All error types, type guards
- ✅ Type system - ProteusRecord, primitives, validation
- ✅ 278 tests, 95.93% coverage

---

## Recommended Next Milestone

When ready to build the Kernel backend:

1. **Phase 1:** Kernel API Design
   - REST endpoints for SDK operations
   - Authentication flow (module credentials → session)
   - Database schema (matches SDK types)

2. **Phase 2:** ProteusAdapter Implementation
   - Replace stubs with real HTTP calls
   - Connection management
   - Error mapping

3. **Phase 3:** Security Layer
   - Key generation
   - Permission enforcement
   - Rate limiting
   - Audit logging

4. **Phase 4:** StandaloneAdapter (optional)
   - For self-hosted developers
   - Supabase direct connection

---

## How to Use This Document

When starting the Kernel milestone:
```
/gsd:new-milestone
```

Reference this document during requirements gathering. Each section above maps to potential phases.

---

*This document lives in `.planning/` and should be updated as debt is resolved or new debt is identified.*
