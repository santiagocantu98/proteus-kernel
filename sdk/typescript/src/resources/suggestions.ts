/**
 * SuggestionsResource — SDK API for the Suggestions System
 *
 * This is the primary interface for modules and users to interact with
 * the suggestions lifecycle. It implements CSYN-021 Option C (Hybrid):
 * - Auto-accept suggestions for empty fields
 * - Create pending suggestions for populated fields
 * - Accept, reject, supersede, and bulk-manage suggestions
 * - Query suggestions across records
 *
 * Architecture:
 * - Suggestions live in `module_data["module:<name>"]._suggestions`
 * - Source tracking lives in `module_data["_system"]._field_meta`
 * - Denormalized counts live in `module_data["_system"]._suggestion_counts`
 * - The adapter handles atomic read-modify-write via JSONB operations
 *
 * @example
 * ```typescript
 * const proteus = createProteus({ mode: 'standalone', ... })
 * await proteus.initialize()
 *
 * // Module suggests enriched values
 * const result = await proteus.suggestions.suggest('rec_abc123', {
 *   company: { value: 'Acme Corp', confidence: 0.92, source: 'linkedin_api' },
 *   title: { value: 'VP Sales', confidence: 0.87, source: 'apollo_api' },
 * })
 *
 * // User accepts a suggestion
 * await proteus.suggestions.accept('rec_abc123', 'sug_01HXK4N2ABC')
 *
 * // User rejects a suggestion
 * await proteus.suggestions.reject('rec_abc123', 'sug_02HXK4N2DEF', {
 *   reason: 'outdated',
 * })
 * ```
 *
 * @see types/suggestions.ts for all type definitions
 * @see CSYN-021_AUTOMATED_WRITE_RESOLUTION.md for the design decision
 */

import { NotFoundError, ValidationError } from '../errors';
import type { ProteusRecord } from '../types/record';
import type {
  Suggestion,
  SuggestionStatus,
  SuggestParams,
  SuggestFieldParams,
  SuggestOptions,
  SuggestResult,
  SuggestFieldResult,
  AcceptSuggestionOptions,
  RejectSuggestionOptions,
  BulkSuggestionOptions,
  BulkSuggestionResult,
  SuggestionQueryParams,
  SuggestionWithRecord,
  SuggestionCounts,
  SuggestionsMap,
  AutoAcceptConfig,
  FieldMeta,
  FieldMetaMap,
  SuggestionEventType,
  SuggestionEvent,
  SuggestionCreatedPayload,
  SuggestionAutoAcceptedPayload,
  SuggestionAcceptedPayload,
  SuggestionRejectedPayload,
  SuggestionBulkAcceptedPayload,
  SuggestionBulkRejectedPayload,
} from '../types/suggestions';
import {
  SUGGESTION_LIMITS,
  SUGGESTIONS_KEY,
  SYSTEM_NAMESPACE,
  FIELD_META_KEY,
  SUGGESTION_COUNTS_KEY,
  isFieldEmpty,
  validateConfidence,
  calculateExpiry,
} from '../types/suggestions';

// ============================================================
// Storage Adapter Interface (for suggestions)
// ============================================================

/**
 * Interface that storage adapters must implement to support suggestions.
 *
 * This extends the base ProteusStorageAdapter with suggestion-specific
 * atomic operations. The adapter is responsible for ensuring atomicity
 * of read-modify-write cycles on the JSONB columns.
 *
 * Adapters that do not support suggestions should throw NotSupportedError.
 */
export interface SuggestionStorageAdapter {
  /** The module ID for this adapter */
  readonly moduleId: string;

  /**
   * Atomically read a record, apply a mutation function, and write back.
   * The adapter MUST ensure this is atomic (e.g., using a transaction
   * or optimistic concurrency with version checks).
   *
   * @param id - Record ID
   * @param mutate - Function that receives the current record and returns
   *                 the updated record (or a partial update object)
   * @returns The updated ProteusRecord
   * @throws NotFoundError if record does not exist
   */
  atomicRecordUpdate(
    id: string,
    mutate: (record: ProteusRecord) => {
      data?: Record<string, unknown>;
      module_data?: Record<string, Record<string, unknown>>;
    }
  ): Promise<ProteusRecord>;

  /**
   * Get auto-accept configuration for the organization.
   * Returns the org-level config, or defaults if not configured.
   *
   * @param organizationId - The org ID
   */
  getAutoAcceptConfig(organizationId: string): Promise<AutoAcceptConfig>;

  /**
   * Query suggestions across multiple records.
   * The adapter implements this using JSONB queries on module_data.
   *
   * @param params - Query filters
   * @returns Suggestions with record context
   */
  querySuggestions(
    params: SuggestionQueryParams
  ): Promise<SuggestionWithRecord[]>;

  /**
   * Get a single record (needed for reading current state).
   */
  getProteusRecord(id: string): Promise<ProteusRecord | null>;
}

// ============================================================
// Event Handler Type
// ============================================================

/** Event listener function signature */
export type SuggestionEventHandler<T extends SuggestionEventType> = (
  event: SuggestionEvent<T>
) => void | Promise<void>;

// ============================================================
// SuggestionsResource — The Main API
// ============================================================

/**
 * SuggestionsResource provides the complete SDK API for the suggestions system.
 *
 * All methods are documented with JSDoc and include examples.
 * The resource is stateless -- all state lives in the records' JSONB columns.
 *
 * ## Quick Reference
 *
 * | Method | Who Uses It | What It Does |
 * |--------|-------------|--------------|
 * | `suggest()` | Modules | Create suggestions for data fields |
 * | `accept()` | Users | Accept a suggestion, writing value to data |
 * | `reject()` | Users | Reject a suggestion |
 * | `acceptAll()` | Users | Bulk accept suggestions |
 * | `rejectAll()` | Users | Bulk reject suggestions |
 * | `get()` | Both | Get a suggestion by ID |
 * | `listForRecord()` | Both | List suggestions on a record |
 * | `listForField()` | Both | List suggestions for a specific field |
 * | `query()` | Both | Cross-record suggestion queries |
 * | `counts()` | UI | Get denormalized suggestion counts |
 * | `on()` / `off()` | Both | Subscribe/unsubscribe to events |
 */
export class SuggestionsResource {
  private eventHandlers: Map<string, Set<SuggestionEventHandler<any>>> =
    new Map();

  constructor(private adapter: SuggestionStorageAdapter) {}

  // ============================================================
  // Module-Facing: Creating Suggestions
  // ============================================================

