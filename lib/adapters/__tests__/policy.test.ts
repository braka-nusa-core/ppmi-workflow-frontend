// FILE: lib/adapters/__tests__/policy.test.ts
import { describe, expect, it } from 'vitest'
import {
  mapCreatePolicyFields, mapParticipant, mapPlacement, mapPolicyDetail, mapPolicyHistoryEvent, mapPolicyListItem,
  mapPolicyListPagination, mapPolicyQueryParams, mapReplacePlacementPayload, mapUpdatePolicyPayload, mapValidatePlacementResult,
} from '../policy'
import type { BackendPolicy, BackendPolicyDetail } from '@/types/backend/policy'

const company = (id: string, code: string) => ({ id, code, name: `PT ${code}` })
const policy = (over: Partial<BackendPolicy> = {}): BackendPolicy => ({
  id: 'pol-1', quotationId: 'q-1', policyNumber: 'POL/2026/001', policyDate: '2026-11-18T00:00:00.000Z',
  periodStart: '2026-11-20T00:00:00.000Z', periodEnd: '2027-11-20T00:00:00.000Z', insuranceTypeId: 'it-1',
  policyDocumentUrl: 'https://s3/doc.pdf', policyDocumentName: 'doc.pdf', issuedById: 'u-1', placementCompletedAt: null,
  status: 'POLICY_ISSUED', createdAt: '2026-11-18T01:00:00.000Z', updatedAt: '2026-11-18T02:00:00.000Z',
  quotation: { id: 'q-1', quotationNumber: 'QS-001', status: 'POLICY_ISSUED', technicalUnitId: 'tu', client: { id: 'c1', name: 'PT Client' }, insuranceType: { id: 'it-1', name: 'P&I' } },
  ...over,
})
const detail = (over: Partial<BackendPolicyDetail> = {}): BackendPolicyDetail => ({
  ...policy(),
  participants: [
    { id: 'p2', quotationId: 'q-1', policyId: 'pol-1', role: 'MEMBER', share: '40', orderNo: 2, insuranceCompany: company('ic-2', 'ACA') },
    { id: 'p1', quotationId: 'q-1', policyId: 'pol-1', role: 'LEADER', share: '60.00', orderNo: 1, insuranceCompany: company('ic-1', 'ASK') },
  ],
  totalShare: 100, isComplete: true,
  histories: [{ id: 'h1', policyId: 'pol-1', fromStatus: null, toStatus: 'POLICY_ISSUED', action: 'ISSUE', actorId: 'u-1', note: null, createdAt: '2026-11-18T01:00:00.000Z' }],
  ...over,
})

describe('mapPolicyListItem', () => {
  it('maps a backend policy; the status stays the backend value', () => {
    const r = mapPolicyListItem(policy())
    expect(r).toMatchObject({ id: 'pol-1', quotationId: 'q-1', quotationNumber: 'QS-001', policyNumber: 'POL/2026/001', status: 'POLICY_ISSUED', clientName: 'PT Client', insuranceTypeName: 'P&I' })
  })
  it('does not invent what the list lacks: no insured, no total share', () => {
    const r = mapPolicyListItem(policy())
    expect(r.insured).toBeUndefined(); expect(r.totalShare).toBeUndefined()
  })
  it('existing policies without dates or a quotation summary still map', () => {
    const r = mapPolicyListItem(policy({ policyDate: null, periodStart: null, periodEnd: null, policyDocumentUrl: null, quotation: undefined }))
    expect(r.policyDate).toBe(''); expect(r.quotationNumber).toBeUndefined(); expect(r.clientName).toBeUndefined()
  })
})

