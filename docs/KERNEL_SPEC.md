# Kernel HTTP Server Specification

**Version:** 1.0
**Status:** Ready for Implementation
**Stack:** TypeScript + Hono + Bun

---

## Overview

The Kernel HTTP Server is the REST API that sits between modules and the Supabase PostgreSQL database. It enforces:
- Multi-tenancy via RLS (organization isolation)
- Module namespace isolation (module_data)
- Merge semantics on updates
- Soft delete
- Cursor pagination

---

## Endpoints

### Records API

#### Create Record
```
POST /kernel/records
Authorization: Bearer <module_token>
Content-Type: application/json

{
  "primitive_type": "entity:person",
  "record_type": "contact",
  "data": {
    "name": "John Doe",
    "email": "john@example.com"
  },
  "module_data": {
    "lead_score": 85
  },
  "visibility": "ecosystem"
}

Response 201:
{
  "data": {
    "id": "uuid",
    "organization_id": "uuid",
    "primitive_type": "entity:person",
    "record_type": "contact",
    "data": { "name": "John Doe", "email": "john@example.com" },
    "module_data": { "module:crm": { "lead_score": 85 } },
    "created_by_module": "module:crm",
    "modified_by_module": "module:crm",
    "badge_score": 75,
    "visibility": "ecosystem",
    "status": "active",
    "created_at": "2026-02-14T12:00:00Z",
    "updated_at": "2026-02-14T12:00:00Z"
  }
}
```

**Notes:**
- `module_data` is auto-namespaced to `module_data[module_id]`
- `created_by_module` is set from JWT and immutable
- `badge_score` is calculated automatically

#### Read Record
```
GET /kernel/records/:id
Authorization: Bearer <module_token>

Response 200:
{
  "data": { ... }
}
```

#### Update Record (MERGE)
```
PATCH /kernel/records/:id
Authorization: Bearer <module_token>

{
  "data": {
    "email": "john.new@example.com"
  }
}

Response 200:
{
  "data": {
    "data": {
      "name": "John Doe",           // PRESERVED
      "email": "john.new@example.com" // UPDATED
    },
    "modified_by_module": "module:calendar"
  }
}
```

**CRITICAL:** Updates use JSONB merge (`data || new_data`), never overwrite.

#### Delete Record (Soft)
```
DELETE /kernel/records/:id
Authorization: Bearer <module_token>

Response 200:
{
  "data": {
    "id": "uuid",
    "deleted_at": "2026-02-14T12:00:00Z",
    "status": "deleted"
  }
}
```

**CRITICAL:** Sets `deleted_at`, never removes row.

#### List Records
```
GET /kernel/records
Authorization: Bearer <module_token>

Query Parameters:
  ?primitive_type=entity:person
  &record_type=contact
  &status=active
  &created_by_module=module:crm
  &q=search_text
  &sort=created_at:desc
  &cursor=base64_encoded
  &limit=50

Response 200:
{
  "data": [ ... ],
  "pagination": {
    "cursor": "eyJ...",
    "has_more": true,
    "total_count": 142
  }
}
```

### Module Data API

#### Update Module Data (Namespace Only)
```
PATCH /kernel/records/:id/module-data
Authorization: Bearer <module_token>

{
  "lead_score": 90,
  "pipeline_stage": "qualified"
}

Response 200:
{
  "data": {
    "module_data": {
      "module:crm": { "lead_score": 90, "pipeline_stage": "qualified" }
    }
  }
}
```

**CRITICAL:** Module can only write to its own namespace.

### Relationships API

#### Create Relationship
```
POST /kernel/relationships
Authorization: Bearer <module_token>

{
  "source_id": "uuid",
  "target_id": "uuid",
  "relationship_type": "scheduled_for",
  "metadata": { "confirmed": true }
}

Response 201:
{
  "data": {
    "id": "uuid",
    "source_id": "uuid",
    "target_id": "uuid",
    "relationship_type": "scheduled_for",
    "metadata": { "confirmed": true },
    "created_by_module": "module:calendar"
  }
}
```