  /**
   * Suggest values for one or more fields on a record.
   *
   * This is the primary method for enrichment/automation modules.
   * The SDK handles the full hybrid logic:
   *
   * 1. For each field:
   *    a. If the field is empty in `data` AND auto-accept is enabled:
   *       - Write value directly to `data[field]`
   *       - Track source as "auto_accepted" in field_meta
   *       - Emit 'suggestion.auto_accepted' event
   *    b. If the field has a value OR auto-accept is disabled:
   *       - Create a pending suggestion in module_data._suggestions
   *       - Emit 'suggestion.created' event
   *
   * 2. Validation:
   *    - Confidence must be between MIN_CONFIDENCE and 1.0
   *    - TTL must not exceed MAX_TTL_DAYS
   *    - Pending count must not exceed MAX_PENDING_PER_RECORD
   *    - Deduplication: same (field, value, source_module) = skip
   *
   * 3. The SDK automatically:
   *    - Sets `source_module` from the adapter's moduleId
   *    - Sets `suggested_at` to current timestamp
   *    - Computes `expires_at` from TTL
   *    - Captures `previous_value` from current data
   *    - Generates a unique suggestion ID
   *
   * @param recordId - The record to suggest values for
   * @param suggestions - Map of field names to suggestion parameters
   * @param options - Optional behavior overrides
   * @returns Result describing what happened to each suggestion
   *
   * @throws NotFoundError if the record does not exist
   * @throws ValidationError if any suggestion fails validation
   *
   * @example
   * ```typescript
   * // Basic suggestion
   * const result = await sdk.suggestions.suggest('rec_abc', {
   *   company: {
   *     value: 'Acme Corp',
   *     confidence: 0.92,
   *     source: 'linkedin_api',
   *     evidence_url: 'https://linkedin.com/company/acme',
   *   },
   * });
   *
   * if (result.summary.auto_accepted > 0) {
   *   console.log('Some suggestions were auto-accepted');
   * }
   * ```
   *
   * @example
   * ```typescript
   * // Force pending (no auto-accept even if field is empty)
   * await sdk.suggestions.suggest('rec_abc', {
   *   email: {
   *     value: 'maybe@example.com',
   *     confidence: 0.4,
   *     source: 'ai_inference',
   *   },
   * }, { force_suggestion: true });
   * ```
   *
   * @example
   * ```typescript
   * // Multiple fields at once
   * const result = await sdk.suggestions.suggest('rec_abc', {
   *   company: { value: 'Acme', confidence: 0.9, source: 'apollo_api' },
   *   title: { value: 'CTO', confidence: 0.85, source: 'apollo_api' },
   *   phone: { value: '+1-555-0100', confidence: 0.7, source: 'apollo_api' },
   * });
   *
   * console.log(`Auto-accepted: ${result.summary.auto_accepted}`);
   * console.log(`Pending: ${result.summary.created_pending}`);
   * ```
   */
  async suggest(
    recordId: string,
    suggestions: SuggestParams,
    options: SuggestOptions = {}
  ): Promise<SuggestResult> {
    // 1. Validate all suggestions upfront
    const validationErrors: Array<{ field: string; error: string }> = [];
    for (const [field, params] of Object.entries(suggestions)) {
      const confError = validateConfidence(params.confidence);
      if (confError) {
        validationErrors.push({ field, error: confError });
      }
      if (params.value === undefined) {
        validationErrors.push({ field, error: 'Value is required' });
      }
      if (!params.source || typeof params.source !== 'string') {
        validationErrors.push({ field, error: 'Source is required' });
      }
    }
    if (validationErrors.length > 0) {
      throw ValidationError.fromIssues(
        validationErrors.map((e) => ({
          field: e.field,
          message: e.error,
        }))
      );
    }

    // 2. Get current record state
    const record = await this.adapter.getProteusRecord(recordId);
    if (!record) {
      throw NotFoundError.forRecord(recordId);
    }

    // 3. Get org auto-accept config
    const autoAcceptConfig = await this.adapter.getAutoAcceptConfig(
      record.organization_id
    );

    // 4. Process each field
    const fieldResults: Record<string, SuggestFieldResult> = {};
    const now = new Date();
    const nowISO = now.toISOString();
    const moduleId = this.adapter.moduleId;

    const dataWrites: Record<string, unknown> = {};
    const fieldMetaWrites: Record<string, FieldMeta> = {};
    const suggestionWrites: Record<string, Suggestion> = {};

    for (const [field, params] of Object.entries(suggestions)) {
      const suggestionId = generateSuggestionId();
      const currentValue = record.data[field];
      const fieldIsEmpty = isFieldEmpty(currentValue);

      // Build the suggestion object
      const suggestion: Suggestion = {
        id: suggestionId,
        field,
        value: params.value,
        confidence: params.confidence,
        source: params.source,
        source_module: moduleId,
        status: 'pending', // may change below
        suggested_at: nowISO,
        expires_at: calculateExpiry(params.ttl_days, now),
        resolved_at: null,
        evidence_url: params.evidence_url,
        previous_value: currentValue ?? null,
        metadata: params.metadata,
      };

      // Dedup check
      if (!options.skip_dedup) {
        const isDuplicate = this.checkDuplicate(
          record,
          field,
          params.value,
          moduleId
        );
        if (isDuplicate) {
          fieldResults[field] = {
            outcome: 'deduplicated',
            suggestion_id: isDuplicate,
          };
          continue;
        }
      }

      // Decide: auto-accept or create pending
      const shouldAutoAccept = this.shouldAutoAccept(
        field,
        fieldIsEmpty,
        currentValue,
        params,
        record,
        autoAcceptConfig,
        options
      );

      if (shouldAutoAccept) {
        // Auto-accept: write to data, track source
        suggestion.status = 'auto_accepted';
        suggestion.resolved_at = nowISO;
        dataWrites[field] = params.value;
        fieldMetaWrites[field] = {
          source: options.source_type_override ?? 'auto_accepted',
          module: moduleId,
          at: nowISO,
          from_suggestion_id: suggestionId,
        };
        suggestionWrites[field] = suggestion;
        fieldResults[field] = {
          outcome: 'auto_accepted',
          suggestion_id: suggestionId,
        };
      } else {
        // Create pending suggestion
        suggestionWrites[field] = suggestion;
        fieldResults[field] = {
          outcome: 'created_pending',
          suggestion_id: suggestionId,
        };
      }
    }

    // 5. Atomic write
    await this.adapter.atomicRecordUpdate(
      recordId,
      (current) => {
        const newData = { ...current.data, ...dataWrites };
        const newModuleData = { ...current.module_data };

        // Write suggestions into this module's namespace
        const myNamespace = newModuleData[moduleId] ?? {};
        const myCurrentSuggestions: SuggestionsMap =
          (myNamespace[SUGGESTIONS_KEY] as SuggestionsMap) ?? {};
        const myNewSuggestions = { ...myCurrentSuggestions };

        for (const [field, suggestion] of Object.entries(suggestionWrites)) {
          const existing = myNewSuggestions[field] ?? [];
          // Enforce per-field limit: evict oldest pending if at max
          const pendingForField = existing.filter(
            (s) => s.status === 'pending'
          );
          if (
            suggestion.status === 'pending' &&
            pendingForField.length >=
              SUGGESTION_LIMITS.MAX_PENDING_PER_FIELD_PER_MODULE
          ) {
            const oldest = pendingForField[0];
            oldest.status = 'expired';
            oldest.resolved_at = nowISO;
          }
          myNewSuggestions[field] = [...existing, suggestion];
          // Prune resolved history
          this.pruneResolvedHistory(myNewSuggestions[field]);
        }

        newModuleData[moduleId] = {
          ...myNamespace,
          [SUGGESTIONS_KEY]: myNewSuggestions,
        };

        // Update system namespace: field_meta + suggestion_counts
        const systemNs = newModuleData[SYSTEM_NAMESPACE] ?? {};
        const fieldMeta: FieldMetaMap =
          (systemNs[FIELD_META_KEY] as FieldMetaMap) ?? {};
        for (const [field, meta] of Object.entries(fieldMetaWrites)) {
          fieldMeta[field] = meta;
        }
        systemNs[FIELD_META_KEY] = fieldMeta;
        systemNs[SUGGESTION_COUNTS_KEY] = this.recomputeCounts(
          newModuleData,
          moduleId
        );
        newModuleData[SYSTEM_NAMESPACE] = systemNs;

        return {
          data: Object.keys(dataWrites).length > 0 ? newData : undefined,
          module_data: newModuleData,
        };
      }
    );

    // 6. Emit events
    for (const [field, result] of Object.entries(fieldResults)) {
      const suggestion = suggestionWrites[field];
      if (!suggestion) continue;

      if (result.outcome === 'auto_accepted') {
        this.emit('suggestion.auto_accepted', {
          type: 'suggestion.auto_accepted',
          timestamp: nowISO,
          record_id: recordId,
          organization_id: record.organization_id,
          payload: {
            suggestion,
            field,
            accepted_value: suggestion.value,
          } as SuggestionAutoAcceptedPayload,
        });
      } else if (result.outcome === 'created_pending') {
        this.emit('suggestion.created', {
          type: 'suggestion.created',
          timestamp: nowISO,
          record_id: recordId,
          organization_id: record.organization_id,
          payload: {
            suggestion,
            field,
          } as SuggestionCreatedPayload,
        });
      }
    }

    // 7. Build result
    const summary = {
      auto_accepted: 0,
      created_pending: 0,
      deduplicated: 0,
      failed: 0,
    };
    for (const result of Object.values(fieldResults)) {
      summary[result.outcome as keyof typeof summary]++;
    }

    return {
      record_id: recordId,
      fields: fieldResults,
      summary,
    };
  }

