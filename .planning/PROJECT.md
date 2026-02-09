# Project: @proteus/sdk

## What This Is

Production TypeScript SDK for Proteus OS that enables developers to create modules that interact with the Kernel. The SDK is the interface between modules and the central data platform where users own their data absolutely.

## Core Value

**Enable developers to build modules that read and write user data through a type-safe, well-documented API** — without needing to understand Kernel internals.

## Current State

**v0.2.0 Dual Mode shipped:** 2026-02-09

SDK now supports three modes with full CRUD operations:
- **dev mode:** In-memory storage for local development
- **standalone mode:** Developer's own Supabase with SQL migrations
- **proteus mode:** HTTP interface ready for Kernel API

**Test coverage:** 312 tests passing
**LOC:** ~5,200 TypeScript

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

### Adapter Status (after v0.2.0)
| Mode | LegacyRecord | ProteusRecord | Relationships | Auth |
|------|--------------|---------------|---------------|------|
| `dev` | ✅ | ✅ | ✅ | ✅ Stub |
| `standalone` | ✅ | ✅ | ✅ | ✅ (RLS) |
| `proteus` | ✅ | ✅ | ✅ | ✅ Stub |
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
- ✓ StandaloneAdapter ProteusRecord CRUD — v0.2.0
- ✓ StandaloneAdapter Relationship operations — v0.2.0
- ✓ SQL migrations for standalone Supabase — v0.2.0
- ✓ ProteusAdapter HTTP interface — v0.2.0
- ✓ Stripe-style error mapping — v0.2.0
- ✓ RLS module isolation — v0.2.0

### Active

(No active requirements — define with `/gsd:new-milestone`)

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
| SDK Dual Mode | ECOS-05: Rejected modules can still use SDK | ✓ v0.2.0 |
| StandaloneAdapter first | Can complete without Kernel API | ✓ v0.2.0 |
| Supabase for standalone | Matches what devs already use | ✓ v0.2.0 |
| Session-based RLS | set_current_module() for module isolation | ✓ v0.2.0 |
| REST + JSON API | Universal tooling, Stripe-like DX | ✓ v0.2.0 |
| Stripe-style errors | Industry standard, debuggable | ✓ v0.2.0 |

## Roadmap

### Completado

| Version | Nombre | Qué entrega |
|---------|--------|-------------|
| v0.1.0 | Foundation | SDK base con dev mode, tipos, errores, 278 tests |
| v0.2.0 | Dual Mode | StandaloneAdapter + ProteusAdapter HTTP, 312 tests |

### Pendiente

| Version | Nombre | Qué entrega | Bloqueado por |
|---------|--------|-------------|---------------|
| — | Kernel HTTP Server | Backend de Proteus OS (REST API sobre Supabase) | Nada — puede empezar |
| v0.3.0 | Tools API | Brain puede llamar funciones de módulos (ECOS-07) | Kernel HTTP Server + Brain |
| v0.4.0 | SQLite Dev | DevAdapter usa SQLite en vez de memoria | Nada |
| v1.0 | Events | Sistema de eventos y webhooks | Kernel HTTP Server |
| v1.1 | History | Audit trail de cambios | v1.0 |
| v2.0 | Sync | Integración con HubSpot, Salesforce, etc. | v1.0 |

## Cadena de Dependencias

```
┌─────────────────────────────────────────────────────────────┐
│  SDK standalone mode (v0.2.0) ✅ LISTO                      │
│  └─ Developers pueden usar SDK con su propio Supabase       │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Kernel HTTP Server ❌ NO EXISTE                            │
│  └─ Backend de Proteus OS                                   │
│  └─ REST API sobre kernel/supabase/migrations/              │
│  └─ Tecnología: TypeScript + Hono/Fastify + Supabase        │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  SDK proteus mode (testing real) ⏳ ESPERANDO               │
│  └─ ProteusAdapter ya tiene HTTP interface                  │
│  └─ Solo necesita Kernel Server para testear E2E            │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  ProteusBrain ❌ NO EXISTE                                  │
│  └─ AI agent que orquesta módulos                           │
│  └─ Arquitectura documentada (DEC-091, PRP001)              │
│  └─ No hay código                                           │
└─────────────────────────────────────────────────────────────┘
                              ↓
┌─────────────────────────────────────────────────────────────┐
│  Tools API (v0.3.0) ❌ BLOQUEADO                            │
│  └─ Módulos registran funciones que Brain puede llamar      │
│  └─ Necesita: Kernel + Brain funcionando                    │
└─────────────────────────────────────────────────────────────┘
```

## Arquitectura Existente

### ✅ Ya Definido y Documentado

| Componente | Archivo | Estado |
|------------|---------|--------|
| Database Schema | `kernel/supabase/migrations/001_initial_schema.sql` | IMPLEMENTADO |
| SDK Design | `proteus-OS/platform/SDK_ARCHITECTURE_MASTER.md` | IMPLEMENTADO (v0.2.0) |
| Agent Architecture | `proteus-OS/proteus-core/framework/docs/knowledge/ai_agents/Agent_Building_Synthesis.md` | DOCUMENTADO |
| Agent Tiers | `CSYN-004_AgentArchetypeFormalization.md` (Operator/Contributor/Architect) | DOCUMENTADO |
| Platform Decisions | 26 documentos CSYN/DEC en `proteus-OS/platform/decisions/` | DOCUMENTADO |
| Multi-tenancy | `DEC-090`, `DEC-093` (Organizations como top-level) | DOCUMENTADO + SQL |

### ❌ Falta Implementar

| Componente | Existe Diseño? | Qué Falta |
|------------|----------------|-----------|
| Kernel HTTP Server | Parcial (schema existe) | Código del servidor REST |
| ProteusBrain | Sí (Agent_Building_Synthesis.md) | Implementación completa |
| Tools Platform | Propuesto (INIT-TOOLS-001) | Todo |
| Module Registry | Parcial | API de registro/discovery |

## Qué significa Tools API (v0.3.0)

```typescript
// 1. Módulo define sus tools en manifest
{
  "module_id": "module:crm",
  "tools": [{
    "name": "create_contact",
    "description": "Crea un contacto",
    "parameters": { "name": "string", "email": "string" }
  }]
}

// 2. Módulo registra el handler
proteus.tools.register('create_contact', async (params) => {
  return await proteus.records.create('person', { data: params });
});

// 3. Brain puede llamarlo
// Usuario: "Agrega a Juan a mis contactos"
// Brain → llama create_contact({ name: "Juan" })
```

**Prerequisitos para Tools API:**
1. Kernel HTTP Server corriendo
2. Brain funcionando y conectado al Kernel
3. Protocolo de comunicación Brain ↔ Módulos definido

## Siguiente Paso Recomendado

**Opción A: Kernel HTTP Server**
- Desbloquea: SDK proteus mode testing, Brain, Tools API
- Esfuerzo: ~3-4 semanas
- Stack: TypeScript + Hono/Fastify + Supabase
- Output: `proteus-kernel/server/`

**Opción B: Módulos con SDK standalone**
- No necesita Kernel
- Developers pueden construir módulos ahora
- Útil para validar SDK en producción real

---
*Last updated: 2026-02-09 after architecture research*
