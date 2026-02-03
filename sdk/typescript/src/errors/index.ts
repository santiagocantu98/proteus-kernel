/**
 * Base error for all Proteus SDK errors
 */
export class ProteusError extends Error {
  readonly code: string
  readonly statusCode?: number

  constructor(message: string, code: string, statusCode?: number) {
    super(message)
    this.name = 'ProteusError'
    this.code = code
    this.statusCode = statusCode
    Object.setPrototypeOf(this, ProteusError.prototype)
  }
}

// Specific errors will be added in 12-PLAN
