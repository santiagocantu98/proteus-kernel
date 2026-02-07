import type { StorageAdapter } from '../adapters/storage'
import type { User, Session, ModuleCredentials } from '../types'
import { AuthenticationError } from '../errors'

/**
 * Auth resource for user and session management
 *
 * @example
 * ```typescript
 * // Authenticate with module credentials
 * const session = await proteus.auth.authenticate({
 *   moduleId: 'module:my_app',
 *   apiKey: 'your-api-key'
 * })
 *
 * // Get current user
 * const user = await proteus.auth.getUser()
 *
 * // Check if authenticated
 * if (proteus.auth.isAuthenticated()) {
 *   console.log('User is logged in')
 * }
 *
 * // Sign out
 * await proteus.auth.signOut()
 * ```
 */
export class AuthResource {
  private cachedUser: User | null = null
  private cachedSession: Session | null = null
  private lastFetch: number = 0
  private readonly cacheTTL = 60_000 // 1 minute cache

  constructor(private adapter: StorageAdapter) {}

  /**
   * Authenticate with module credentials
   *
   * @param credentials - Module ID and API key
   * @returns Session with access token
   * @throws {InvalidCredentialsError} If credentials are invalid
   *
   * @example
   * ```typescript
   * const session = await proteus.auth.authenticate({
   *   moduleId: 'module:my_app',
   *   apiKey: 'your-api-key'
   * })
   * console.log(session.accessToken)
   * ```
   */
  async authenticate(credentials: ModuleCredentials): Promise<Session> {
    const session = await this.adapter.authenticate(credentials)
    this.cachedSession = session
    return session
  }

  /**
   * Require authentication or throw
   *
   * Use this as a guard in methods that require authentication.
   *
   * @throws {AuthenticationError} If not authenticated
   *
   * @example
   * ```typescript
   * proteus.auth.requireAuthenticated()
   * // Code here only runs if authenticated
   * ```
   */
  requireAuthenticated(): void {
    if (!this.isAuthenticated()) {
      throw new AuthenticationError('Authentication required. Call authenticate() first.')
    }
  }

  /**
   * Check if currently authenticated (synchronous)
   *
   * @returns true if authenticated, false otherwise
   */
  isAuthenticated(): boolean {
    return this.adapter.isAuthenticated()
  }

  /**
   * Get the current authenticated user
   */
  async getUser(): Promise<User | null> {
    // Use cache if fresh
    if (this.cachedUser && Date.now() - this.lastFetch < this.cacheTTL) {
      return this.cachedUser
    }

    this.cachedUser = await this.adapter.getUser()
    this.lastFetch = Date.now()
    return this.cachedUser
  }

  /**
   * Get current user, throw if not authenticated
   */
  async getUserOrThrow(): Promise<User> {
    const user = await this.getUser()
    if (!user) {
      throw new Error('Not authenticated')
    }
    return user
  }

  /**
   * Get the current session
   *
   * Returns cached session if available from authenticate(),
   * otherwise fetches from adapter.
   */
  async getSession(): Promise<Session | null> {
    // Return cached session if available
    if (this.cachedSession) {
      return this.cachedSession
    }
    // Otherwise fetch from adapter
    this.cachedSession = await this.adapter.getSession()
    return this.cachedSession
  }

  /**
   * Check if user is authenticated (async, checks for user)
   *
   * @deprecated Use isAuthenticated() for sync check, or getSession() !== null
   */
  async hasAuthenticatedUser(): Promise<boolean> {
    const user = await this.getUser()
    return user !== null
  }

  /**
   * Sign out the current user
   */
  async signOut(): Promise<void> {
    await this.adapter.signOut()
    this.clearCache()
  }

  /**
   * Get user ID (convenience method)
   */
  async getUserId(): Promise<string | null> {
    const user = await this.getUser()
    return user?.id ?? null
  }

  /**
   * Check if session is expired
   */
  async isSessionExpired(): Promise<boolean> {
    const session = await this.getSession()
    if (!session) return true
    return session.expiresAt < new Date()
  }

  /**
   * Clear the user cache (call after auth state changes)
   */
  clearCache(): void {
    this.cachedUser = null
    this.cachedSession = null
    this.lastFetch = 0
  }

  /**
   * Subscribe to auth state changes (poll-based)
   * Returns unsubscribe function
   */
  onAuthStateChange(callback: (user: User | null) => void): () => void {
    let cancelled = false
    let lastUserId: string | undefined

    const poll = async () => {
      if (cancelled) return
      const user = await this.getUser()
      const currentUserId = user?.id

      // Only notify on actual change
      if (currentUserId !== lastUserId) {
        lastUserId = currentUserId
        callback(user)
      }

      setTimeout(poll, 5000) // Poll every 5s
    }

    poll()

    return () => {
      cancelled = true
    }
  }
}