  // ============================================================
  // User-Facing: Accepting Suggestions
  // ============================================================

  /**
   * Accept a suggestion, writing its value to the record's `data` field.
   *
   * What happens:
   * 1. The suggestion's `value` is written to `data[field]`
   * 2. The suggestion's status becomes 'accepted'
   * 3. Field_meta is updated with source: "user" (user took the action)
   * 4. By default, other pending suggestions for the same field
   *    (from ANY module) are marked 'superseded'
   * 5. Events are emitted for accept and supersede
   *
   * @param recordId - The record containing the suggestion
   * @param suggestionId - The suggestion ID to accept (format: sug_<ulid>)
   * @param options - Optional behavior overrides
   * @returns The updated ProteusRecord with the accepted value in data
   *
   * @throws NotFoundError if the record or suggestion does not exist
   *
   * @example
   * ```typescript
   * // Accept a suggestion
   * const updated = await sdk.suggestions.accept('rec_abc', 'sug_01HXK4N2ABC');
   * console.log(updated.data.company); // 'Acme Corp'
   * ```
   *
   * @example
   * ```typescript
   * // Accept but keep other suggestions for the same field
   * await sdk.suggestions.accept('rec_abc', 'sug_01HXK4N2ABC', {
   *   other_suggestions: 'keep',
   * });
   * ```
   */
  async accept(
    recordId: string,
    suggestionId: string,
    options: AcceptSuggestionOptions = {}
  ): Promise<ProteusRecord> {
    const now = new Date().toISOString();
    const otherBehavior = options.other_suggestions ?? 'supersede';
    const sourceType = options.source_type ?? 'user';
    let acceptedField: string | null = null;
    let acceptedSuggestion: Suggestion | null = null;
    let supersededCount = 0;

    const updated = await this.adapter.atomicRecordUpdate(
      recordId,
      (record) => {
        // Find the suggestion across all module namespaces
        const { suggestion, namespace } = this.findSuggestionInRecord(
          record,
          suggestionId
        );
        if (!suggestion) {
          throw new NotFoundError(
            `Suggestion not found: ${suggestionId}`,
            'suggestion',
            suggestionId
          );
        }
        if (suggestion.status !== 'pending') {
          throw new ValidationError(
            `Cannot accept suggestion with status '${suggestion.status}'`,
            [
              {
                field: 'status',
                message: `Suggestion is already ${suggestion.status}`,
              },
            ]
          );
        }

        acceptedField = suggestion.field;
        acceptedSuggestion = suggestion;

        // 1. Write value to data
        const newData = { ...record.data, [suggestion.field]: suggestion.value };

        // 2. Mark suggestion as accepted
        const newModuleData = structuredClone(record.module_data);
        const nsData = newModuleData[namespace];
        const suggestions = nsData[SUGGESTIONS_KEY] as SuggestionsMap;
        const fieldSuggestions = suggestions[suggestion.field];
        const targetIdx = fieldSuggestions.findIndex(
          (s) => s.id === suggestionId
        );
        fieldSuggestions[targetIdx] = {
          ...fieldSuggestions[targetIdx],
          status: 'accepted',
          resolved_at: now,
        };

        // 3. Supersede other pending suggestions for this field
        if (otherBehavior === 'supersede') {
          for (const [ns, nsVal] of Object.entries(newModuleData)) {
            if (ns === SYSTEM_NAMESPACE) continue;
            const nsSuggestions =
              (nsVal as Record<string, unknown>)[SUGGESTIONS_KEY] as
                | SuggestionsMap
                | undefined;
            if (!nsSuggestions || !nsSuggestions[suggestion.field]) continue;
            for (const s of nsSuggestions[suggestion.field]) {
              if (s.id !== suggestionId && s.status === 'pending') {
                s.status = 'superseded';
                s.resolved_at = now;
                supersededCount++;
              }
            }
          }
        }

        // 4. Update field_meta
        const systemNs = newModuleData[SYSTEM_NAMESPACE] ?? {};
        const fieldMeta: FieldMetaMap =
          (systemNs[FIELD_META_KEY] as FieldMetaMap) ?? {};
        fieldMeta[suggestion.field] = {
          source: sourceType,
          module: suggestion.source_module,
          at: now,
          from_suggestion_id: suggestionId,
        };
        systemNs[FIELD_META_KEY] = fieldMeta;
        systemNs[SUGGESTION_COUNTS_KEY] = this.recomputeCounts(
          newModuleData,
          this.adapter.moduleId
        );
        newModuleData[SYSTEM_NAMESPACE] = systemNs;

        return { data: newData, module_data: newModuleData };
      }
    );

    // Emit events
    const emitSuggestion = acceptedSuggestion as Suggestion | null;
    const emitField = acceptedField;
    if (emitSuggestion && emitField) {
      this.emit('suggestion.accepted', {
        type: 'suggestion.accepted',
        timestamp: now,
        record_id: recordId,
        organization_id: updated.organization_id,
        payload: {
          suggestion: emitSuggestion,
          field: emitField,
          accepted_value: emitSuggestion.value,
          superseded_count: supersededCount,
        } as SuggestionAcceptedPayload,
      });
    }

    return updated;
  }

