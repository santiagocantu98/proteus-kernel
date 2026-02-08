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
   * Check if currently authenticated (synchronous).
   *
   * This is a synchronous check that returns immediately. Use this
   * for quick guards and UI state checks.
   *
   * @returns true if authenticated, false otherwise
   *
   * @example
   * ```typescript
   * if (proteus.auth.isAuthenticated()) {
   *   showUserDashboard()
   * } else {
   *   showLoginForm()
   * }
   * ```
   */
  isAuthenticated(): boolean {
    return this.adapter.isAuthenticated()
  }

  /**
   * Get the current authenticated user.
   *
   * Uses a 1-minute cache to minimize API calls. Returns null if not
   * authenticated or if authentication has expired.
   *
   * @returns The current User or null if not authenticated
   *
   * @example
   * ```typescript
   * const user = await proteus.auth.getUser()
   * if (user) {
   *   console.log(`Logged in as: ${user.id}`)
   * } else {
   *   console.log('Not authenticated')
   * }
   * ```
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
   * Get current user, throw if not authenticated.
   *
   * Use this when you require a user to be present and want to fail
   * fast if not authenticated.
   *
   * @returns The current User
   * @throws {Error} If not authenticated
   *
   * @example
   * ```typescript
   * try {
   *   const user = await proteus.auth.getUserOrThrow()
   *   console.log(`User ID: ${user.id}`)
   * } catch (error) {
   *   console.log('Must be authenticated')
   * }
   * ```
   */
  async getUserOrThrow(): Promise<User> {
    const user = await this.getUser()
    if (!user) {
      throw new Error('Not authenticated')
    }
    return user
  }

  /**
   * Get the current session.
   *
   * Returns cached session if available from authenticate(),
   * otherwise fetches from adapter. The session contains the
   * access token and expiration time.
   *
   * @returns The current Session or null if not authenticated
   *
   * @example
   * ```typescript
   * const session = await proteus.auth.getSession()
   * if (session) {
   *   console.log(`Token expires at: ${session.expiresAt}`)
   *   // Use session.accessToken for API calls
   * }
   * ```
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
   * Sign out the current user.
   *
   * Clears the session and user cache. After signing out,
   * isAuthenticated() will return false.
   *
   * @example
   * ```typescript
   * await proteus.auth.signOut()
   * console.log(proteus.auth.isAuthenticated())  // false
   * ```
   */
  async signOut(): Promise<void> {
    await this.adapter.signOut()
    this.clearCache()
  }

  /**
   * Get user ID (convenience method).
   *
   * Shorthand for getting just the user ID without the full User object.
   *
   * @returns The user ID or null if not authenticated
   *
   * @example
   * ```typescript
   * const userId = await proteus.auth.getUserId()
   * if (userId) {
   *   console.log(`User: ${userId}`)
   * }
   * ```
   */
  async getUserId(): Promise<string | null> {
    const user = await this.getUser()
    return user?.id ?? null
  }

  /**
   * Check if session is expired.
   *
   * Returns true if there's no session or if the session's expiresAt
   * time is in the past.
   *
   * @returns true if session is expired or doesn't exist
   *
   * @example
   * ```typescript
   * if (await proteus.auth.isSessionExpired()) {
   *   await proteus.auth.authenticate(credentials)
   * }
   * ```
   */
  async isSessionExpired(): Promise<boolean> {
    const session = await this.getSession()
    if (!session) return true
    return session.expiresAt < new Date()
  }

  /**
   * Clear the user and session cache.
   *
   * Call this after auth state changes externally. The cache is
   * automatically cleared on signOut().
   *
   * @example
   * ```typescript
   * // Force refresh of user data on next getUser() call
   * proteus.auth.clearCache()
   * const freshUser = await proteus.auth.getUser()
   * ```
   */
  clearCache(): void {
    this.cachedUser = null
    this.cachedSession = null
    this.lastFetch = 0
  }

  /**
   * Subscribe to auth state changes (poll-based).
   *
   * Polls every 5 seconds and calls the callback when the user
   * changes (sign in, sign out, or user switch).
   *
   * @param callback - Function called with User or null on auth changes
   * @returns Unsubscribe function - call to stop polling
   *
   * @example
   * ```typescript
   * const unsubscribe = proteus.auth.onAuthStateChange((user) => {
   *   if (user) {
   *     console.log(`Signed in: ${user.id}`)
   *   } else {
   *     console.log('Signed out')
   *   }
   * })
   *
   * // Later: stop listening
   * unsubscribe()
   * ```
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
