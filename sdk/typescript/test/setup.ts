import { vi, beforeEach, afterEach } from 'vitest'

// Reset all mocks before each test
beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  // Cleanup after each test
})

// Mock fetch globally
global.fetch = vi.fn()

// Helper to mock successful fetch
export function mockFetchSuccess(data: unknown) {
  vi.mocked(global.fetch).mockResolvedValueOnce({
    ok: true,
    json: async () => data,
    status: 200,
  } as Response)
}

// Helper to mock failed fetch
export function mockFetchError(status: number, message: string) {
  vi.mocked(global.fetch).mockResolvedValueOnce({
    ok: false,
    json: async () => ({ message }),
    status,
    statusText: message,
  } as Response)
}

// Helper to create test records
export function createTestRecord(overrides?: Partial<{
  id: string
  type: string
  data: Record<string, unknown>
  visibility: string
  createdAt: Date
  updatedAt: Date
}>) {
  return {
    id: 'test-record-id',
    type: 'test_type',
    data: { foo: 'bar' },
    visibility: 'module_only',
    createdAt: new Date(),
    updatedAt: new Date(),
    ...overrides,
  }
}

// Helper to create test user
export function createTestUser(overrides?: Partial<{
  id: string
  email: string
  displayName: string
}>) {
  return {
    id: 'test-user-id',
    email: 'test@example.com',
    displayName: 'Test User',
    ...overrides,
  }
}
