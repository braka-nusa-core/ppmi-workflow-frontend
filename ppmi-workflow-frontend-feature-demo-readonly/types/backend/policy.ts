// FILE: types/backend/policy.ts
// ═══════════════════════════════════════════════════════════════
// BACKEND POLICY & PLACEMENT CONTRACT (raw wire shapes, after the `_id`→`id` mapping of lib/api/wireMapper)
//
// Source: ppmi-workflow-backend-2 — src/policies/policies.controller.ts, policies.validation.ts,
// policies.service.ts, policy.shared.ts, docs/module-policies.md, prisma `Policy` / `PolicyParticipant` / `PolicyHistory`.
//
//   POST  quotations/:id/issue-policy        multipart: policyNumber (required), policyDate, periodStart, periodEnd, file   policy:create
//   GET   quotations/:id/placement           → BackendPlacement                                                              policy:read
//   PUT   quotations/:id/placement           { participants[] } replaces the WHOLE set; one LEADER, no duplicates, total 100.00   policy:create
//   GET   policies                           ?status&insuranceTypeId&quotationId&q&page&limit → { items,total,page,limit }   policy:read
//   GET   policies/:id                       → BackendPolicyDetail (with participants, totalShare, isComplete, histories)   policy:read
//   PATCH policies/:id                       { policyNumber?, policyDate?, periodStart?, periodEnd? } only while POLICY_ISSUED   policy:update
//   POST  policies/:id/document              multipart: file                                                                 policy:update
//   POST  policies/:id/complete-placement    (no body)                                                                       policy:update
//   GET   insurance-companies                ?q&page&limit (max 200) → { items,total,page,limit }                            insurance-company:read
//
// Success envelope { success, data }. Decimals (share) arrive as strings. There is NO /policies/:id/history endpoint:
// history comes inside GET policies/:id (`histories`).
// ═══════════════════════════════════════════════════════════════

export type BackendPolicyStatus = 'POLICY_ISSUED' | 'PLACEMENT_COMPLETED'
export type BackendParticipantRole = 'LEADER' | 'MEMBER'

export interface BackendPolicyQuotationSummary {
  id:              string
  quotationNumber: string
  status:          string
  technicalUnitId: string | null
  client:          { id: string; name: string } | null
  insuranceType:   { id: string; name: string } | null
}

export interface BackendPolicy {
  id:                   string
  quotationId:          string
  policyNumber:         string
  policyDate:           string | null
  periodStart:          string | null
  periodEnd:            string | null
  insuranceTypeId:      string
  policyDocumentUrl:    string | null
  policyDocumentName:   string | null
  issuedById:           string | null
  placementCompletedAt: string | null
  status:               BackendPolicyStatus
  createdAt:            string
  updatedAt:            string
  quotation?:           BackendPolicyQuotationSummary
}

/**
 * LEGACY participant shape of the old RFI contract — still imported by types/backend/rfi.ts and mapped by
 * `mapParticipant` in lib/adapters/policy.ts. Not a Policy backend shape; the RFI module moves to the real contract in Phase 3.
 */
export interface BackendPolicyParticipant {
  id:                    string
  insuranceCompanyId:    string
  insuranceCompanyName?: string
  sharePercentage:       number
}

export interface BackendPlacementParticipant {
  id:             string
  quotationId:    string
  policyId:       string | null
  role:           BackendParticipantRole
  /** Decimal(5,2) → string on the wire. */
  share:          string | number
  orderNo:        number
  insuranceCompany: { id: string; code: string; name: string }
}

/** GET/PUT quotations/:id/placement; also spread into GET policies/:id. */
export interface BackendPlacement {
  participants: BackendPlacementParticipant[]
  totalShare:   number
  isComplete:   boolean
}

export interface BackendPolicyHistory {
  id:         string
  policyId:   string
  fromStatus: BackendPolicyStatus | null
  toStatus:   BackendPolicyStatus
  action:     string | null
  actorId:    string | null
  note:       string | null
  createdAt:  string
}

export interface BackendPolicyDetail extends BackendPolicy, BackendPlacement {
  histories: BackendPolicyHistory[]
}

export interface BackendPolicyListData {
  items: BackendPolicy[]
  total: number
  page:  number
  limit: number
}

export interface BackendEnvelope<T> {
  success: boolean
  message?: string
  data:    T
}

// ─── Requests ──────────────────────────────────────────────────
export interface BackendUpdatePolicyPayload {
  policyNumber?: string
  policyDate?:   string | null
  periodStart?:  string | null
  periodEnd?:    string | null
}

export interface BackendPlacementParticipantInput {
  insuranceCompanyId: string
  role:               BackendParticipantRole
  share:              number
  orderNo?:           number
}

export interface BackendReplacePlacementPayload {
  participants: BackendPlacementParticipantInput[]
}

export interface BackendPolicyQueryParams {
  status?:          BackendPolicyStatus
  insuranceTypeId?: string
  quotationId?:     string
  q?:               string
  page?:            number
  limit?:           number
}

export interface BackendInsuranceCompany {
  id:     string
  code:   string
  name:   string
  status?: string | null
  contactPerson?: string | null
  email?: string | null
}

export interface BackendInsuranceCompanyListData {
  items: BackendInsuranceCompany[]
  total: number
  page:  number
  limit: number
}
