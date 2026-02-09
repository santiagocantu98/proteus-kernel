---
phase: 07-proteusadapter-interface
plan: 02
subsystem: sdk-http
tags: [typescript, http, relationships, error-handling]
dependency-graph:
  requires: [07-01]
  provides: [relationship-http-ops, stripe-error-mapping]
  affects: [kernel-integration]
tech-stack:
  added: []
  patterns: [stripe-style-errors, http-fetch-wrapper]
key-files:
  created: []
  modified:
    - sdk/typescript/src/modes/proteus.ts
decisions:
  - id: stripe-error-parsing
    choice: "Parse Stripe-style JSON errors before falling back to status-based"
    rationale: "Richer error information for debugging"
metrics:
  duration: 4m
  completed: 2026-02-09
---

# Phase 7 Plan 2: Relationship HTTP Operations Summary

**One-liner:** HTTP fetch implementations for Relationship CRUD with Stripe-style error mapping

## What Was Built

### Task 1: Relationship CRUD Methods
Replaced NotSupportedError stubs with real HTTP fetch implementations:

1. **createRelationship(params)** - POST to `/v1/relationships`
   - Sends source_id, target_id, relationship_type, data
   - Returns mapped Relationship object

2. **getRelationship(id)** - GET to `/v1/relationships/:id`
   - Returns null on 404 (catches error and checks statusCode)
   - Returns mapped Relationship object

3. **listRelationships(params?)** - GET to `/v1/relationships`
   - Query params: record_id, source_id, target_id, relationship_type, limit, offset
   - Returns array of mapped Relationship objects

4. **deleteRelationship(id)** - DELETE to `/v1/relationships/:id`
   - Returns void

Added supporting types:
- `RelationshipsListResponse` interface for list endpoint
- `mapToRelationship()` private helper method

### Task 2: Stripe-style Error Mapping
Enhanced error handling to parse Kernel API's Stripe-style error format:

```typescript
interface ApiErrorResponse {
  error: {
    type: string
    code: string
    message: string
    param?: string
    doc_url?: string
  }
}
```

Error type mappings:
| API Error Type | SDK Error Class |
|----------------|-----------------|
| not_found_error | NotFoundError |
| authentication_error | AuthenticationError |
| authorization_error | PermissionDeniedError |
| invalid_request_error | ValidationError |
| conflict_error | AlreadyExistsError |
| rate_limit_error | RateLimitError |
| api_error / default | ProteusError |

The fetch() method now:
1. Attempts to parse JSON response as ApiErrorResponse
2. If error.type exists, maps to appropriate SDK error
3. Falls back to generic errorFromResponse() if parsing fails

## Commits

| Hash | Type | Description |
|------|------|-------------|
| 85386e6 | feat | Implement Relationship HTTP operations |
| 0480f55 | feat | Add Stripe-style API error mapping |

## Key Code

**Relationship methods pattern:**
```typescript
async createRelationship(params: RelationshipCreate): Promise<Relationship> {
  const response = await this.fetch('/v1/relationships', {
    method: 'POST',
    body: JSON.stringify({
      source_id: params.source_id,
      target_id: params.target_id,
      relationship_type: params.relationship_type,
      data: params.data,
    }),
  })
  const data = (await response.json()) as Record<string, unknown>
  return this.mapToRelationship(data)
}
```

**Error mapping pattern:**
```typescript
private mapApiErrorToSdkError(status: number, apiError: ApiErrorResponse['error']): ProteusError {
  switch (apiError.type) {
    case 'not_found_error':
      return new NotFoundError(apiError.message)
    case 'conflict_error':
      return new AlreadyExistsError(apiError.message)
    // ... other mappings
    default:
      return new ProteusError(apiError.message, apiError.code, status)
  }
}
```

## Deviations from Plan

None - plan executed exactly as written.

## Decisions Made

| Decision | Rationale | Impact |
|----------|-----------|--------|
| Parse Stripe-style errors before fallback | Richer error information for debugging | Better DX when Kernel returns structured errors |
| Use existing errorFromResponse as fallback | Graceful degradation for non-JSON responses | Works with any HTTP error |

## Verification

- [x] Build passes: `npm run build` succeeds
- [x] No NotSupportedError throws in Relationship methods
- [x] All 4 Relationship methods use this.fetch() with correct HTTP methods/paths
- [x] mapToRelationship helper exists and converts API response
- [x] Stripe-style API errors mapped to SDK error types
- [x] 409 conflict_error -> AlreadyExistsError
- [x] 500+ api_error -> ProteusError with code and status

## Next Phase Readiness

Phase 07 ProteusAdapter interface is now complete:
- Plan 07-01: ProteusRecord HTTP operations
- Plan 07-02: Relationship HTTP operations + error mapping

ProteusAdapter is ready for Kernel API integration testing when the Kernel exists.
