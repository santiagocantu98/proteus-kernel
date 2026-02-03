# Proteus SDK Examples

These examples demonstrate how to use `@proteus/sdk` in different environments.

## How to Use

**Option 1: Clone the repo**
```bash
git clone https://github.com/santiagocantu98/proteus-kernel
cd proteus-kernel/examples/basic-crud
npm install
npm run dev
```

**Option 2: Copy a single example**
```bash
cp -r proteus-kernel/examples/with-react ./my-app
cd my-app
npm install
npm run dev
```

## Available Examples

| Example | Description | Key Concepts |
|---------|-------------|--------------|
| `basic-crud` | Minimal SDK usage | createProteus, records CRUD |
| `with-react` | React hooks pattern | useRecords, useAuth, useCredits |
| `with-next` | Next.js integration | Server/client, SSR considerations |
| `ghost-pattern` | Reference implementation | How Ghost uses the SDK |
| `seed-data` | Sample data | JSON files for testing |

## Development Mode

All examples use dev mode by default (local SQLite, no network required):

```typescript
import { createProteus } from '@proteus/sdk'

const proteus = createProteus({ mode: 'dev' })
```

Switch to production mode with environment variables.