#### Get Relationships
```
GET /kernel/records/:id/relationships
Authorization: Bearer <module_token>

Query Parameters:
  ?direction=outgoing|incoming|both
  &relationship_type=scheduled_for

Response 200:
{
  "data": [ ... ]
}
```

#### Delete Relationship
```
DELETE /kernel/relationships/:source_id/:target_id/:type
Authorization: Bearer <module_token>

Response 204
```

### Credits API

#### Check Balance
```
GET /kernel/credits/balance
Authorization: Bearer <module_token>

Response 200:
{
  "data": {
    "organization_id": "uuid",
    "balance": 1000,
    "used_this_month": 250
  }
}
```

#### Deduct Credits
```
POST /kernel/credits/deduct
Authorization: Bearer <module_token>

{
  "amount": 10,
  "reason": "api_call",
  "metadata": { "endpoint": "/kernel/records" }
}

Response 200:
{
  "data": {
    "transaction_id": "uuid",
    "amount": 10,
    "balance_after": 990
  }
}
```

### Auth API

#### Generate Module Token
```
POST /kernel/auth/module-token
Authorization: Bearer <shell_token>

{
  "module_id": "module:crm",
  "permissions": ["records:read", "records:write"]
}

Response 200:
{
  "data": {
    "token": "eyJ...",
    "expires_at": "2026-02-14T13:00:00Z"
  }
}
```

---

## Data Structures

### Record
```typescript
interface Record {
  id: string;                    // UUID
  organization_id: string;       // UUID
  primitive_type: PrimitiveType;
  record_type: string;
  data: Record<string, unknown>;
  module_data: Record<string, Record<string, unknown>>;
  created_by_module: string;     // Immutable
  modified_by_module: string;
  badge_score: number;           // 0-100
  visibility: Visibility;
  status: Status;
  external_refs: Record<string, ExternalRef>;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

type PrimitiveType =
  | 'entity:person'
  | 'entity:organization'
  | 'entity:event'
  | 'entity:item'
  | 'entity:content'
  | 'entity:transaction'
  | 'entity:relationship';

type Visibility = 'module_only' | 'brain_enabled' | 'ecosystem' | 'public';
type Status = 'draft' | 'active' | 'archived' | 'deleted';

interface ExternalRef {
  id: string;
  synced_at: string;
}
```

### Module Token (JWT)
```typescript
interface ModuleToken {
  sub: string;           // module_id e.g. "module:crm"
  org: string;           // organization_id
  permissions: string[]; // ["records:read", "records:write"]
  exp: number;           // Expiration timestamp
  iat: number;           // Issued at
}
```

### Error Response
```typescript
interface ErrorResponse {
  error: {
    type: string;        // "VALIDATION_ERROR", "NOT_FOUND", etc.
    code: string;        // "REQUIRED_FIELD_MISSING"
    message: string;     // Human-readable
    field?: string;      // For validation errors
    retryable: boolean;
  }
}
```

---

## Validation Rules

### Identity Fields (Required)

| Primitive | Required |
|-----------|----------|
| entity:person | name OR email |
| entity:organization | name |
| entity:event | name |
| entity:item | name |
| entity:content | title OR body |
| entity:transaction | amount |
| entity:relationship | source_id, target_id, type |

### Anti-Gaming

```typescript
const ANTI_GAMING = {
  blocklist: ['N/A', 'n/a', 'TBD', 'test', 'xxx', 'aaa', 'asdf', '-'],
  name: { min: 2, max: 500 },
  email: { pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  data_max_size: 65536,  // 64KB
  module_data_namespace_max: 65536
};
```

### Badge Score

```typescript
function calculateBadge(record: Record): number {
  const required = getRequiredFields(record.primitive_type);
  const recommended = getRecommendedFields(record.primitive_type);

  let score = 0;
  score += countPresent(record.data, required) * 40;
  score += countPresent(record.data, recommended) * 35;
  score += hasExternalRefs(record) ? 15 : 0;
  score += hasValidFormats(record) ? 10 : 0;

  return Math.min(100, score);
}
// Gold: 90+, Silver: 70-89, Bronze: 50-69, Warning: <50
```

