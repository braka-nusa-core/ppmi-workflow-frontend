import { z } from 'zod'

/**
 * POST quotations/:id/issue-policy (multipart) — issuePolicySchema in the backend (policies.validation.ts):
 * policyNumber required; policyDate / periodStart / periodEnd optional; periodEnd must not be earlier than periodStart.
 * (The old form required the policy date; the backend does not, so neither do we.)
 */
const optionalDate = z.string().optional()
const periodOrdered = (v: { periodStart?: string; periodEnd?: string }) =>
  !v.periodStart || !v.periodEnd || v.periodStart <= v.periodEnd
const periodMessage = { message: 'Period end must not be earlier than period start', path: ['periodEnd'] }

export const createPolicySchema = z.object({
  quotationId:  z.string().min(1, 'Quotation is required'),
  policyNumber: z.string().trim().min(1, 'Policy number is required'),
  policyDate:   optionalDate,
  periodStart:  optionalDate,
  periodEnd:    optionalDate,
}).refine(periodOrdered, periodMessage)

export type CreatePolicyFormData = z.infer<typeof createPolicySchema>

/** PATCH policies/:id — updatePolicySchema (all optional; dates may be cleared). */
export const updatePolicySchema = z.object({
  quotationId:  z.string().optional(),
  policyNumber: z.string().trim().min(1, 'Policy number is required').optional(),
  policyDate:   optionalDate,
  periodStart:  optionalDate,
  periodEnd:    optionalDate,
}).refine(periodOrdered, periodMessage)

export type UpdatePolicyFormData = z.infer<typeof updatePolicySchema>

// ─── Placement (whole set) ─────────────────────────────────────────
// Mirrors replacePlacementSchema (policies.validation.ts): at least one participant, exactly one LEADER,
// a company only once, share > 0 and ≤ 100 with at most 2 decimals, total EXACTLY 100.00 (compared in hundredths).
export const PLACEMENT_TOTAL_HUNDREDTHS = 10_000

export interface PlacementDraftRow {
  insuranceCompanyId: string
  role:               'leader' | 'member'
  /** NaN / undefined while the input is empty. */
  sharePercentage:    number | undefined
}

export const toHundredths = (share: number): number => Math.round(share * 100)

const validShare = (n: number | undefined): n is number =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 100 && Math.abs(n * 100 - Math.round(n * 100)) < 1e-6

/** Sum of the valid shares, in percent (e.g. 99.5). */
export function placementTotal(rows: PlacementDraftRow[]): number {
  return rows.reduce((sum, r) => sum + (validShare(r.sharePercentage) ? toHundredths(r.sharePercentage) : 0), 0) / 100
}

/** Every reason the set would be refused by the backend; empty = it can be saved. */
export function placementIssues(rows: PlacementDraftRow[]): string[] {
  const issues: string[] = []
  if (rows.length === 0) return ['Add at least one participant.']
  if (rows.some((r) => !r.insuranceCompanyId)) issues.push('Choose an insurance company for every row.')
  const leaders = rows.filter((r) => r.role === 'leader').length
  if (leaders !== 1) issues.push(leaders === 0 ? 'Placement must have exactly one Leader.' : 'Only one Leader is allowed.')
  const ids = rows.map((r) => r.insuranceCompanyId).filter(Boolean)
  if (new Set(ids).size !== ids.length) issues.push('An insurance company can only appear once.')
  if (rows.some((r) => !validShare(r.sharePercentage))) issues.push('Each share must be greater than 0, at most 100, with at most 2 decimals.')
  else if (rows.reduce((sum, r) => sum + toHundredths(r.sharePercentage as number), 0) !== PLACEMENT_TOTAL_HUNDREDTHS) {
    issues.push(`Total share must be exactly 100% (currently ${placementTotal(rows)}%).`)
  }
  return issues
}

/**
 * Matches POST /api/v1/policies/:id/leader and /members request bodies:
 * { insuranceCompanyId, sharePercentage }.
 */
export const addParticipantSchema = z.object({
  insuranceCompanyId: z.string().min(1, 'Insurance company is required'),
  sharePercentage: z
    .number({ invalid_type_error: 'Share percentage is required' })
    .gt(0, 'Share must be greater than 0')
    .lte(100, 'Share cannot exceed 100'),
})

export type AddParticipantFormData = z.infer<typeof addParticipantSchema>

export const updateParticipantSchema = z.object({
  sharePercentage: z
    .number({ invalid_type_error: 'Share percentage is required' })
    .gt(0, 'Share must be greater than 0')
    .lte(100, 'Share cannot exceed 100'),
})

export type UpdateParticipantFormData = z.infer<typeof updateParticipantSchema>