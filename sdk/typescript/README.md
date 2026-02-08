# @proteus/sdk

Official TypeScript SDK for Proteus OS - the platform where users own their data absolutely.

## Installation

```bash
npm install @proteus/sdk
```

## Quick Start

Get up and running in under 5 minutes:

```typescript
import { createProteus } from '@proteus/sdk'

// 1. Create a client (dev mode uses in-memory storage)
const proteus = createProteus({ mode: 'dev' })

// 2. Initialize the SDK
await proteus.initialize()

// 3. Create a record
const contact = await proteus.proteusRecords.create({
  primitive_type: 'entity:person',
  record_type: 'contact',
  data: { name: 'Jane Doe', email: 'jane@example.com' }
})

console.log('Created:', contact.id)

// 4. Query records
const people = await proteus.proteusRecords.query()
  .primitiveType('entity:person')
  .where('data.email', 'jane@example.com')
  .execute()

// 5. Create relationships
const company = await proteus.proteusRecords.create({
  primitive_type: 'entity:organization',
  record_type: 'company',
  data: { name: 'Acme Corp' }
})

await proteus.relationships.create({
  source_id: contact.id,
  target_id: company.id,
  relationship_type: 'works_at',
  data: { title: 'Engineer' }
})

// 6. Clean up when done
await proteus.dispose()
```

## Modes

The SDK supports 4 operational modes:

| Mode | Use Case | Storage |
|------|----------|---------|
| `dev` | Development and testing | In-memory |
| `standalone` | Self-hosted deployment | Your Supabase instance |
| `proteus` | Production with Kernel | Proteus Kernel API |
| `tools_only` | External DB + Brain tools | Your database, exposed to AI Brain |

### Dev Mode

No external dependencies - perfect for development and testing:

```typescript
const proteus = createProteus({ mode: 'dev' })
```

### Standalone Mode

Use your own Supabase instance:

```typescript
const proteus = createProteus({
  mode: 'standalone',
  supabaseUrl: 'https://your-project.supabase.co',
  supabaseKey: 'your-anon-key'
})
```

### Proteus Mode

Connect to the Proteus Kernel:

```typescript
const proteus = createProteus({
  mode: 'proteus',
  moduleId: 'module:my_app',
  apiKey: 'pk_xxx'
})

// Authenticate before operations
await proteus.auth.authenticate({
  moduleId: 'module:my_app',
  apiKey: 'pk_xxx'
})
```

### Tools-Only Mode

Expose your database to the AI Brain:

```typescript
const proteus = createProteus({
  mode: 'tools_only',
  moduleId: 'module:external_crm',
  apiKey: 'pk_xxx',
  toolsManifest: { /* your tools definition */ }
})
```

## The 7 Primitives

Proteus uses 7 frozen primitive types that cover all data categories:

| Primitive | Description | Examples |
|-----------|-------------|----------|
| `entity:person` | People | Contacts, users, profiles |
| `entity:organization` | Groups | Companies, teams, organizations |
| `event` | Time-bound occurrences | Meetings, appointments, milestones |
| `item` | Tangible objects | Products, assets, inventory |
| `content` | Created media | Documents, posts, files |
| `transaction` | Value exchanges | Payments, transfers, invoices |
| `relationship` | Connections | Links between any two records |

## API Reference

### Records

```typescript
// Create a record
const record = await proteus.proteusRecords.create({
  primitive_type: 'entity:person',
  record_type: 'contact',
  data: { name: 'Jane Doe', email: 'jane@example.com' },
  visibility: 'ecosystem'  // optional, default: 'module_only'
})

// Get by ID (returns null if not found)
const found = await proteus.proteusRecords.get('rec_01abc...')

// Get by ID (throws NotFoundError if not found)
const record = await proteus.proteusRecords.getOrThrow('rec_01abc...')

// Update with MERGE behavior (data merges, never replaces)
const updated = await proteus.proteusRecords.update('rec_01abc...', {
  data: { phone: '555-1234' }  // Added to existing data
})

// Soft delete (sets status: 'deleted')
await proteus.proteusRecords.delete('rec_01abc...')

// List with filters
const contacts = await proteus.proteusRecords.list({
  primitive_type: 'entity:person',
  record_type: 'contact',
  limit: 10
})

// Fluent query builder
const results = await proteus.proteusRecords.query()
  .primitiveType('entity:person')
  .recordType('contact')
  .where('data.status', 'active')
  .orderBy('data.name', 'asc')
  .limit(10)
  .offset(20)
  .execute()

// Get first matching record
const first = await proteus.proteusRecords.query()
  .primitiveType('entity:person')
  .first()
```

### Module Data

Each module has its own isolated namespace for storing module-specific data on records:

```typescript
// Write to your module's namespace
await proteus.proteusRecords.updateModuleData('rec_01abc...', {
  lead_score: 85,
  stage: 'qualified'
})
// Stored at: record.module_data['module:your_app']

// Read your module's data
const myData = await proteus.proteusRecords.getModuleData('rec_01abc...')
// Returns: { lead_score: 85, stage: 'qualified' }
```