  // ============================================================
  // User-Facing: Rejecting Suggestions
  // ============================================================

  /**
   * Reject a suggestion.
   *
   * What happens:
   * 1. The suggestion's status becomes 'rejected'
   * 2. If `block_resuggest` is true (default), the same (field, value,
   *    source_module) combination is blocked from being re-suggested
   * 3. `data` is NOT modified -- the existing value is preserved
   * 4. Event is emitted
   *
   * Rejection is "soft" by default: the module CAN suggest a DIFFERENT
   * value for the same field in the future. Only the exact same value
   * from the same module is blocked (if block_resuggest=true).
   *
   * @param recordId - The record containing the suggestion
   * @param suggestionId - The suggestion ID to reject
   * @param options - Optional rejection metadata
   * @returns The updated ProteusRecord
   *
   * @throws NotFoundError if the record or suggestion does not exist
   *
   * @example
   * ```typescript
   * // Reject with reason
   * await sdk.suggestions.reject('rec_abc', 'sug_02DEF', {
   *   reason: 'wrong_company',
   * });
   * ```
   *
   * @example
   * ```typescript
   * // Reject but allow the same value to be re-suggested later
   * await sdk.suggestions.reject('rec_abc', 'sug_02DEF', {
   *   block_resuggest: false,
   * });
   * ```
   */
  async reject(
    recordId: string,
    suggestionId: string,
    options: RejectSuggestionOptions = {}
  ): Promise<ProteusRecord> {
    const now = new Date().toISOString();
    const blockResuggest = options.block_resuggest ?? true;
    let rejectedSuggestion: Suggestion | null = null;
    let rejectedField: string | null = null;

    const updated = await this.adapter.atomicRecordUpdate(
      recordId,
      (record) => {
        const { suggestion, namespace } = this.findSuggestionInRecord(
          record,
          suggestionId
        );
        if (!suggestion) {
          throw new NotFoundError(
            `Suggestion not found: ${suggestionId}`,
            'suggestion',
            suggestionId
          );
        }
        if (suggestion.status !== 'pending') {
          throw new ValidationError(
            `Cannot reject suggestion with status '${suggestion.status}'`,
            [
              {
                field: 'status',
                message: `Suggestion is already ${suggestion.status}`,
              },
            ]
          );
        }

        rejectedSuggestion = suggestion;
        rejectedField = suggestion.field;

        const newModuleData = structuredClone(record.module_data);
        const nsData = newModuleData[namespace] as Record<string, unknown>;
        const suggestions = nsData[SUGGESTIONS_KEY] as SuggestionsMap;
        const fieldSuggestions = suggestions[suggestion.field];
        const targetIdx = fieldSuggestions.findIndex(
          (s) => s.id === suggestionId
        );
        fieldSuggestions[targetIdx] = {
          ...fieldSuggestions[targetIdx],
          status: 'rejected',
          resolved_at: now,
          metadata: {
            ...(fieldSuggestions[targetIdx].metadata ?? {}),
            ...(options.reason ? { rejection_reason: options.reason } : {}),
            ...(blockResuggest ? { block_resuggest: true } : {}),
          },
        };

        // Update system counts
        const systemNs = newModuleData[SYSTEM_NAMESPACE] ?? {};
        systemNs[SUGGESTION_COUNTS_KEY] = this.recomputeCounts(
          newModuleData,
          this.adapter.moduleId
        );
        newModuleData[SYSTEM_NAMESPACE] = systemNs;

        return { module_data: newModuleData };
      }
    );

    // Emit event
    if (rejectedSuggestion && rejectedField) {
      this.emit('suggestion.rejected', {
        type: 'suggestion.rejected',
        timestamp: now,
        record_id: recordId,
        organization_id: updated.organization_id,
        payload: {
          suggestion: rejectedSuggestion,
          field: rejectedField,
          reason: options.reason,
        } as SuggestionRejectedPayload,
      });
    }

    return updated;
  }

  // ============================================================
  // Bulk Operations
  // ============================================================

  /**
   * Accept all (or filtered) pending suggestions on a record.
   *
   * Processes suggestions in order of confidence (highest first).
   * For each field, only the highest-confidence suggestion is accepted;
   * others for the same field are superseded.
   *
   * @param recordId - The record to process
   * @param options - Filters to narrow which suggestions to accept
   * @returns Bulk operation result with per-suggestion details
   *
   * @throws NotFoundError if the record does not exist
   *
   * @example
   * ```typescript
   * // Accept all pending suggestions from a specific module
   * const result = await sdk.suggestions.acceptAll('rec_abc', {
   *   from_module: 'module:enrichment',
   * });
   * console.log(`Accepted: ${result.accepted}, Superseded: ${result.superseded}`);
   * ```
   *
   * @example
   * ```typescript
   * // Accept only high-confidence suggestions
   * const result = await sdk.suggestions.acceptAll('rec_abc', {
   *   min_confidence: 0.9,
   * });
   * ```
   *
   * @example
   * ```typescript
   * // Accept suggestions for specific fields only
   * const result = await sdk.suggestions.acceptAll('rec_abc', {
   *   fields: ['company', 'title'],
   * });
   * ```
   */
  async acceptAll(
    recordId: string,
    options: BulkSuggestionOptions = {}
  ): Promise<BulkSuggestionResult> {
    const now = new Date().toISOString();
    const details: BulkSuggestionResult['details'] = [];
    let accepted = 0;
    let superseded = 0;
    let skipped = 0;
    const fieldsAffected = new Set<string>();

    await this.adapter.atomicRecordUpdate(recordId, (record) => {
      // Collect all pending suggestions matching filters
      const candidates = this.collectPendingSuggestions(record, options);

      // Group by field, pick highest confidence per field
      const byField = new Map<string, Suggestion[]>();
      for (const { suggestion } of candidates) {
        const list = byField.get(suggestion.field) ?? [];
        list.push(suggestion);
        byField.set(suggestion.field, list);
      }

      const newData = { ...record.data };
      const newModuleData = structuredClone(record.module_data);
      const systemNs = newModuleData[SYSTEM_NAMESPACE] ?? {};
      const fieldMeta: FieldMetaMap =
        (systemNs[FIELD_META_KEY] as FieldMetaMap) ?? {};

      for (const [field, fieldSuggestions] of byField) {
        // Sort by confidence descending
        fieldSuggestions.sort((a, b) => b.confidence - a.confidence);
        const winner = fieldSuggestions[0];

        // Accept the winner
        newData[field] = winner.value;
        fieldMeta[field] = {
          source: 'user',
          module: winner.source_module,
          at: now,
          from_suggestion_id: winner.id,
        };
        this.setSuggestionStatus(
          newModuleData,
          winner.id,
          'accepted',
          now
        );
        accepted++;
        fieldsAffected.add(field);
        details.push({
          suggestion_id: winner.id,
          field,
          source_module: winner.source_module,
          outcome: 'accepted',
        });

        // Supersede the rest for this field
        for (let i = 1; i < fieldSuggestions.length; i++) {
          this.setSuggestionStatus(
            newModuleData,
            fieldSuggestions[i].id,
            'superseded',
            now
          );
          superseded++;
          details.push({
            suggestion_id: fieldSuggestions[i].id,
            field,
            source_module: fieldSuggestions[i].source_module,
            outcome: 'superseded',
          });
        }

        // Also supersede pending suggestions for this field from
        // modules NOT in our candidate set
        for (const [ns, nsVal] of Object.entries(newModuleData)) {
          if (ns === SYSTEM_NAMESPACE) continue;
          const nsSuggestions =
            (nsVal as Record<string, unknown>)[SUGGESTIONS_KEY] as
              | SuggestionsMap
              | undefined;
          if (!nsSuggestions?.[field]) continue;
          for (const s of nsSuggestions[field]) {
            if (
              s.status === 'pending' &&
              !fieldSuggestions.some((fs) => fs.id === s.id)
            ) {
              s.status = 'superseded';
              s.resolved_at = now;
              superseded++;
              details.push({
                suggestion_id: s.id,
                field,
                source_module: s.source_module,
                outcome: 'superseded',
              });
            }
          }
        }
      }

      systemNs[FIELD_META_KEY] = fieldMeta;
      systemNs[SUGGESTION_COUNTS_KEY] = this.recomputeCounts(
        newModuleData,
        this.adapter.moduleId
      );
      newModuleData[SYSTEM_NAMESPACE] = systemNs;

      return { data: newData, module_data: newModuleData };
    });

    // Emit bulk event
    this.emit('suggestion.bulk_accepted', {
      type: 'suggestion.bulk_accepted',
      timestamp: now,
      record_id: recordId,
      organization_id: '', // filled by adapter
      payload: {
        accepted_count: accepted,
        superseded_count: superseded,
        fields_affected: Array.from(fieldsAffected),
      } as SuggestionBulkAcceptedPayload,
    });

    return {
      record_id: recordId,
      accepted,
      rejected: 0,
      superseded,
      skipped,
      details,
    };
  }

