/**
 * The 7 frozen primitive types in Proteus.
 *
 * FROZEN = Never add new primitives. Innovation happens via record_type.
 *
 * Primitive types represent the fundamental categories of data that can exist
 * in the Proteus ecosystem. Each primitive type is a broad classification that
 * modules can specialize via their own record_type values.
 *
 * @example
 * ```typescript
 * import { PrimitiveType, PRIMITIVE_TYPES } from '@proteus/sdk';
 *
 * // Type-safe primitive type usage
 * const primitiveType: PrimitiveType = 'entity:person';
 *
 * // Iterate over all primitive types
 * PRIMITIVE_TYPES.forEach(type => console.log(type));
 * ```
 */
export const PRIMITIVE_TYPES = [
  'entity:person',        // Contact, lead, employee, influencer
  'entity:organization',  // Company, team, guild, department
  'entity:event',         // Meeting, appointment, conference, deadline
  'entity:item',          // Product, deal, document, asset
  'entity:content',       // Note, post, recording, file, message
  'entity:transaction',   // Payment, trade, transfer, exchange
  'entity:relationship',  // Employment, ownership, membership, connection
] as const;

/**
 * Union type of all valid primitive types.
 *
 * Use this type when defining record types or validating primitive type values.
 * TypeScript will provide autocomplete for all 7 primitive types.
 */
export type PrimitiveType = typeof PRIMITIVE_TYPES[number];
