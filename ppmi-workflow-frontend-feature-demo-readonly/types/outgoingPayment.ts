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
  /** Planned due date — an installment with no paymentDate is only planned (not yet paid). */
  dueDate?:         string
  /** Optional: set once the bank transaction happened (POST /outgoing-installments/:id/pay). */
  paymentDate?:     string
  isPaid:           boolean
  isOverdue:        boolean
  notes?:           string
  proofUrl?:        string
  /** A delete request for this PAID installment is waiting for the head of Finance. */
  pendingApproval?: { id: string; action: string; reason: string; requestedById: string; requestedByName?: string; createdAt: string }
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
  planned?:      string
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
  nettPremium:   string | null
}

// ─── List response (policy-scoped) ────────────────────────────────
export interface OutgoingPaymentListResponse {
  policyId:     string
  invoice:      InvoiceSummary | null
  invoices?:    InvoiceSummary[]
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
// Backend: dueDate OR paymentDate is required; at most 4 installments per outgoing payment.
export interface CreateOutgoingInstallmentPayload {
  amount:       number
  dueDate?:     string
  paymentDate?: string
  notes?:       string
}
export interface UpdateOutgoingInstallmentPayload {
  amount?:  number
  dueDate?: string
  notes?:   string | null
}

// ─── Filters (policy-scoped, no global flat list) ────────────────
export interface OutgoingPaymentFilters {
  policyId: string
}
