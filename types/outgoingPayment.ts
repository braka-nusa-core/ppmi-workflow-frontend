/**
 * Frontend Outgoing Payment (AP) types.
 * Matches Phase 4B backend contract: policy-scoped, participant-grouped.
 */

// ─── Status ────────────────────────────────────────────────────────
export type OutgoingPaymentStatus = 'WAITING_PAYMENT' | 'PARTIAL_PAYMENT' | 'FULLY_PAID'

// ─── Installment ───────────────────────────────────────────────────
export interface OutgoingInstallmentItem {
  id:               string
  paymentId:        string
  installmentOrder: number
  amount:           string
  amountInWords?:   string
  paymentDate:      string
  notes?:           string
  proofUrl?:        string
  createdAt:        string
}

// ─── Payment (nested in participant) ──────────────────────────────
export interface OutgoingPaymentItem {
  id:            string
  participantId: string
  amount:        string
  amountInWords?: string
  currency:      string
  notes?:        string
  status:        OutgoingPaymentStatus
  installments:  OutgoingInstallmentItem[]
  paid:          string
  createdAt:     string
  updatedAt:     string
}

// ─── Insurance Company ────────────────────────────────────────────
export interface InsuranceCompanySummary {
  id:   string
  code?: string
  name: string
}

// ─── Participant (root-level list item) ───────────────────────────
export interface PolicyParticipantWithPayment {
  id:               string
  quotationId:      string
  orderNo:          number
  role:             string
  share:            number
  suggestedAmount:  string | null
  insuranceCompany: InsuranceCompanySummary
  outgoingPayment:  OutgoingPaymentItem | null
  createdAt:        string
}

// ─── Invoice summary ──────────────────────────────────────────────
export interface InvoiceSummary {
  id:            string
  invoiceNumber: string
  currency:      string
  nettPremium:   string
}

// ─── List response (policy-scoped) ────────────────────────────────
export interface OutgoingPaymentListResponse {
  policyId:     string
  invoice:      InvoiceSummary | null
  participants: PolicyParticipantWithPayment[]
}

// ─── Create payment payload ───────────────────────────────────────
export interface CreateOutgoingPaymentPayload {
  policyParticipantId: string
  amount:              number
  currency?:           string
  notes?:              string
}

// ─── Update payment payload ───────────────────────────────────────
export interface UpdateOutgoingPaymentPayload {
  amount?:   number
  currency?: string
  notes?:    string | null
}

// ─── Create installment payload ───────────────────────────────────
export interface CreateOutgoingInstallmentPayload {
  amount:       number
  paymentDate:  string
  notes?:       string
}

// ─── Filters (policy-scoped, no global flat list) ────────────────
export interface OutgoingPaymentFilters {
  policyId: string
}
