# Requirements: @proteus/sdk

## v1 Requirements

### TYPES - Type System

- [x] **TYPES-01**: SDK exports ProteusRecord interface matching KERNEL_SCHEMA.md
- [x] **TYPES-02**: SDK exports 7 PrimitiveType literals (entity:person, entity:organization, entity:event, entity:item, entity:content, entity:transaction, entity:relationship)
- [x] **TYPES-03**: SDK exports Visibility type (module_only, brain_enabled, ecosystem, public)
- [x] **TYPES-04**: SDK exports Status type (draft, active, archived, deleted)
- [x] **TYPES-05**: SDK validates module ID format (^module:[a-z0-9_]+$)

### RECORDS - Record Operations

- [ ] **RECORDS-01**: Developer can create a record with primitive_type, record_type, and data
- [ ] **RECORDS-02**: Developer can read a record by ID
- [ ] **RECORDS-03**: Developer can update record data with MERGE behavior (not overwrite)
- [ ] **RECORDS-04**: Developer can update module_data in their own namespace only
- [ ] **RECORDS-05**: Developer can delete a record (soft delete via status)
- [ ] **RECORDS-06**: SDK automatically sets created_by_module on create
- [ ] **RECORDS-07**: SDK automatically updates modified_by_module and modified_at on data updates

### QUERY - Query Operations

- [ ] **QUERY-01**: Developer can query records by primitive_type
- [ ] **QUERY-02**: Developer can query records by record_type
- [ ] **QUERY-03**: Developer can filter records by data fields
- [ ] **QUERY-04**: Developer can paginate results (limit, offset)
- [ ] **QUERY-05**: Developer can sort results by field

### RELATIONS - Relationship Management

- [ ] **RELATIONS-01**: Developer can create a relationship between two records
- [ ] **RELATIONS-02**: Developer can query relationships by record ID
- [ ] **RELATIONS-03**: Developer can delete a relationship

### AUTH - Authentication

- [ ] **AUTH-01**: SDK can authenticate with Kernel using module credentials
- [ ] **AUTH-02**: SDK can get current user session
- [ ] **AUTH-03**: SDK can sign out

### CREDITS - Credits System

- [ ] **CREDITS-01**: Developer can check credit balance
- [ ] **CREDITS-02**: Developer can list credit transactions

### ERRORS - Error Handling

- [x] **ERRORS-01**: SDK provides typed error hierarchy (ProteusError base)
- [x] **ERRORS-02**: SDK throws NetworkError for connection issues
- [x] **ERRORS-03**: SDK throws AuthError for authentication failures
- [x] **ERRORS-04**: SDK throws ValidationError for invalid input
- [x] **ERRORS-05**: SDK throws PermissionError for unauthorized access
- [x] **ERRORS-06**: SDK throws RateLimitError with retry-after info

### MODES - Operation Modes

- [x] **MODES-01**: SDK supports dev mode with in-memory storage
- [x] **MODES-02**: SDK supports standalone mode with custom Supabase
- [x] **MODES-03**: SDK supports proteus mode connected to Kernel
- [x] **MODES-04**: SDK supports tools_only mode for tool exposure

### DX - Developer Experience

- [ ] **DX-01**: SDK is installable via npm install @proteus/sdk
- [ ] **DX-02**: SDK exports all types for TypeScript autocomplete
- [ ] **DX-03**: SDK provides JSDoc comments for all public methods
- [ ] **DX-04**: SDK includes README with quick start guide
- [ ] **DX-05**: SDK has >80% test coverage

## v2 Requirements (Deferred)

- Field-level change tracking
- Conflict detection hooks
- Cross-module permission system
- Record history table
- React/Vue bindings
- CLI tool

## Out of Scope

- Local-first sync — Future phase, not v1
- E2E encryption — Requires key management design
- Multi-tenant SaaS features — Module developer responsibility
- UI components — SDK is data layer only

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| TYPES-01 | 1 | Complete |
| TYPES-02 | 1 | Complete |
| TYPES-03 | 1 | Complete |
| TYPES-04 | 1 | Complete |
| TYPES-05 | 1 | Complete |
| ERRORS-01 | 1 | Complete |
| ERRORS-02 | 1 | Complete |
| ERRORS-03 | 1 | Complete |
| ERRORS-04 | 1 | Complete |
| ERRORS-05 | 1 | Complete |
| ERRORS-06 | 1 | Complete |
| MODES-01 | 1 | Complete |
| MODES-02 | 1 | Complete |
| MODES-03 | 1 | Complete |
| MODES-04 | 1 | Complete |
| RECORDS-01 | 2 | Complete |
| RECORDS-02 | 2 | Complete |
| RECORDS-03 | 2 | Complete |
| RECORDS-04 | 2 | Complete |
| RECORDS-05 | 2 | Complete |
| RECORDS-06 | 2 | Complete |
| RECORDS-07 | 2 | Complete |
| QUERY-01 | 2 | Complete |
| QUERY-02 | 2 | Complete |
| QUERY-03 | 2 | Complete |
| QUERY-04 | 2 | Complete |
| QUERY-05 | 2 | Complete |
| RELATIONS-01 | 2 | Complete |
| RELATIONS-02 | 2 | Complete |
| RELATIONS-03 | 2 | Complete |
| AUTH-01 | 3 | Complete |
| AUTH-02 | 3 | Complete |
| AUTH-03 | 3 | Complete |
| CREDITS-01 | 3 | Complete |
| CREDITS-02 | 3 | Complete |
| DX-01 | 4 | Complete |
| DX-02 | 4 | Complete |
| DX-03 | 4 | Complete |
| DX-04 | 4 | Complete |
| DX-05 | 4 | Complete |

---
*Last updated: 2026-02-08 — All phases complete! v1.0 milestone achieved*
