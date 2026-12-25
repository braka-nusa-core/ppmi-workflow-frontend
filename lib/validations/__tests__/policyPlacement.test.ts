// FILE: lib/validations/__tests__/policyPlacement.test.ts
import { describe, expect, it } from 'vitest'
import { createPolicySchema, placementIssues, placementTotal, updatePolicySchema, type PlacementDraftRow } from '../policy'

const row = (id: string, role: 'leader' | 'member', share: number | undefined): PlacementDraftRow => ({ insuranceCompanyId: id, role, sharePercentage: share })

describe('placementIssues — mirrors the backend replacePlacementSchema', () => {
  it('a valid set: one leader, distinct companies, total exactly 100', () => {
    expect(placementIssues([row('a', 'leader', 60), row('b', 'member', 40)])).toEqual([])
    expect(placementIssues([row('a', 'leader', 100)])).toEqual([])
  })
  it('exactly one leader: none and two are both refused', () => {
    expect(placementIssues([row('a', 'member', 60), row('b', 'member', 40)])).toContain('Placement must have exactly one Leader.')
    expect(placementIssues([row('a', 'leader', 60), row('b', 'leader', 40)])).toContain('Only one Leader is allowed.')
  })
  it('a company can appear only once', () => {
    expect(placementIssues([row('a', 'leader', 60), row('a', 'member', 40)])).toContain('An insurance company can only appear once.')
  })
  it('a company must be chosen; an empty set is refused', () => {
    expect(placementIssues([row('', 'leader', 100)])).toContain('Choose an insurance company for every row.')
    expect(placementIssues([])).toEqual(['Add at least one participant.'])
  })
  it('total must be EXACTLY 100.00 (compared in hundredths, not floats)', () => {
    expect(placementIssues([row('a', 'leader', 60), row('b', 'member', 39.99)])[0]).toContain('exactly 100%')
    expect(placementIssues([row('a', 'leader', 60), row('b', 'member', 40.01)])[0]).toContain('exactly 100%')
    expect(placementIssues([row('a', 'leader', 33.33), row('b', 'member', 33.33), row('c', 'member', 33.34)])).toEqual([])
    expect(placementIssues([row('a', 'leader', 0.1), row('b', 'member', 0.2), row('c', 'member', 99.7)])).toEqual([])
  })
  it('each share: > 0, ≤ 100, at most 2 decimals, and present', () => {
    for (const bad of [0, -5, 100.01, 33.333, Number.NaN, undefined]) {
      expect(placementIssues([row('a', 'leader', bad), row('b', 'member', 50)]).join(' ')).toContain('Each share must be greater than 0')
    }
  })
  it('placementTotal ignores invalid shares and sums without float drift', () => {
    expect(placementTotal([row('a', 'leader', 0.1), row('b', 'member', 0.2)])).toBe(0.3)
    expect(placementTotal([row('a', 'leader', undefined), row('b', 'member', 40)])).toBe(40)
  })
})

describe('policy form schemas', () => {
  it('issue: only the policy number is required; date and period are optional', () => {
    expect(createPolicySchema.safeParse({ quotationId: 'q', policyNumber: 'P-1' }).success).toBe(true)
    expect(createPolicySchema.safeParse({ quotationId: 'q', policyNumber: '   ' }).success).toBe(false)
    expect(createPolicySchema.safeParse({ quotationId: '', policyNumber: 'P' }).success).toBe(false)
  })
  it('period end may not be earlier than period start (also on update)', () => {
    expect(createPolicySchema.safeParse({ quotationId: 'q', policyNumber: 'P', periodStart: '2026-05-02', periodEnd: '2026-05-01' }).success).toBe(false)
    expect(createPolicySchema.safeParse({ quotationId: 'q', policyNumber: 'P', periodStart: '2026-05-01', periodEnd: '2026-05-01' }).success).toBe(true)
    expect(updatePolicySchema.safeParse({ periodStart: '2026-05-02', periodEnd: '2026-05-01' }).success).toBe(false)
    expect(updatePolicySchema.safeParse({}).success).toBe(true)
  })
})

import { isPlacementVisible } from '@/lib/quotationStatus'

describe('placement visibility on the quotation', () => {
  it('shows for INSURANCE_APPROVED and POLICY_ISSUED only', () => {
    expect(isPlacementVisible('INSURANCE_APPROVED')).toBe(true)
    expect(isPlacementVisible('POLICY_ISSUED')).toBe(true)
    for (const s of ['DRAFT', 'APPROVED', 'SENT_TO_INSURANCE', 'REVISION', undefined]) {
      expect(isPlacementVisible(s)).toBe(false)
    }
  })
})