### Relationships

```typescript
// Create a relationship
const rel = await proteus.relationships.create({
  source_id: personId,
  target_id: companyId,
  relationship_type: 'works_at',
  data: { title: 'Engineer', start_date: '2024-01-15' }
})

// Get all relationships for a record (both directions)
const all = await proteus.relationships.forRecord(personId)

// Get outgoing relationships (record is source)
const outgoing = await proteus.relationships.from(personId)

// Get incoming relationships (record is target)
const incoming = await proteus.relationships.to(companyId)

// Filter by type
const employment = await proteus.relationships.from(personId, {
  relationship_type: 'works_at'
})

// Delete a relationship
await proteus.relationships.delete('rel_abc123')
```

### Auth

```typescript
// Authenticate with module credentials
const session = await proteus.auth.authenticate({
  moduleId: 'module:my_app',
  apiKey: 'your-api-key'
})

// Check if authenticated (synchronous)
if (proteus.auth.isAuthenticated()) {
  console.log('Authenticated!')
}

// Get current session
const session = await proteus.auth.getSession()

// Get current user
const user = await proteus.auth.getUser()

// Require authentication (throws if not authenticated)
proteus.auth.requireAuthenticated()

// Sign out
await proteus.auth.signOut()
```

### Credits

```typescript
// Get current balance
const balance = await proteus.credits.getBalance()

// Check if operation is affordable
if (await proteus.credits.canAfford(50)) {
  await performExpensiveOperation()
}

// Get transaction history
const transactions = await proteus.credits.getTransactions({ limit: 20 })

// Paginate through all transactions
for await (const page of proteus.credits.paginateTransactions({ pageSize: 50 })) {
  console.log(`Got ${page.length} transactions`)
}
```

## Error Handling

The SDK provides typed error classes with helper functions for type-safe error handling:

```typescript
import {
  isAuthError,
  isValidationError,
  isNotFoundError,
  isNetworkError,
  isRateLimitError
} from '@proteus/sdk'

try {
  await proteus.proteusRecords.getOrThrow('rec_nonexistent')
} catch (error) {
  if (isNotFoundError(error)) {
    console.log('Record not found:', error.resourceId)
  } else if (isAuthError(error)) {
    console.log('Authentication required')
    await proteus.auth.authenticate(credentials)
  } else if (isValidationError(error)) {
    console.log('Invalid input:', error.message)
  } else if (isNetworkError(error)) {
    console.log('Network error, retrying...')
  } else if (isRateLimitError(error)) {
    console.log('Rate limited, waiting...')
    await sleep(error.retryAfter)
  }
}
```

### Error Types

| Error | When Thrown |
|-------|-------------|
| `NotFoundError` | Record or relationship doesn't exist |
| `AuthenticationError` | Not authenticated or session expired |
| `ValidationError` | Invalid input data |
| `NetworkError` | Connection failed |
| `RateLimitError` | Too many requests |
| `ConfigurationError` | Invalid SDK configuration |
| `NotInitializedError` | SDK not initialized |

## TypeScript

Full TypeScript support with all types exported:

```typescript
import type {
  ProteusRecord,
  PrimitiveType,
  Relationship,
  RecordCreate,
  RecordUpdate,
  User,
  Session,
  VisibilityLevel
} from '@proteus/sdk'

// Type-safe primitive types
const type: PrimitiveType = 'entity:person'

// Type-safe record creation
const params: RecordCreate = {
  primitive_type: 'entity:person',
  record_type: 'contact',
  data: { name: 'Jane' }
}
```

## Visibility Levels

Control who can access your records:

| Level | Description |
|-------|-------------|
| `module_only` | Only your module can see (default) |
| `brain_enabled` | AI Brain can access |
| `ecosystem` | Other modules can discover |
| `public` | Exposed externally |

```typescript
const record = await proteus.proteusRecords.create({
  primitive_type: 'entity:person',
  record_type: 'contact',
  data: { name: 'Jane Doe' },
  visibility: 'ecosystem'  // Other modules can see this
})
```

## Best Practices

### Always Initialize and Dispose

```typescript
const proteus = createProteus({ mode: 'dev' })

try {
  await proteus.initialize()
  // ... your code
} finally {
  await proteus.dispose()
}
```

### Use Query Builder for Complex Queries

```typescript
// Prefer fluent API for readability
const results = await proteus.proteusRecords.query()
  .primitiveType('entity:person')
  .where('data.status', 'active')
  .orderBy('data.created_at', 'desc')
  .limit(10)
  .execute()
```

### Use getOrThrow for Required Records

```typescript
// When you expect the record to exist
const record = await proteus.proteusRecords.getOrThrow(id)
// Throws NotFoundError with context if not found
```

### Store Module-Specific Data in module_data

```typescript
// User facts go in 'data' (visible to all)
await proteus.proteusRecords.update(id, {
  data: { name: 'Jane Doe' }  // Objective truth
})

// Module opinions go in module_data (isolated)
await proteus.proteusRecords.updateModuleData(id, {
  lead_score: 85  // Your module's assessment
})
```

## License

MIT
