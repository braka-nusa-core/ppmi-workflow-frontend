import { describe, it, expect } from 'vitest'
import { isWriteBlocked } from '@/lib/api/client'
import { resolveApiBaseUrl, API_WRITES_ENABLED } from '@/config/constants'

describe('write safety switch', () => {
  it('blocks non-GET when writes are disabled, except /auth', () => {
    expect(isWriteBlocked('post', '/invoices', false)).toBe(true)
    expect(isWriteBlocked('DELETE', 'https://x.test/vouchers/1?a=1', false)).toBe(true)
    expect(isWriteBlocked('post', '/auth/login', false)).toBe(false)
    expect(isWriteBlocked('get', '/invoices', false)).toBe(false)
  })
  it('only exempts exactly /auth/login, nothing else under /auth or look-alikes', () => {
    expect(isWriteBlocked('post', 'https://h.test/auth/login', false)).toBe(false)
    expect(isWriteBlocked('post', '/auth/login?x=1', false)).toBe(false)
    for (const u of ['/auth/register', '/auth/login/x', '/auth/../invoices', '/authx/login', '/users', '/auth']) {
      expect(isWriteBlocked('post', u, false)).toBe(true)
    }
  })
  it('defaults to disabled when the env var is unset', () => {
    expect(process.env.NEXT_PUBLIC_API_WRITES_ENABLED).toBeUndefined()
    expect(API_WRITES_ENABLED).toBe(false)
  })
  it('allows everything when enabled', () => {
    expect(isWriteBlocked('post', '/invoices', true)).toBe(false)
  })
})

describe('resolveApiBaseUrl', () => {
  it('defaults to the bare backend origin and strips trailing slashes', () => {
    expect(resolveApiBaseUrl(undefined)).toBe('http://localhost:3000')
    expect(resolveApiBaseUrl('  ')).toBe('http://localhost:3000')
    expect(resolveApiBaseUrl('https://h.example/')).toBe('https://h.example')
  })
})
