# Project: Proteus Dev (formerly proteus-kernel)

## What This Is

**Public repository** containing everything module developers need:
- `@proteus/sdk` — Core SDK
- `@proteus/sdk-react` — React hooks
- `@proteus/sdk-bridge` — iframe bridge
- `create-proteus-module` — CLI scaffolding
- Documentation, templates, examples

> **Rename pending:** This repo should be renamed from `proteus-kernel` to `proteus-dev` per CSYN-036.

## Core Value

**Enable developers to build modules that integrate with Proteus OS in under 30 minutes.**

## Current State

**SDK v0.2.0 shipped:** 2026-02-09

| Package | Status | Location |
|---------|--------|----------|
| `@proteus/sdk` | ✅ v0.2.0 | `sdk/typescript/` → `packages/sdk/` |
| `@proteus/sdk-react` | ⏳ Planned | `packages/sdk-react/` |
| `@proteus/sdk-bridge` | ⏳ Planned | `packages/sdk-bridge/` |
| `create-proteus-module` | ⏳ Planned | `packages/cli/` |
| `@proteus/design-system` | ⏳ Planned | `packages/design-system/` |
| DB Schema (public) | ✅ Exists | `kernel/supabase/` |

## Repository Structure

```
proteus-dev/                      # Target name
├── packages/
│   ├── sdk/                      # @proteus/sdk (move from sdk/typescript/)
│   ├── sdk-react/                # @proteus/sdk-react
│   ├── sdk-bridge/               # @proteus/sdk-bridge
│   ├── cli/                      # create-proteus-module
│   ├── design-system/            # @proteus/design-system
│   └── types/                    # @proteus/types
│
├── kernel/
│   └── supabase/                 # Public DB schema
│
├── templates/                    # Module templates
├── examples/                     # Example modules
└── docs/                         # Developer documentation
```

## What's NOT Here

The Kernel HTTP Server is in **proteus-platform** (private):
- Server-side validation
- Rate limiting
- Security configs
- Shell app
- Core modules

## SDK Dual Mode

The SDK works in two modes:

1. **Standalone** — Developer's own Supabase (rejected or independent)
2. **Proteus** — Central marketplace (accepted modules)

Same code, same API. Only config changes.

## Architecture Source of Truth

| Document | Location |
|----------|----------|
| SDK Design | `proteus-OS/platform/SDK_ARCHITECTURE_MASTER.md` |
| Repo Strategy | `proteus-OS/platform/decisions/CSYN-036_REPO_STRATEGY.md` |
| All Decisions | `proteus-OS/platform/decisions/` |

## Roadmap

### Completed

| Version | Deliverables |
|---------|--------------|
| SDK v0.1.0 | Dev mode, types, 278 tests |
| SDK v0.2.0 | StandaloneAdapter, ProteusAdapter HTTP |

### Pending

| Package | Blocked By |
|---------|------------|
| `@proteus/sdk-react` | Nothing |
| `@proteus/sdk-bridge` | Nothing |
| `create-proteus-module` | SDK React + Bridge |
| `@proteus/design-system` | Shell design |

## Related Repos

| Repo | What | Visibility |
|------|------|------------|
| **proteus-dev** (this) | SDK, CLI | Public |
| **proteus-platform** | Product (Kernel, Shell, CRM) | Private |
| **proteus-OS** | Architecture | Private |

## Migration

See `RESTRUCTURE_PLAN.md` for steps to rename and reorganize this repo.

---

*Per CSYN-036: Repository Structure & Public/Private Strategy*
