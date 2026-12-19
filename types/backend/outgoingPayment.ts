/**
 * Raw backend Outgoing Payment (AP) response/payload types.
 *
 * Backend contract (Phase 4B):
 * - GET /policies/:policyId/outgoing-payments → participant-grouped list
 * - POST /policies/:policyId/outgoing-payments
 * - PATCH /outgoing-payments/:id
 * - POST /outgoing-payments/:id/installments
 * - POST /outgoing-installments/:id/proof
 * - DELETE /outgoing-installments/:id
 *
 * Origin: policyParticipantId (NOT insuranceCompanyId).
 */

// ─── Status ────────────────────────────────────────────────────────
export type BackendOutgoingPaymentStatus = 'WAITING_PAYMENT' | 'PARTIAL_PAYMENT' | 'FULLY_PAID'

// ─── Installment ───────────────────────────────────────────────────
export interface BackendOutgoingInstallmentItem {
  id:               string
  outgoingPaymentId: string
  installmentOrder: number
  amount:           string
  amountInWords?:   string
  paymentDate:      string
  notes?:           string
  proofUrl?:        string
  createdAt:        string
}

// ─── Payment (nested in participant) ──────────────────────────────
export interface BackendOutgoingPaymentItem {
  id:                 string
  policyParticipantId: string
  amount:             string
  amountInWords?:     string
  currency:           string
  notes?:             string
  status:             BackendOutgoingPaymentStatus
  installments:       BackendOutgoingInstallmentItem[]
  paid:               string
  createdAt:          string
  updatedAt:          string
}

// ─── Insurance Company (nested in participant) ────────────────────
export interface BackendInsuranceCompanySummary {
  id:   string
  code?: string
  name: string
}

// ─── Participant (root-level item in list response) ───────────────
export interface BackendPolicyParticipantWithPayment {
  id:               string
  quotationId:      string
  orderNo:          number
  role:             string
  share:            number
  suggestedAmount:  string | null
  insuranceCompany: BackendInsuranceCompanySummary
  outgoingPayment:  BackendOutgoingPaymentItem | null
  createdAt:        string
}

// ─── Invoice summary (in list response) ───────────────────────────
export interface BackendInvoiceSummary {
  id:            string
  invoiceNumber: string
  currency:      string
  nettPremium:   string
}

// ─── List response (policy-scoped) ────────────────────────────────
export interface BackendOutgoingPaymentListResponse {
  policyId:     string
  invoice:      BackendInvoiceSummary | null
  participants: BackendPolicyParticipantWithPayment[]
}

// ─── Create payload ──────────────────────────────────────────────
/**
 * POST /policies/:policyId/outgoing-payments
 * { policyParticipantId, amount, currency?, notes? }
 */
export interface BackendCreateOutgoingPaymentPayload {
  policyParticipantId: string
  amount:              number
  currency?:           string
  notes?:              string
}

// ─── Update payload ──────────────────────────────────────────────
/**
 * PATCH /outgoing-payments/:id
 * { amount?, currency?, notes? }
 */
export interface BackendUpdateOutgoingPaymentPayload {
  amount?:   number
  currency?: string
  notes?:    string | null
}

// ─── Create installment payload ──────────────────────────────────
/**
 * POST /outgoing-payments/:id/installments
 * { amount, paymentDate, notes? }
 */
export interface BackendCreateOutgoingInstallmentPayload {
  amount:       number
  paymentDate:  string
  notes?:       string
}