describe('mapPolicyDetail (reopen an existing policy)', () => {
  it('splits leader and members, converts decimal strings, keeps backend order and isComplete', () => {
    const r = mapPolicyDetail(detail({ participants: detail().participants.slice().reverse() }))
    expect(r.leader).toMatchObject({ id: 'p1', role: 'leader', sharePercentage: 60, insuranceCompanyName: 'PT ASK', insuranceCompanyCode: 'ASK' })
    expect(r.members).toHaveLength(1)
    expect(r.members[0]).toMatchObject({ role: 'member', sharePercentage: 40 })
    expect(r.participants.map((p) => p.id)).toEqual(['p1', 'p2'])
    expect(r.totalShare).toBe(100); expect(r.isPlacementComplete).toBe(true)
  })
  it('a policy with no placement yet', () => {
    const r = mapPolicyDetail(detail({ participants: [], totalShare: 0, isComplete: false }))
    expect(r.leader).toBeNull(); expect(r.participants).toEqual([]); expect(r.isPlacementComplete).toBe(false)
  })
  it('history comes from the detail; known action codes get labels, unknown ones are shown as received; no actor name is invented', () => {
    const r = mapPolicyDetail(detail({ histories: [
      { id: 'h1', policyId: 'pol-1', fromStatus: null, toStatus: 'POLICY_ISSUED', action: 'ISSUE', actorId: 'u-1', note: null, createdAt: 'a' },
      { id: 'h2', policyId: 'pol-1', fromStatus: 'POLICY_ISSUED', toStatus: 'PLACEMENT_COMPLETED', action: 'COMPLETE_PLACEMENT', actorId: null, note: 'ok', createdAt: 'b' },
      { id: 'h3', policyId: 'pol-1', fromStatus: 'POLICY_ISSUED', toStatus: 'POLICY_ISSUED', action: 'SOMETHING_NEW', actorId: 'u-2', note: null, createdAt: 'c' },
    ] }))
    expect(r.history!.map((h) => h.action)).toEqual(['Policy Created', 'Placement Completed', 'SOMETHING_NEW'])
    expect(r.history![1]).toMatchObject({ performedBy: '—', description: 'POLICY_ISSUED → PLACEMENT_COMPLETED · ok' })
    expect(r.history![0].performedBy).toBe('u-1')
  })
  it('a detail without histories gives an empty history', () => {
    expect(mapPolicyDetail({ ...detail(), histories: undefined as never }).history).toEqual([])
  })
  it('history without an action falls back to the target status', () => {
    expect(mapPolicyHistoryEvent({ id: 'h', policyId: 'p', fromStatus: null, toStatus: 'POLICY_ISSUED', action: null, actorId: null, note: null, createdAt: 'x' }).action).toBe('POLICY_ISSUED')
  })
})

describe('participant payload (whole set)', () => {
  it('leader first, backend role enum, share as number, no orderNo (backend defaults it)', () => {
    const p = mapReplacePlacementPayload([
      { insuranceCompanyId: 'b', role: 'member', sharePercentage: 40 },
      { insuranceCompanyId: 'a', role: 'leader', sharePercentage: 60 },
    ])
    expect(p).toEqual({ participants: [
      { insuranceCompanyId: 'a', role: 'LEADER', share: 60 },
      { insuranceCompanyId: 'b', role: 'MEMBER', share: 40 },
    ] })
  })
})

describe('issue / update payloads', () => {
  it('issue: policy number trimmed; empty optional fields are not sent', () => {
    expect(mapCreatePolicyFields({ quotationId: 'q', policyNumber: ' POL-1 ', policyDate: '', periodStart: '2026-01-01', periodEnd: undefined }))
      .toEqual({ policyNumber: 'POL-1', periodStart: '2026-01-01' })
  })
  it('update: a cleared date is sent as null, an untouched field is omitted, quotationId is never sent', () => {
    expect(mapUpdatePolicyPayload({ quotationId: 'q', policyNumber: ' X ', policyDate: '', periodStart: '2026-02-01' }))
      .toEqual({ policyNumber: 'X', policyDate: null, periodStart: '2026-02-01' })
    expect(mapUpdatePolicyPayload({})).toEqual({})
  })
})

describe('query + pagination', () => {
  it('search → q; backend statuses pass, legacy statuses are not sent; page + pageSize → page + limit', () => {
    expect(mapPolicyQueryParams({ search: 'POL', status: 'PLACEMENT_COMPLETED', page: 2, pageSize: 25 })).toEqual({ q: 'POL', status: 'PLACEMENT_COMPLETED', page: 2, limit: 25 })
    expect(mapPolicyQueryParams({ status: 'READY_FOR_RFI' })).toEqual({})
    expect(mapPolicyQueryParams({})).toEqual({})
  })
  it('quotationId is forwarded (GET /policies?quotationId=)', () => {
    expect(mapPolicyQueryParams({ quotationId: 'q1' })).toEqual({ quotationId: 'q1' })
  })
  it('{items,total,page,limit} → PaginatedResponse', () => {
    expect(mapPolicyListPagination([], { total: 51, page: 2, limit: 25 })).toEqual({ success: true, data: [], pagination: { page: 2, pageSize: 25, total: 51, totalPages: 3 } })
  })
})

describe('validate placement + legacy RFI mapper', () => {
  it('valid when the backend says isComplete', () => {
    expect(mapValidatePlacementResult(mapPlacement({ participants: detail().participants, totalShare: 100, isComplete: true }))).toEqual({ valid: true, totalShare: 100 })
  })
  it('invalid: explains the reasons', () => {
    const r = mapValidatePlacementResult(mapPlacement({ participants: [detail().participants[1]], totalShare: 60, isComplete: false }))
    expect(r.valid).toBe(false); expect(r.message).toContain('100%')
  })
  it('legacy mapParticipant (still used by the RFI adapter) is unchanged', () => {
    expect(mapParticipant({ id: 'x', insuranceCompanyId: 'c', insuranceCompanyName: 'N', sharePercentage: 25 }, 'member'))
      .toEqual({ id: 'x', insuranceCompanyId: 'c', insuranceCompanyName: 'N', role: 'member', sharePercentage: 25 })
  })
})