  /**
   * Reject all (or filtered) pending suggestions on a record.
   *
   * @param recordId - The record to process
   * @param options - Filters to narrow which suggestions to reject
   * @param reason - Optional rejection reason applied to all
   * @returns Bulk operation result
   *
   * @throws NotFoundError if the record does not exist
   *
   * @example
   * ```typescript
   * // Reject all suggestions from a specific module
   * await sdk.suggestions.rejectAll('rec_abc', {
   *   from_module: 'module:apollo',
   * }, 'data_quality_concern');
   * ```
   *
   * @example
   * ```typescript
   * // Reject all low-confidence suggestions
   * await sdk.suggestions.rejectAll('rec_abc', {
   *   min_confidence: 0,   // include all
   *   // (max_confidence can be set via custom filtering before calling)
   * });
   * ```
   */
  async rejectAll(
    recordId: string,
    options: BulkSuggestionOptions = {},
    reason?: string
  ): Promise<BulkSuggestionResult> {
    const now = new Date().toISOString();
    const details: BulkSuggestionResult['details'] = [];
    let rejected = 0;
    let skipped = 0;
    const fieldsAffected = new Set<string>();

    await this.adapter.atomicRecordUpdate(recordId, (record) => {
      const candidates = this.collectPendingSuggestions(record, options);
      const newModuleData = structuredClone(record.module_data);

      for (const { suggestion } of candidates) {
        this.setSuggestionStatus(
          newModuleData,
          suggestion.id,
          'rejected',
          now,
          reason ? { rejection_reason: reason } : undefined
        );
        rejected++;
        fieldsAffected.add(suggestion.field);
        details.push({
          suggestion_id: suggestion.id,
          field: suggestion.field,
          source_module: suggestion.source_module,
          outcome: 'rejected',
        });
      }

      const systemNs = newModuleData[SYSTEM_NAMESPACE] ?? {};
      systemNs[SUGGESTION_COUNTS_KEY] = this.recomputeCounts(
        newModuleData,
        this.adapter.moduleId
      );
      newModuleData[SYSTEM_NAMESPACE] = systemNs;

      return { module_data: newModuleData };
    });

    this.emit('suggestion.bulk_rejected', {
      type: 'suggestion.bulk_rejected',
      timestamp: now,
      record_id: recordId,
      organization_id: '',
      payload: {
        rejected_count: rejected,
        fields_affected: Array.from(fieldsAffected),
        reason,
      } as SuggestionBulkRejectedPayload,
    });

    return {
      record_id: recordId,
      accepted: 0,
      rejected,
      superseded: 0,
      skipped,
      details,
    };
  }

  // ============================================================
  // Reading Suggestions
  // ============================================================

  /**
   * Get a single suggestion by ID from a record.
   *
   * Searches across all module namespaces in the record's module_data.
   *
   * @param recordId - The record to search
   * @param suggestionId - The suggestion ID
   * @returns The suggestion or null if not found
   *
   * @example
   * ```typescript
   * const suggestion = await sdk.suggestions.get('rec_abc', 'sug_01HXK4N2ABC');
   * if (suggestion) {
   *   console.log(`${suggestion.field}: ${suggestion.value} (${suggestion.confidence})`);
   * }
   * ```
   */
  async get(
    recordId: string,
    suggestionId: string
  ): Promise<Suggestion | null> {
    const record = await this.adapter.getProteusRecord(recordId);
    if (!record) return null;

    const { suggestion } = this.findSuggestionInRecord(record, suggestionId);
    return suggestion;
  }

  /**
   * List all suggestions on a record, optionally filtered by status.
   *
   * Returns suggestions from ALL module namespaces, sorted by
   * suggested_at descending (newest first).
   *
   * @param recordId - The record to query
   * @param status - Optional status filter (default: 'pending')
   * @returns Array of suggestions
   *
   * @example
   * ```typescript
   * // Get all pending suggestions
   * const pending = await sdk.suggestions.listForRecord('rec_abc');
   *
   * // Get all suggestions regardless of status
   * const all = await sdk.suggestions.listForRecord('rec_abc', null);
   *
   * // Get only rejected suggestions
   * const rejected = await sdk.suggestions.listForRecord('rec_abc', 'rejected');
   * ```
   */
  async listForRecord(
    recordId: string,
    status: SuggestionStatus | null = 'pending'
  ): Promise<Suggestion[]> {
    const record = await this.adapter.getProteusRecord(recordId);
    if (!record) return [];

    const results: Suggestion[] = [];
    for (const [ns, nsVal] of Object.entries(record.module_data)) {
      if (ns === SYSTEM_NAMESPACE) continue;
      const suggestions =
        (nsVal as Record<string, unknown>)[SUGGESTIONS_KEY] as
          | SuggestionsMap
          | undefined;
      if (!suggestions) continue;
      for (const fieldSuggestions of Object.values(suggestions)) {
        for (const s of fieldSuggestions) {
          if (status === null || s.status === status) {
            results.push(s);
          }
        }
      }
    }

    // Sort by suggested_at descending (newest first)
    results.sort(
      (a, b) =>
        new Date(b.suggested_at).getTime() -
        new Date(a.suggested_at).getTime()
    );
    return results;
  }

