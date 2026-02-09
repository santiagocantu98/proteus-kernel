# Phase 7 Context: ProteusAdapter Interface

**Gathered:** 2026-02-08
**Phase Goal:** ProteusAdapter has proper HTTP interface ready for Kernel API

---

## API Contract Decisions

### Style & Format
- **API Style:** REST + JSON
- **Endpoints:** Resource-based (`/v1/proteus-records`, `/v1/relationships`)
- **Versioning:** URL path (`/v1/`)
- **Response Format:** Direct object with `primitive_type` (no Stripe-style envelope)

### Rationale
REST + JSON chosen over GraphQL/tRPC because:
1. Universal tooling (curl, Postman, any HTTP client)
2. Cacheable at HTTP layer (CDN, proxies)
3. Lower barrier for developers
4. Matches Supabase/Stripe patterns developers expect

Direct object format because `primitive_type` already provides type information that Stripe's `object` field would duplicate.

---

## Endpoint Design

### ProteusRecord Operations

| Operation | Method | Endpoint | Notes |
|-----------|--------|----------|-------|
| Create | POST | `/v1/proteus-records` | Returns created record |
| Get | GET | `/v1/proteus-records/:id` | 404 if not found |
| List | GET | `/v1/proteus-records` | Query params for filters |
| Update | PATCH | `/v1/proteus-records/:id` | MERGE behavior |
| Delete | DELETE | `/v1/proteus-records/:id` | Soft delete |

### Relationship Operations

| Operation | Method | Endpoint | Notes |
|-----------|--------|----------|-------|
| Create | POST | `/v1/relationships` | Returns created relationship |
| Get | GET | `/v1/relationships/:id` | 404 if not found |
| List | GET | `/v1/relationships` | Query params for filters |
| Delete | DELETE | `/v1/relationships/:id` | Hard delete |

### Query Parameters (List endpoints)

```
GET /v1/proteus-records?primitive_type=entity:person&status=active&limit=20&cursor=xxx
GET /v1/relationships?record_id=rec_123&relationship_type=owns
```

---

## Error Response Format

```json
{
  "error": {
    "type": "invalid_request_error",
    "code": "record_not_found",
    "message": "ProteusRecord with id 'rec_xyz' not found",
    "param": "id",
    "doc_url": "https://docs.proteus.dev/errors/record_not_found"
  }
}
```

### Error Type Mapping

| HTTP Status | Error Type | SDK Exception |
|-------------|------------|---------------|
| 400 | `invalid_request_error` | `ValidationError` |
| 401 | `authentication_error` | `AuthError` |
| 403 | `authorization_error` | `AuthError` |
| 404 | `not_found_error` | `NotFoundError` |
| 409 | `conflict_error` | `ConflictError` |
| 429 | `rate_limit_error` | `RateLimitError` |
| 500+ | `api_error` | `KernelError` |

---

## Authentication Flow

### Module Authentication
```
Header: Authorization: Bearer pk_live_xxx
Header: X-Proteus-User: user_xyz789
```

- **API Key (`pk_live_xxx`):** Long-lived, identifies the module
- **User Context (`X-Proteus-User`):** Per-request, identifies which user the module is acting for

### SDK Configuration
```typescript
const adapter = new ProteusAdapter({
  mode: 'proteus',
  moduleId: 'mod_abc123',
  apiKey: 'pk_live_xxx',
  kernelUrl: 'https://api.proteus.dev',
})
```

---

## Enterprise Features

### Rate Limiting
Response headers:
```
X-RateLimit-Limit: 1000
X-RateLimit-Remaining: 999
X-RateLimit-Reset: 1234567890
```

SDK auto-retries with exponential backoff on 429.

### Idempotency Keys
For write operations:
```
Header: Idempotency-Key: unique-request-id-123
```

Prevents duplicate creates on retry.

### Request Tracing
```
Request Header: X-Request-Id: req_abc123
Response Header: X-Request-Id: req_abc123
```

For debugging and support.

### Pagination
Cursor-based (not offset) for scalability:
```json
{
  "records": [...],
  "pagination": {
    "has_more": true,
    "next_cursor": "eyJpZCI6InJlY18xMjMifQ=="
  }
}
```

---

## Testing Strategy

### Unit Tests (Default)
Mock HTTP layer, no network calls:
```typescript
vi.mock('../http-client', () => ({
  fetch: vi.fn().mockResolvedValue({ id: 'rec_123', ... })
}))
```

### Integration Tests (Optional)
Skip without test kernel:
```typescript
const TEST_KERNEL_URL = process.env.TEST_KERNEL_URL
describe.skipIf(!TEST_KERNEL_URL)('ProteusAdapter Integration', () => {
  // Real HTTP calls
})
```

### Contract Tests
Use MSW (Mock Service Worker) to validate request/response shapes match expected API contract.

---

## Implementation Notes

### HTTP Client
Use native `fetch` (available in Node 18+) for zero dependencies.

### Response Mapping
```typescript
private mapResponseToProteusRecord(data: ApiResponse): ProteusRecord {
  return {
    id: data.id,
    primitive_type: data.primitive_type,
    data: data.data,
    // ... convert ISO strings to Date objects
    created_at: new Date(data.created_at),
  }
}
```

### Error Handling
```typescript
private async handleResponse(response: Response): Promise<unknown> {
  if (!response.ok) {
    const error = await response.json()
    throw this.mapApiErrorToSdkError(error)
  }
  return response.json()
}

private mapApiErrorToSdkError(apiError: ApiError): SdkError {
  switch (apiError.error.type) {
    case 'not_found_error':
      return new NotFoundError(apiError.error.message)
    case 'authentication_error':
      return new AuthError(apiError.error.message)
    // ...
  }
}
```

---

## Requirements Coverage

| Requirement | How Addressed |
|-------------|---------------|
| PROTEUS-01 | HTTP endpoints for ProteusRecord CRUD |
| PROTEUS-02 | HTTP endpoints for Relationship CRUD |
| PROTEUS-03 | Error mapping from API errors to SDK exceptions |

---

## Open Questions (Resolved)

1. ~~REST vs GraphQL?~~ → REST + JSON for universality
2. ~~Versioning strategy?~~ → URL path (/v1/)
3. ~~Response envelope?~~ → Direct object, primitive_type provides type info
4. ~~Auth pattern?~~ → API Key + User Context header

---

*Context gathered during /gsd:discuss-phase 7*
