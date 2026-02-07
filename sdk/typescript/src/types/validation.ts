/**
 * Validation utilities for Proteus SDK.
 *
 * This module provides validation functions for common Proteus identifiers
 * and data formats. Validation errors include developer-friendly messages
 * with examples of valid formats.
 */

import { ValidationError } from '../errors';

/**
 * Regular expression for validating module IDs.
 *
 * Module ID format: `module:<lowercase_alphanumeric_underscore>`
 *
 * Valid examples:
 * - `module:crm`
 * - `module:google_calendar`
 * - `module:email_tracker_v2`
 *
 * Invalid examples:
 * - `crm` (missing prefix)
 * - `MODULE:CRM` (uppercase not allowed)
 * - `module:my-app` (hyphens not allowed)
 * - `module:MyApp` (uppercase not allowed)
 */
export const MODULE_ID_REGEX = /^module:[a-z0-9_]+$/;

/**
 * Check if a module ID matches the valid format.
 *
 * This function does not throw - it returns a boolean.
 * Use `validateModuleId` if you want to throw on invalid input.
 *
 * @param moduleId - The module ID to validate
 * @returns true if valid, false otherwise
 *
 * @example
 * ```typescript
 * import { isValidModuleId } from '@proteus/sdk';
 *
 * isValidModuleId('module:crm');           // true
 * isValidModuleId('module:google_calendar'); // true
 * isValidModuleId('crm');                  // false
 * isValidModuleId('MODULE:CRM');           // false
 * isValidModuleId('module:My-App');        // false
 * ```
 */
export function isValidModuleId(moduleId: string): boolean {
  return MODULE_ID_REGEX.test(moduleId);
}

/**
 * Validate a module ID format, throwing ValidationError if invalid.
 *
 * Use this function when you need to ensure a module ID is valid before
 * proceeding with an operation. The error message includes the expected
 * format and examples of valid module IDs.
 *
 * @param moduleId - The module ID to validate
 * @throws {ValidationError} If the module ID format is invalid
 *
 * @example
 * ```typescript
 * import { validateModuleId } from '@proteus/sdk';
 *
 * // Valid module IDs - no error thrown
 * validateModuleId('module:crm');
 * validateModuleId('module:google_calendar');
 * validateModuleId('module:email_tracker_v2');
 *
 * // Invalid module IDs - throws ValidationError
 * validateModuleId('crm');
 * // Error: Invalid module ID format: "crm". Must match pattern
 * // "module:<lowercase_alphanumeric_underscore>" (e.g., "module:crm")
 *
 * validateModuleId('MODULE:CRM');
 * // Error: Invalid module ID format: "MODULE:CRM". Must match pattern...
 *
 * validateModuleId('module:My-App');
 * // Error: Invalid module ID format: "module:My-App". Must match pattern...
 * ```
 */
export function validateModuleId(moduleId: string): void {
  if (!isValidModuleId(moduleId)) {
    throw new ValidationError(
      `Invalid module ID format: "${moduleId}". ` +
      `Must match pattern "module:<lowercase_alphanumeric_underscore>" ` +
      `(e.g., "module:crm", "module:google_calendar")`,
      [{ field: 'moduleId', message: 'Invalid format', code: 'INVALID_MODULE_ID' }]
    );
  }
}
