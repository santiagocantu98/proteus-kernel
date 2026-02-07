import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { AuthResource } from '../../src/resources/auth'
import { DevAdapter } from '../../src/modes/dev'
import { AuthenticationError, InvalidCredentialsError } from '../../src/errors'

describe('AuthResource', () => {
  let resource: AuthResource
  let adapter: DevAdapter
  const MODULE_ID = 'module:test'
  const API_KEY = 'test-api-key'

  beforeEach(async () => {
    adapter = new DevAdapter({ moduleId: MODULE_ID })
    await adapter.initialize()
    resource = new AuthResource(adapter)
  })

  afterEach(async () => {
    await adapter.dispose()
  })

  describe('authenticate', () => {
    it('returns session with valid credentials', async () => {
      const session = await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      expect(session).toBeDefined()
      expect(session.accessToken).toMatch(/^dev-token-/)
      expect(session.expiresAt).toBeInstanceOf(Date)
      expect(session.expiresAt.getTime()).toBeGreaterThan(Date.now())
    })

    it('throws InvalidCredentialsError with wrong moduleId', async () => {
      await expect(
        resource.authenticate({
          moduleId: 'module:wrong',
          apiKey: API_KEY,
        })
      ).rejects.toThrow(InvalidCredentialsError)
    })

    it('throws InvalidCredentialsError with descriptive message', async () => {
      try {
        await resource.authenticate({
          moduleId: 'module:wrong',
          apiKey: API_KEY,
        })
        expect.fail('Should have thrown')
      } catch (error) {
        expect(error).toBeInstanceOf(InvalidCredentialsError)
        expect((error as InvalidCredentialsError).message).toContain('module:test')
        expect((error as InvalidCredentialsError).message).toContain('module:wrong')
      }
    })

    it('caches session after successful auth', async () => {
      const session1 = await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      const session2 = await resource.getSession()

      expect(session2).toBe(session1)
    })

    it('accepts any apiKey in dev mode', async () => {
      const session = await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: 'any-random-key-works-in-dev',
      })

      expect(session).toBeDefined()
      expect(session.accessToken).toBeTruthy()
    })
  })

  describe('getSession', () => {
    it('returns null when not authenticated', async () => {
      const session = await resource.getSession()
      expect(session).toBeNull()
    })

    it('returns session after authentication', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      const session = await resource.getSession()
      expect(session).not.toBeNull()
      expect(session!.accessToken).toMatch(/^dev-token-/)
    })

    it('returns cached session without refetching', async () => {
      const authSession = await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      // Multiple calls return same session
      const session1 = await resource.getSession()
      const session2 = await resource.getSession()

      expect(session1).toBe(authSession)
      expect(session2).toBe(authSession)
    })
  })

  describe('isAuthenticated', () => {
    it('returns false before authentication', () => {
      expect(resource.isAuthenticated()).toBe(false)
    })

    it('returns true after authentication', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      expect(resource.isAuthenticated()).toBe(true)
    })

    it('returns false after signOut', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })
      expect(resource.isAuthenticated()).toBe(true)

      await resource.signOut()
      expect(resource.isAuthenticated()).toBe(false)
    })

    it('is synchronous', () => {
      // Should not return a Promise
      const result = resource.isAuthenticated()
      expect(result).not.toBeInstanceOf(Promise)
      expect(typeof result).toBe('boolean')
    })
  })

  describe('signOut', () => {
    it('clears session', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })
      expect(await resource.getSession()).not.toBeNull()

      await resource.signOut()
      expect(await resource.getSession()).toBeNull()
    })

    it('subsequent getSession returns null', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })
      await resource.signOut()

      const session = await resource.getSession()
      expect(session).toBeNull()
    })

    it('subsequent isAuthenticated returns false', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })
      await resource.signOut()

      expect(resource.isAuthenticated()).toBe(false)
    })

    it('is idempotent (can call multiple times)', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      await resource.signOut()
      await resource.signOut()
      await resource.signOut()

      expect(resource.isAuthenticated()).toBe(false)
    })
  })

  describe('requireAuthenticated', () => {
    it('throws AuthenticationError when not authenticated', () => {
      expect(() => resource.requireAuthenticated()).toThrow(AuthenticationError)
    })

    it('throws with descriptive message', () => {
      try {
        resource.requireAuthenticated()
        expect.fail('Should have thrown')
      } catch (error) {
        expect(error).toBeInstanceOf(AuthenticationError)
        expect((error as AuthenticationError).message).toContain('authenticate()')
      }
    })

    it('does not throw when authenticated', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      expect(() => resource.requireAuthenticated()).not.toThrow()
    })

    it('throws after signOut', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })
      await resource.signOut()

      expect(() => resource.requireAuthenticated()).toThrow(AuthenticationError)
    })
  })

  describe('auth lifecycle', () => {
    it('full lifecycle: authenticate -> check -> signOut -> check', async () => {
      // Initially not authenticated
      expect(resource.isAuthenticated()).toBe(false)
      expect(await resource.getSession()).toBeNull()

      // Authenticate
      const session = await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })
      expect(session).toBeDefined()
      expect(resource.isAuthenticated()).toBe(true)
      expect(await resource.getSession()).not.toBeNull()

      // Sign out
      await resource.signOut()
      expect(resource.isAuthenticated()).toBe(false)
      expect(await resource.getSession()).toBeNull()
    })

    it('can re-authenticate after signOut', async () => {
      await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })
      await resource.signOut()

      // Re-authenticate
      const session = await resource.authenticate({
        moduleId: MODULE_ID,
        apiKey: API_KEY,
      })

      expect(session).toBeDefined()
      expect(resource.isAuthenticated()).toBe(true)
    })
  })

  describe('error context', () => {
    it('InvalidCredentialsError includes context', async () => {
      try {
        await resource.authenticate({
          moduleId: 'module:wrong',
          apiKey: API_KEY,
        })
        expect.fail('Should have thrown')
      } catch (error) {
        expect(error).toBeInstanceOf(InvalidCredentialsError)
        const err = error as InvalidCredentialsError
        expect(err.context).toBeDefined()
        expect(err.context!.expectedModuleId).toBe(MODULE_ID)
        expect(err.context!.providedModuleId).toBe('module:wrong')
      }
    })
  })
})
