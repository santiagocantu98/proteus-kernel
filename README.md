# Proteus Dev (formerly proteus-kernel)

**Public repository** — Everything module developers need to build on Proteus OS.

> **Note:** This repo should be renamed to `proteus-dev` per CSYN-036.
> See `RESTRUCTURE_PLAN.md` for migration steps.

## What's Here

```
proteus-dev/
├── packages/
│   ├── sdk/              # @proteus/sdk — Core SDK (v0.2.0)
│   ├── sdk-react/        # @proteus/sdk-react — React hooks
│   ├── sdk-bridge/       # @proteus/sdk-bridge — iframe bridge
│   ├── cli/              # create-proteus-module — Scaffolding
│   ├── design-system/    # @proteus/design-system — UI components
│   └── types/            # @proteus/types — Shared TypeScript types
│
├── kernel/
│   └── supabase/         # Public DB schema (migrations)
│
├── templates/            # Module templates (blank, crud, dashboard)
├── examples/             # Example modules
└── docs/                 # Developer documentation
```

## Current State

| Package | Status | npm |
|---------|--------|-----|
| `@proteus/sdk` | ✅ v0.2.0 (312 tests) | Not published yet |
| `@proteus/sdk-react` | ⏳ Planned | — |
| `@proteus/sdk-bridge` | ⏳ Planned | — |
| `create-proteus-module` | ⏳ Planned | — |
| `@proteus/design-system` | ⏳ Planned | — |
| `@proteus/types` | ⏳ Planned | — |

## Quick Start

### Using the SDK

```bash
npm install @proteus/sdk
```

```typescript
import { ProteusSDK } from '@proteus/sdk';

// Standalone mode (your own Supabase)
const sdk = new ProteusSDK({
  mode: 'standalone',
  supabaseUrl: 'https://your-project.supabase.co',
  supabaseKey: 'your-anon-key'
});

// Proteus mode (marketplace, requires approval)
const sdk = new ProteusSDK({
  mode: 'proteus',
  kernelUrl: 'https://api.proteus.com',
  moduleToken: 'your-module-token'
});

// Create a record
await sdk.records.create({
  primitiveType: 'entity:person',
  recordType: 'contact',
  data: { name: 'John Doe', email: 'john@example.com' }
});
```

## What's NOT Here

Private/internal code is in **proteus-platform**:
- Kernel HTTP Server (Edge Functions)
- Shell React SPA
- Core modules (CRM, etc.)
- Infrastructure configs

## Architecture

See `proteus-OS/platform/` for all architecture decisions.

Key documents:
- `proteus-OS/platform/decisions/CSYN-036_REPO_STRATEGY.md` — Repo structure
- `proteus-OS/platform/SDK_ARCHITECTURE_MASTER.md` — SDK design
- `proteus-OS/platform/research/KERNEL_MASTER_PLAN.md` — Kernel plan

## Related Repos

| Repo | Description | Visibility |
|------|-------------|------------|
| **proteus-dev** (this) | SDK, CLI, docs | Public |
| **proteus-platform** | Core product | Private |
| **proteus-OS** | Architecture, research | Private |

---

*Per CSYN-036: Repository Structure & Public/Private Strategy*
