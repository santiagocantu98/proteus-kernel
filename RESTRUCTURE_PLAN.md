# Restructure Plan: proteus-kernel → proteus-dev

This repo should be renamed to `proteus-dev` and restructured according to CSYN-036.

## Current Structure

```
proteus-kernel/           ← ACTUAL
├── sdk/typescript/       # SDK v0.2.0 (works)
├── kernel/               # Empty
├── examples/             # Some examples
└── docs/                 # Docs
```

## Target Structure (CSYN-036)

```
proteus-dev/              ← TARGET
├── packages/
│   ├── sdk/              # @proteus/sdk (move from sdk/typescript/)
│   ├── sdk-react/        # @proteus/sdk-react (NEW)
│   ├── sdk-bridge/       # @proteus/sdk-bridge (NEW)
│   ├── cli/              # create-proteus-module (NEW)
│   ├── design-system/    # @proteus/design-system (NEW)
│   └── types/            # @proteus/types (NEW)
├── kernel/
│   └── supabase/         # DB migrations (PUBLIC schema)
├── templates/            # Module templates
├── examples/             # Example modules
└── docs/                 # Developer documentation
```

## Migration Steps

### 1. Rename SDK folder
```bash
git mv sdk/typescript packages/sdk
```

### 2. Move migrations
```bash
# Already copied to kernel/supabase/
# Remove from packages/sdk/migrations after confirming
```

### 3. Rename repo on GitHub
```
proteus-kernel → proteus-dev
```

### 4. Update package.json
- Change name to `@proteus/sdk`
- Update paths

## What Goes Where

| Package | Description | Status |
|---------|-------------|--------|
| `packages/sdk` | Core SDK | Move from sdk/typescript |
| `packages/sdk-react` | React hooks | Create new |
| `packages/sdk-bridge` | iframe bridge | Create new |
| `packages/cli` | Module scaffolding | Create new |
| `packages/design-system` | UI components | Create new |
| `packages/types` | Shared types | Create new |
| `kernel/supabase` | Public DB schema | Copied |

## NOTE

The Kernel HTTP Server code goes in **proteus-platform/infrastructure/kernel/**, NOT here.

This repo (proteus-dev) is PUBLIC. It contains what module developers use.
The Kernel HTTP Server is PRIVATE (server-side validation, security).
