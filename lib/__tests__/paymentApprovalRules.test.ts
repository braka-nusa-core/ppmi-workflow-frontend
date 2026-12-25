import { describe, expect, it } from 'vitest'
import { getApprovalActions } from '@/lib/paymentApprovalRules'

const head = { canApprove: true, canCancel: true, userId: 'head' }
const maker = { canApprove: false, canCancel: true, userId: 'maker' }

describe('getApprovalActions — requester ≠ approver', () => {
  it('Head of Finance can decide someone else’s PENDING request, not cancel it', () => {
    expect(getApprovalActions({ status: 'PENDING', requestedById: 'maker' }, head)).toEqual({ canDecide: true, canCancel: false, isOwnRequest: false })
  })
  it('the requester cannot approve their own request even with payment:approve', () => {
    const r = getApprovalActions({ status: 'PENDING', requestedById: 'head' }, head)
    expect(r.canDecide).toBe(false)
    expect(r.canCancel).toBe(true)
    expect(r.isOwnRequest).toBe(true)
  })
  it('a maker without payment:approve cannot decide; can cancel only their own', () => {
    expect(getApprovalActions({ status: 'PENDING', requestedById: 'maker' }, maker)).toEqual({ canDecide: false, canCancel: true, isOwnRequest: true })
    expect(getApprovalActions({ status: 'PENDING', requestedById: 'other' }, maker)).toEqual({ canDecide: false, canCancel: false, isOwnRequest: false })
  })
  it('decided requests allow no action', () => {
    for (const status of ['APPROVED', 'REJECTED', 'CANCELLED'] as const) {
      expect(getApprovalActions({ status, requestedById: 'maker' }, head)).toMatchObject({ canDecide: false, canCancel: false })
    }
  })
  it('unknown user id never counts as own request', () => {
    expect(getApprovalActions({ status: 'PENDING', requestedById: 'maker' }, { canApprove: true, canCancel: true, userId: null }).canDecide).toBe(true)
  })
})
