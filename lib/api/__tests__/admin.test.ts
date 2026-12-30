// FILE: lib/api/__tests__/admin.test.ts
import { describe, expect, it } from 'vitest'
import { accountPayload, diffPermissions } from '@/lib/api/admin'

describe('role management payloads', () => {
  it('sends only what changed in a division’s access', () => {
    expect(diffPermissions(['a', 'b'], ['b', 'c'])).toEqual({ add: ['c'], remove: ['a'] })
  })
  it('leaves blank phone, unit and password out', () => {
    expect(accountPayload({ fullname: ' Ani ', email: 'a@x.id', phone: '', password: '', role: 'USER', organizationUnitId: '' }))
      .toEqual({ fullname: 'Ani', email: 'a@x.id', role: 'USER' })
  })
})