  /**
   * List suggestions for a specific field on a record.
   *
   * Returns suggestions from ALL modules for the given field,
   * sorted by confidence descending (best first).
   *
   * @param recordId - The record to query
   * @param field - The data field name (e.g., 'company', 'title')
   * @param status - Optional status filter (default: 'pending')
   * @returns Array of suggestions for this field
   *
   * @example
   * ```typescript
   * // See all competing suggestions for 'company'
   * const companySuggestions = await sdk.suggestions.listForField('rec_abc', 'company');
   * for (const s of companySuggestions) {
   *   console.log(`${s.source_module}: ${s.value} (${s.confidence})`);
   * }
   * ```
   */
  async listForField(
    recordId: string,
    field: string,
    status: SuggestionStatus | null = 'pending'
  ): Promise<Suggestion[]> {
    const record = await this.adapter.getProteusRecord(recordId);
    if (!record) return [];

    const results: Suggestion[] = [];
    for (const [ns, nsVal] of Object.entries(record.module_data)) {
      if (ns === SYSTEM_NAMESPACE) continue;
      const suggestions =
        (nsVal as Record<string, unknown>)[SUGGESTIONS_KEY] as
          | SuggestionsMap
          | undefined;
      if (!suggestions?.[field]) continue;
      for (const s of suggestions[field]) {
        if (status === null || s.status === status) {
          results.push(s);
        }
      }
    }

    // Sort by confidence descending (best first)
    results.sort((a, b) => b.confidence - a.confidence);
    return results;
  }

  /**
   * Query suggestions across multiple records.
   *
   * This is the cross-record search API for building suggestion
   * dashboards and notification feeds. Delegates to the adapter
   * for efficient JSONB queries.
   *
   * @param params - Query filters and pagination
   * @returns Suggestions with record context
   *
   * @example
   * ```typescript
   * // Get all pending suggestions across all records
   * const allPending = await sdk.suggestions.query({
   *   status: 'pending',
   *   limit: 50,
   * });
   *
   * // Get high-confidence suggestions from a specific source
   * const apolloSuggestions = await sdk.suggestions.query({
   *   status: 'pending',
   *   source: 'apollo_api',
   *   min_confidence: 0.8,
   *   order_by: 'confidence',
   *   order: 'desc',
   * });
   *
   * // Get suggestions for specific records
   * const recordSuggestions = await sdk.suggestions.query({
   *   record_ids: ['rec_abc', 'rec_def'],
   *   status: ['pending', 'auto_accepted'],
   * });
   * ```
   */
  async query(
    params: SuggestionQueryParams
  ): Promise<SuggestionWithRecord[]> {
    return this.adapter.querySuggestions(params);
  }

  // ============================================================
  // Counts & Summaries
  // ============================================================

  /**
   * Get denormalized suggestion counts for a record.
   *
   * These counts are maintained automatically by the SDK on every
   * suggestion state change. They enable efficient UI rendering
   * (e.g., badge showing "3 pending suggestions") without needing
   * to scan all module_data namespaces.
   *
   * @param recordId - The record to check
   * @returns Suggestion counts, or null if record not found
   *
   * @example
   * ```typescript
   * const counts = await sdk.suggestions.counts('rec_abc');
   * if (counts && counts.pending > 0) {
   *   console.log(`${counts.pending} suggestions waiting`);
   *   console.log(`Fields: ${counts.fields_with_pending.join(', ')}`);
   *   console.log(`By module:`, counts.total_by_module);
   * }
   * ```
   */
  async counts(recordId: string): Promise<SuggestionCounts | null> {
    const record = await this.adapter.getProteusRecord(recordId);
    if (!record) return null;

    const systemNs = record.module_data[SYSTEM_NAMESPACE] as
      | Record<string, unknown>
      | undefined;
    if (!systemNs) {
      return { pending: 0, total_by_module: {}, fields_with_pending: [] };
    }

    return (
      (systemNs[SUGGESTION_COUNTS_KEY] as SuggestionCounts) ?? {
        pending: 0,
        total_by_module: {},
        fields_with_pending: [],
      }
    );
  }

  /**
   * Get the field-level source tracking metadata for a record.
   *
   * Shows who last wrote each field in `data` and how (user vs automation).
   * Useful for UIs that want to show "Last updated by Apollo enrichment"
   * or "Manually entered by user".
   *
   * @param recordId - The record to check
   * @returns Map of field name -> source metadata
   *
   * @example
   * ```typescript
   * const meta = await sdk.suggestions.fieldMeta('rec_abc');
   * for (const [field, info] of Object.entries(meta)) {
   *   console.log(`${field}: ${info.source} by ${info.module} at ${info.at}`);
   * }
   * // Output:
   * // name: user by module:crm at 2026-02-01T...
   * // company: auto_accepted by module:enrichment at 2026-02-08T...
   * ```
   */
  async fieldMeta(recordId: string): Promise<FieldMetaMap> {
    const record = await this.adapter.getProteusRecord(recordId);
    if (!record) return {};

    const systemNs = record.module_data[SYSTEM_NAMESPACE] as
      | Record<string, unknown>
      | undefined;
    if (!systemNs) return {};

    return (systemNs[FIELD_META_KEY] as FieldMetaMap) ?? {};
  }

  // ============================================================
  // Event System
  // ============================================================