---

## RLS Implementation

### Set Organization Context
```sql
-- Called at start of each request
SET app.current_org = 'org_uuid';
```

### Record Policy
```sql
CREATE POLICY tenant_isolation ON records
FOR ALL
USING (
  organization_id = current_setting('app.current_org')::uuid
)
WITH CHECK (
  organization_id = current_setting('app.current_org')::uuid
);
```

### Module Data Trigger
```sql
CREATE OR REPLACE FUNCTION enforce_module_namespace()
RETURNS TRIGGER AS $$
BEGIN
  -- Only allow module to write to its own namespace
  IF NEW.module_data IS DISTINCT FROM OLD.module_data THEN
    -- Validate that only current module's namespace changed
    -- current_setting('app.current_module')
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## Cursor Pagination

### Encoding
```typescript
interface Cursor {
  created_at: string;
  id: string;
}

function encodeCursor(cursor: Cursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

function decodeCursor(encoded: string): Cursor {
  return JSON.parse(Buffer.from(encoded, 'base64url').toString());
}
```

### Query
```sql
SELECT * FROM records
WHERE organization_id = $org
  AND (created_at, id) < ($cursor_created_at, $cursor_id)
ORDER BY created_at DESC, id DESC
LIMIT $limit + 1;  -- +1 to detect has_more
```

---

## Error Codes

| Code | HTTP | Description |
|------|------|-------------|
| VALIDATION_ERROR | 400 | Invalid request data |
| REQUIRED_FIELD_MISSING | 400 | Required field not provided |
| INVALID_PRIMITIVE_TYPE | 400 | Unknown primitive type |
| UNAUTHORIZED | 401 | Missing or invalid token |
| PERMISSION_DENIED | 403 | Module lacks permission |
| NAMESPACE_VIOLATION | 403 | Writing to another module's namespace |
| NOT_FOUND | 404 | Record doesn't exist |
| RATE_LIMITED | 429 | Too many requests |
| INSUFFICIENT_CREDITS | 402 | Not enough credits |
| INTERNAL_ERROR | 500 | Server error |

---

## Implementation Notes

### Merge Logic
```typescript
// In routes/records.ts
async function updateRecord(id: string, updates: Partial<Record>) {
  // CRITICAL: Use JSONB merge
  await db.execute(sql`
    UPDATE records
    SET
      data = data || ${updates.data}::jsonb,
      modified_by_module = ${currentModule},
      updated_at = now()
    WHERE id = ${id}
  `);
}
```

### Middleware Order
```typescript
// In index.ts
app.use('*', authMiddleware);      // 1. Validate JWT
app.use('*', rlsMiddleware);       // 2. Set org context
app.use('*', validationMiddleware); // 3. Validate input
app.use('*', errorMiddleware);      // 4. Format errors
```

### Supabase Client
```typescript
// In db/client.ts
import { createClient } from '@supabase/supabase-js';
import { drizzle } from 'drizzle-orm/postgres-js';

export const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_KEY!
);

export const db = drizzle(supabase);
```

---

## Testing

### Required Tests

1. **CRUD Operations**
   - Create record with validation
   - Read record with RLS
   - Update with merge (verify no data loss)
   - Soft delete

2. **Namespace Isolation**
   - Module A cannot write to Module B's namespace
   - Module A can read Module B's data (if visibility allows)

3. **RLS**
   - Org A cannot see Org B's records
   - Different users in same org can see same records

4. **Pagination**
   - Cursor encodes correctly
   - has_more works at boundaries
   - Consistent ordering

5. **Error Handling**
   - All error codes return correct HTTP status
   - Error messages are helpful

---

## References

- **Full Plan:** `proteus-OS/platform/research/KERNEL_MASTER_PLAN.md`
- **Schema:** `proteus-OS/platform/KERNEL_SCHEMA.md`
- **Decisions:** `proteus-OS/platform/decisions/`
- **SDK:** `proteus-kernel/sdk/typescript/`

---

*Specification v1.0 — 2026-02-14*
