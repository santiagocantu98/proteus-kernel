# Basic CRUD Example

Minimal example showing how to use `@proteus/sdk` for record operations.

## Setup

```bash
npm install
```

## Run

```bash
npm run dev
```

## What it demonstrates

- Initializing the SDK in dev mode
- Creating records
- Listing records
- Updating records
- Getting auth info
- Checking credit balance

## Code

```typescript
import { createProteus } from '@proteus/sdk'

const proteus = createProteus({ mode: 'dev' })

// CRUD operations
const record = await proteus.records.create({
  type: 'note',
  data: { title: 'Hello', content: 'World' }
})

const notes = await proteus.records.list({ type: 'note' })
```