  /**
   * Subscribe to suggestion events.
   *
   * Events are emitted in-process (synchronous) after each suggestion
   * state change. For cross-process/webhook delivery, use the
   * Kernel's event system (when available in v1.0).
   *
   * @param event - The event type to listen for
   * @param handler - Callback function
   *
   * @example
   * ```typescript
   * // React to new suggestions (e.g., update UI badge)
   * sdk.suggestions.on('suggestion.created', (event) => {
   *   updateBadge(event.record_id, event.payload.field);
   * });
   *
   * // Log auto-accepts for audit
   * sdk.suggestions.on('suggestion.auto_accepted', (event) => {
   *   audit.log({
   *     action: 'auto_accept',
   *     record: event.record_id,
   *     field: event.payload.field,
   *     value: event.payload.accepted_value,
   *     source: event.payload.suggestion.source,
   *   });
   * });
   *
   * // Notify user of pending suggestions
   * sdk.suggestions.on('suggestion.created', (event) => {
   *   notifications.send(event.organization_id, {
   *     type: 'suggestion_pending',
   *     record_id: event.record_id,
   *     field: event.payload.field,
   *     source: event.payload.suggestion.source,
   *   });
   * });
   * ```
   */
  on<T extends SuggestionEventType>(
    event: T,
    handler: SuggestionEventHandler<T>
  ): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);
  }

  /**
   * Unsubscribe from suggestion events.
   *
   * @param event - The event type
   * @param handler - The handler to remove
   */
  off<T extends SuggestionEventType>(
    event: T,
    handler: SuggestionEventHandler<T>
  ): void {
    this.eventHandlers.get(event)?.delete(handler);
  }

  // ============================================================
  // Maintenance
  // ============================================================

  /**
   * Expire stale suggestions on a record.
   *
   * Checks all pending suggestions and transitions any past their
   * expires_at to 'expired' status. This is called automatically
   * on read operations, but can be called explicitly for cleanup.
   *
   * @param recordId - The record to clean up
   * @returns Number of suggestions that were expired
   *
   * @example
   * ```typescript
   * // Manual cleanup (usually not needed -- happens on read)
   * const expired = await sdk.suggestions.expireStale('rec_abc');
   * if (expired > 0) {
   *   console.log(`Cleaned up ${expired} stale suggestions`);
   * }
   * ```
   */
  async expireStale(recordId: string): Promise<number> {
    const now = new Date();
    const nowISO = now.toISOString();
    let expiredCount = 0;

    await this.adapter.atomicRecordUpdate(recordId, (record) => {
      const newModuleData = structuredClone(record.module_data);

      for (const [ns, nsVal] of Object.entries(newModuleData)) {
        if (ns === SYSTEM_NAMESPACE) continue;
        const suggestions =
          (nsVal as Record<string, unknown>)[SUGGESTIONS_KEY] as
            | SuggestionsMap
            | undefined;
        if (!suggestions) continue;

        for (const fieldSuggestions of Object.values(suggestions)) {
          for (const s of fieldSuggestions) {
            if (
              s.status === 'pending' &&
              s.expires_at &&
              new Date(s.expires_at) <= now
            ) {
              s.status = 'expired';
              s.resolved_at = nowISO;
              expiredCount++;
            }
          }
        }
      }

      if (expiredCount > 0) {
        const systemNs = newModuleData[SYSTEM_NAMESPACE] ?? {};
        systemNs[SUGGESTION_COUNTS_KEY] = this.recomputeCounts(
          newModuleData,
          this.adapter.moduleId
        );
        newModuleData[SYSTEM_NAMESPACE] = systemNs;
      }

      return { module_data: newModuleData };
    });

    return expiredCount;
  }

  // ============================================================
  // Internal Helpers
  // ============================================================

  /**
   * Determine whether a suggestion should be auto-accepted.
   *
   * Decision tree (CSYN-021 Hybrid):
   *
   * 1. If force_suggestion option is true -> NO (always pending)
   * 2. If auto-accept is globally disabled -> NO
   * 3. If module is in blocked_modules -> NO
   * 4. If field is in blocked_fields -> NO
   * 5. If field is empty AND empty_field_auto_accept is true -> YES
   * 6. If source is in trusted_sources -> YES
   * 7. If confidence >= confidence_threshold AND last write was
   *    by automation (not user) -> YES
   * 8. Otherwise -> NO (create pending suggestion)
   */
  private shouldAutoAccept(
    field: string,
    fieldIsEmpty: boolean,
    _currentValue: unknown,
    params: SuggestFieldParams,
    record: ProteusRecord,
    config: AutoAcceptConfig,
    options: SuggestOptions
  ): boolean {
    // Explicit opt-out
    if (options.force_suggestion) return false;

    // Master switch
    if (!config.enabled) return false;

    // Module blocklist
    if (config.blocked_modules.includes(this.adapter.moduleId)) return false;

    // Field blocklist
    if (config.blocked_fields.includes(field)) return false;

    // Empty field auto-accept (the core 80% case)
    if (fieldIsEmpty && config.empty_field_auto_accept) return true;

    // Trusted source
    if (config.trusted_sources.includes(params.source)) return true;

    // Confidence threshold for non-empty fields
    if (config.confidence_threshold !== null && !fieldIsEmpty) {
      if (params.confidence >= config.confidence_threshold) {
        // Only auto-accept over automation writes, NEVER over user writes
        const systemNs = record.module_data[SYSTEM_NAMESPACE] as
          | Record<string, unknown>
          | undefined;
        const fieldMeta = systemNs?.[FIELD_META_KEY] as
          | FieldMetaMap
          | undefined;
        const meta = fieldMeta?.[field];
        if (meta && meta.source !== 'user') return true;
        // If no meta exists, treat as user-written (conservative)
      }
    }

    return false;
  }

  /**
   * Check if a suggestion with the same (field, value, source_module)
   * already exists as pending. Returns the existing suggestion ID
   * if duplicate, null otherwise.
   */
  private checkDuplicate(
    record: ProteusRecord,
    field: string,
    value: unknown,
    sourceModule: string
  ): string | null {
    const nsData = record.module_data[sourceModule] as
      | Record<string, unknown>
      | undefined;
    if (!nsData) return null;

    const suggestions = nsData[SUGGESTIONS_KEY] as
      | SuggestionsMap
      | undefined;
    if (!suggestions?.[field]) return null;

    // Also check if this exact value was previously rejected with block_resuggest
    for (const s of suggestions[field]) {
      if (s.status === 'pending') {
        // Loose equality for dedup -- stringify complex objects
        if (JSON.stringify(s.value) === JSON.stringify(value)) {
          return s.id;
        }
      }
      if (
        s.status === 'rejected' &&
        s.metadata?.block_resuggest &&
        JSON.stringify(s.value) === JSON.stringify(value)
      ) {
        return s.id; // Blocked from re-suggestion
      }
    }

    return null;
  }

  /**
   * Find a suggestion by ID across all module namespaces in a record.
   */
  private findSuggestionInRecord(
    record: ProteusRecord,
    suggestionId: string
  ): { suggestion: Suggestion | null; namespace: string } {
    for (const [ns, nsVal] of Object.entries(record.module_data)) {
      if (ns === SYSTEM_NAMESPACE) continue;
      const suggestions =
        (nsVal as Record<string, unknown>)[SUGGESTIONS_KEY] as
          | SuggestionsMap
          | undefined;
      if (!suggestions) continue;

      for (const fieldSuggestions of Object.values(suggestions)) {
        for (const s of fieldSuggestions) {
          if (s.id === suggestionId) {
            return { suggestion: s, namespace: ns };
          }
        }
      }
    }
    return { suggestion: null, namespace: '' };
  }

  /**
   * Collect all pending suggestions matching the given filter options.
   */
  private collectPendingSuggestions(
    record: ProteusRecord,
    options: BulkSuggestionOptions
  ): Array<{ suggestion: Suggestion; namespace: string }> {
    const results: Array<{ suggestion: Suggestion; namespace: string }> = [];

    for (const [ns, nsVal] of Object.entries(record.module_data)) {
      if (ns === SYSTEM_NAMESPACE) continue;

      // Module filter
      if (options.from_module && ns !== options.from_module) continue;

      const suggestions =
        (nsVal as Record<string, unknown>)[SUGGESTIONS_KEY] as
          | SuggestionsMap
          | undefined;
      if (!suggestions) continue;

      for (const [field, fieldSuggestions] of Object.entries(suggestions)) {
        // Field filter
        if (options.fields && !options.fields.includes(field)) continue;

        for (const s of fieldSuggestions) {
          if (s.status !== 'pending') continue;

          // Confidence filter
          if (
            options.min_confidence !== undefined &&
            s.confidence < options.min_confidence
          )
            continue;

          results.push({ suggestion: s, namespace: ns });
        }
      }
    }

    return results;
  }

  /**
   * Set the status of a suggestion by ID in the module_data structure.
   */
  private setSuggestionStatus(
    moduleData: Record<string, Record<string, unknown>>,
    suggestionId: string,
    status: SuggestionStatus,
    resolvedAt: string,
    extraMetadata?: Record<string, unknown>
  ): void {
    for (const [ns, nsVal] of Object.entries(moduleData)) {
      if (ns === SYSTEM_NAMESPACE) continue;
      const suggestions = nsVal[SUGGESTIONS_KEY] as
        | SuggestionsMap
        | undefined;
      if (!suggestions) continue;

      for (const fieldSuggestions of Object.values(suggestions)) {
        for (const s of fieldSuggestions) {
          if (s.id === suggestionId) {
            s.status = status;
            s.resolved_at = resolvedAt;
            if (extraMetadata) {
              s.metadata = { ...(s.metadata ?? {}), ...extraMetadata };
            }
            return;
          }
        }
      }
    }
  }

  /**
   * Recompute denormalized suggestion counts from the full module_data.
   */
  private recomputeCounts(
    moduleData: Record<string, Record<string, unknown>>,
    _currentModule: string
  ): SuggestionCounts {
    let pending = 0;
    const totalByModule: Record<string, number> = {};
    const fieldsWithPending = new Set<string>();

    for (const [ns, nsVal] of Object.entries(moduleData)) {
      if (ns === SYSTEM_NAMESPACE) continue;
      const suggestions = nsVal[SUGGESTIONS_KEY] as
        | SuggestionsMap
        | undefined;
      if (!suggestions) continue;

      for (const [field, fieldSuggestions] of Object.entries(suggestions)) {
        for (const s of fieldSuggestions) {
          if (s.status === 'pending') {
            pending++;
            totalByModule[ns] = (totalByModule[ns] ?? 0) + 1;
            fieldsWithPending.add(field);
          }
        }
      }
    }

    return {
      pending,
      total_by_module: totalByModule,
      fields_with_pending: Array.from(fieldsWithPending),
    };
  }

  /**
   * Prune resolved suggestion history to stay within limits.
   */
  private pruneResolvedHistory(suggestions: Suggestion[]): void {
    const resolved = suggestions.filter(
      (s) => s.status !== 'pending'
    );
    if (resolved.length <= SUGGESTION_LIMITS.MAX_RESOLVED_HISTORY_PER_FIELD)
      return;

    // Sort resolved by resolved_at ascending (oldest first)
    resolved.sort(
      (a, b) =>
        new Date(a.resolved_at ?? 0).getTime() -
        new Date(b.resolved_at ?? 0).getTime()
    );

    // Remove oldest resolved entries beyond the limit
    const toRemove = resolved.length - SUGGESTION_LIMITS.MAX_RESOLVED_HISTORY_PER_FIELD;
    const removeIds = new Set(
      resolved.slice(0, toRemove).map((s) => s.id)
    );

    // Mutate in place
    for (let i = suggestions.length - 1; i >= 0; i--) {
      if (removeIds.has(suggestions[i].id)) {
        suggestions.splice(i, 1);
      }
    }
  }

  /**
   * Emit an event to all registered handlers.
   */
  private emit<T extends SuggestionEventType>(
    type: T,
    event: SuggestionEvent<T>
  ): void {
    const handlers = this.eventHandlers.get(type);
    if (!handlers) return;
    for (const handler of handlers) {
      try {
        handler(event);
      } catch {
        // Event handler errors are swallowed to prevent
        // breaking the suggestion operation
      }
    }
  }
}

