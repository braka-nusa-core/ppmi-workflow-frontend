/**
 * Frontend Policy Placement types.
 * Mirrors the latest Policy API Specification.
 */

// ─── Status ────────────────────────────────────────────────────────
export type PolicyStatus =
  | 'WAITING_POLICY'
  | 'POLICY_ISSUED'          // backend PolicyStatus: issued, placement not completed yet
  | 'POLICY_CREATED'
  | 'PLACEMENT_IN_PROGRESS'
  | 'PLACEMENT_COMPLETED'
  | 'READY_FOR_RFI'

// ─── Participant (Leader / Member) ──────────────────────────────────
export type ParticipantRole = 'leader' | 'member'

export interface PolicyParticipant {
  id:                    string
  insuranceCompanyId:    string
  insuranceCompanyName?: string
  role:                  ParticipantRole
  sharePercentage:       number
  insuranceCompanyCode?: string
  orderNo?:              number
}

// ─── List item (table row) ────────────────────────────────────────
export interface PolicyListItem {
  id:               string
  quotationId:      string
  quotationNumber?: string
  policyNumber:     string
  policyDate:       string
  insured?:         string
  status:           PolicyStatus
  totalShare?:      number
  createdAt:        string
  updatedAt:        string
  // Present on real (backend) records; the demo dataset does not provide them.
  periodStart?:         string | null
  periodEnd?:           string | null
  policyDocumentUrl?:   string | null
  policyDocumentName?:  string | null
  placementCompletedAt?: string | null
  /** Quotation's CLIENT (not the insured — the backend policy summary does not carry `insured`). */
  clientName?:          string
  insuranceTypeName?:   string
  quotationStatus?:     string
}

// ─── Full document ────────────────────────────────────────────────
export interface PolicyDocument extends PolicyListItem {
  leader:      PolicyParticipant | null
  members:     PolicyParticipant[]
  // Convenience — leader + members combined, in display order.
  participants: PolicyParticipant[]
  /** Backend `isComplete`: exactly one leader and a total of 100.00. Real records only. */
  isPlacementComplete?: boolean
  /** Policy history as returned INSIDE the policy detail (no separate endpoint). Real records only. */
  history?: PolicyHistoryEvent[]
}

// ─── Create / update payloads ─────────────────────────────────────
export interface CreatePolicyPayload {
  quotationId:  string
  policyNumber: string
  /** Optional on the backend. */
  policyDate?:  string
  periodStart?: string
  periodEnd?:   string
  /** Optional policy document (PDF / image / Office, max 50 MB). */
  file?:        File | null
}

/** PATCH policies/:id — quotationId and the file are not editable here (the file has its own upload call). */
export type UpdatePolicyPayload = Partial<Omit<CreatePolicyPayload, 'quotationId' | 'file'>> & { quotationId?: string }

export interface AddParticipantPayload {
  insuranceCompanyId: string
  sharePercentage:    number
}

export interface UpdateParticipantPayload {
  sharePercentage: number
}

/** One row of the WHOLE-SET placement the backend expects (PUT quotations/:id/placement). */
export interface PlacementParticipantInput {
  insuranceCompanyId: string
  role:               ParticipantRole
  sharePercentage:    number
}

export interface PlacementState {
  participants: PolicyParticipant[]
  totalShare:   number
  isComplete:   boolean
}

export interface InsuranceCompanyOption {
  id:   string
  code: string
  name: string
  status?: string | null
  contactPerson?: string | null
  email?: string | null
}

// ─── Validation result ────────────────────────────────────────────
export interface ValidatePlacementResult {
  valid:      boolean
  totalShare: number
  message?:   string
}

// ─── History ───────────────────────────────────────────────────────
export interface PolicyHistoryEvent {
  id:           string
  action:       string
  description?: string
  performedBy:  string
  createdAt:    string
}

// ─── Filters ───────────────────────────────────────────────────────
export interface PolicyFilters {
  search?:        string
  status?:        PolicyStatus
  insuranceType?: string
  /** GET /policies?quotationId= — the policy issued for one quotation. */
  quotationId?:   string
}