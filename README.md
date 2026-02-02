# Proteus Kernel

Open source kernel for the Proteus OS ecosystem.

## What's Included

- **kernel/supabase/** - Database migrations and Supabase configuration
- **sdk/typescript/** - TypeScript SDK for building modules (`@proteus/sdk`)
- **docs/** - Documentation

## Quick Start

### Self-Hosting the Kernel

```bash
# Install Supabase CLI
npm install -g supabase

# Start local Supabase
cd kernel/supabase
supabase start

# Run migrations
supabase db push
```

### Using the SDK

```bash
npm install @proteus/sdk
```

```typescript
import { ProteusClient } from '@proteus/sdk';

const client = new ProteusClient({
  kernelUrl: 'http://localhost:54321', // Local Supabase
  // or: 'https://your-project.supabase.co' for production
});

// Create a record
await client.records.create({
  recordType: 'my_data_type',
  ownerModule: 'my-module',
  data: { foo: 'bar' }
});
```

## Architecture

See [TDR-005](../docs/decisions/005-kernel-schema-validation.md) and [TDR-006](../docs/decisions/006-module-architecture.md).

## License

MIT
