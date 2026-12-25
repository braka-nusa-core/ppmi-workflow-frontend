import { describe, expect, it } from 'vitest'
import { getRfiActions } from '@/lib/rfiPermissions'
import { hasPermission } from '@/lib/permissions'
import type { AuthUser } from '@/types/auth'

// Seeded backend grants (prisma/seed.ts, resource 'request-invoice'): Teknik read/create/update/submit, Finance read/review.
const user = (permissions: string[] | null): AuthUser => ({
  id: 'u', name: 'U', email: 'u@x', phone: null, role: 'USER', isSuperAdmin: permissions === null,
  organizationUnit: null, permissions, createdAt: '',
})
const flagsOf = (u: AuthUser) => ({
  canCreate: hasPermission(u, 'request-invoice', 'create'),
  canUpdate: hasPermission(u, 'request-invoice', 'update'),
  canSubmit: hasPermission(u, 'request-invoice', 'submit'),
  canReview: hasPermission(u, 'request-invoice', 'review'),
})
const teknik  = flagsOf(user(['request-invoice:read', 'request-invoice:create', 'request-invoice:update', 'request-invoice:submit']))
const finance = flagsOf(user(['request-invoice:read', 'request-invoice:review']))
const admin   = flagsOf(user(null))

describe('getRfiActions — backend permission × RFI status', () => {
  it('Technical edits and submits only while DRAFT / RETURNED_TO_TECHNICAL and the checklist is complete', () => {
    expect(getRfiActions(teknik, 'DRAFT', 0)).toEqual({ canEditDoc: true, canSubmit: true, canReview: false })
    expect(getRfiActions(teknik, 'DRAFT', 1).canSubmit).toBe(false)
    expect(getRfiActions(teknik, 'RETURNED_TO_TECHNICAL', 0).canSubmit).toBe(true)
    expect(getRfiActions(teknik, 'RFI_SUBMITTED', 0)).toEqual({ canEditDoc: false, canSubmit: false, canReview: false })
    expect(getRfiActions(teknik, 'READY_FOR_INVOICE', 0).canEditDoc).toBe(false)
  })
  it('Finance (read + review) can approve/return only RFI_SUBMITTED, and cannot edit or submit', () => {
    expect(getRfiActions(finance, 'RFI_SUBMITTED', 0)).toEqual({ canEditDoc: false, canSubmit: false, canReview: true })
    expect(getRfiActions(finance, 'DRAFT', 0)).toEqual({ canEditDoc: false, canSubmit: false, canReview: false })
  })
  it('SUPERADMIN (permissions null) is unrestricted but still bound by status', () => {
    expect(getRfiActions(admin, 'DRAFT', 0)).toEqual({ canEditDoc: true, canSubmit: true, canReview: false })
    expect(getRfiActions(admin, 'RFI_SUBMITTED', 0).canReview).toBe(true)
  })
  it('a user without request-invoice grants gets nothing', () => {
    const none = flagsOf(user(['policy:read']))
    expect(getRfiActions(none, 'DRAFT', 0)).toEqual({ canEditDoc: false, canSubmit: false, canReview: false })
  })
})
