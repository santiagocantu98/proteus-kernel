# Project: @proteus/sdk

## What This Is

Production TypeScript SDK for Proteus OS that enables developers to create modules that interact with the Kernel. The SDK is the interface between modules and the central data platform where users own their data absolutely.

## Core Value

**Enable developers to build modules that read and write user data through a type-safe, well-documented API** — without needing to understand Kernel internals.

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
- `proteus-OS/platform/sdk-api.md` - TypeScript interfaces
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

### Record Tracking
- `created_by_module` - Who created the record
- `modified_by_module` - Who last modified
- `external_refs` - References to external platforms (LinkedIn, Salesforce, etc.)

### Visibility Levels
- `module_only` - Only creating module can see
- `brain_enabled` - AI Brain can access
- `ecosystem` - Other modules can discover
- `public` - Exposed externally

## Constraints

- Output location: `proteus-kernel/sdk/typescript/`
- Package name: `@proteus/sdk`
- Must be publishable to npm (open source)
- TypeScript with full type exports
- Existing skeleton code needs updating to match new architecture
- No breaking changes to Ghost module (already uses SDK)

## Existing Code

Skeleton SDK exists at `proteus-kernel/sdk/typescript/` with:
- Basic types (simplified, needs updating)
- Mode system (dev, standalone, proteus, tools_only)
- Resource stubs (records, auth, credits)
- Test setup with vitest
- Build config with tsup

The existing code needs to be updated to match `SDK_ARCHITECTURE_MASTER.md`.

## Requirements

### Validated

- Basic SDK structure exists (package.json, tsup, vitest)
- Mode system concept proven (dev/standalone/proteus/tools_only)
- TypeScript compilation working

### Active

- [ ] Full ProteusRecord interface matching KERNEL_SCHEMA.md
- [ ] 7 primitive types with validation
- [ ] data vs module_data separation
- [ ] CRUD operations for records
- [ ] Relationship management
- [ ] Query builder with filters
- [ ] Auth integration with Kernel
- [ ] Credits system integration
- [ ] Error hierarchy (network, auth, validation, rate limit)
- [ ] Retry logic with exponential backoff
- [ ] Dev mode with in-memory storage
- [ ] Comprehensive documentation
- [ ] npm publish ready

### Out of Scope

- Field-level tracking (deferred to V1.2)
- Local-first sync (future phase)
- React/Vue bindings (separate packages)
- CLI tool (separate package)

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| ext → module_data | Clearer naming for module-specific data | CSYN-012 |
| Eliminate synthetic | Redundant with created_by_module | CSYN-011 |
| Eliminate is_shadow | SDK helper instead of DB column | CSYN-012 |
| Record-level tracking | Simpler than field-level, V1.2 can add | SDK_ARCHITECTURE_MASTER |
| Open source SDK | Industry standard, builds trust | — |

## Success Looks Like

1. A developer can `npm install @proteus/sdk`
2. They can initialize with their module credentials
3. They can create, read, update, delete records
4. They can query records with filters
5. They can create relationships between records
6. All operations are type-safe with full autocomplete
7. Errors are clear and actionable
8. Documentation is self-sufficient

---
*Last updated: 2026-02-06 after initialization*