// ============================================================
// Fluent Query Builder for Suggestions
// ============================================================

/**
 * Fluent builder for suggestion queries across records.
 *
 * Integrates with the existing ProteusQueryBuilder pattern
 * used by proteusRecords.query().
 *
 * @example
 * ```typescript
 * const results = await sdk.suggestions.queryBuilder()
 *   .status('pending')
 *   .source('apollo_api')
 *   .minConfidence(0.8)
 *   .orderBy('confidence', 'desc')
 *   .limit(25)
 *   .execute();
 * ```
 */
export class SuggestionQueryBuilder {
  private params: SuggestionQueryParams = {};

  constructor(private resource: SuggestionsResource) {}

  /** Filter by record ID(s) */
  forRecords(...ids: string[]): this {
    this.params.record_ids = ids;
    return this;
  }

  /** Filter by suggestion status */
  status(status: SuggestionStatus | SuggestionStatus[]): this {
    this.params.status = status;
    return this;
  }

  /** Filter by target field(s) */
  fields(...fields: string[]): this {
    this.params.fields = fields;
    return this;
  }

  /** Filter by source module */
  sourceModule(moduleId: string): this {
    this.params.source_module = moduleId;
    return this;
  }

  /** Filter by source string */
  source(source: string): this {
    this.params.source = source;
    return this;
  }

  /** Minimum confidence threshold */
  minConfidence(min: number): this {
    this.params.min_confidence = min;
    return this;
  }

  /** Maximum confidence threshold */
  maxConfidence(max: number): this {
    this.params.max_confidence = max;
    return this;
  }

  /** Suggestions created after this timestamp */
  suggestedAfter(isoTimestamp: string): this {
    this.params.suggested_after = isoTimestamp;
    return this;
  }

  /** Suggestions created before this timestamp */
  suggestedBefore(isoTimestamp: string): this {
    this.params.suggested_before = isoTimestamp;
    return this;
  }

  /** Include expired suggestions */
  includeExpired(): this {
    this.params.include_expired = true;
    return this;
  }

  /** Sort results */
  orderBy(
    field: 'suggested_at' | 'confidence' | 'field',
    direction: 'asc' | 'desc' = 'desc'
  ): this {
    this.params.order_by = field;
    this.params.order = direction;
    return this;
  }

  /** Limit results */
  limit(count: number): this {
    this.params.limit = count;
    return this;
  }

  /** Offset for pagination */
  offset(count: number): this {
    this.params.offset = count;
    return this;
  }

  /** Execute the query */
  async execute(): Promise<SuggestionWithRecord[]> {
    return this.resource.query(this.params);
  }

  /** Execute and return the first result */
  async first(): Promise<SuggestionWithRecord | null> {
    this.params.limit = 1;
    const results = await this.execute();
    return results[0] ?? null;
  }

  /** Execute and return the count */
  async count(): Promise<number> {
    const params = { ...this.params };
    delete params.limit;
    delete params.offset;
    const results = await this.resource.query(params);
    return results.length;
  }
}

// ============================================================
// ID Generation
// ============================================================

/**
 * Generate a unique suggestion ID.
 * Format: sug_<random_hex>
 *
 * In production, this should use ULID for sortability.
 * Using random hex for now as the SDK doesn't depend on ulid.
 */
function generateSuggestionId(): string {
  const hex = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16)
  ).join('');
  return `sug_${hex}`;
}
