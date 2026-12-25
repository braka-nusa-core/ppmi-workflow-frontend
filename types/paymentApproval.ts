// Payment approval requests (backend payment-approvals.service.ts). Refund / delete of a recorded payment and
// deletion of a PAID outgoing installment wait here for the head of Finance (payment:approve; requester ≠ decider).
export type PaymentApprovalAction = 'INCOMING_REFUND' | 'INCOMING_DELETE' | 'OUTGOING_INSTALLMENT_DELETE'
export type PaymentApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export interface PaymentApprovalItem {
  id:              string
  action:          PaymentApprovalAction
  status:          PaymentApprovalStatus
  reason:          string
  requestedById:   string
  requestedByName?: string
  decidedByName?:  string
  decidedAt?:      string
  decisionNotes?:  string
  createdAt:       string
  /** Short human label of what the request targets (receipt / invoice, or insurer / installment). */
  targetLabel:     string
  targetKind:      'INCOMING_PAYMENT' | 'OUTGOING_INSTALLMENT' | 'UNKNOWN'
  /** Where to open the target (invoice for AR, policy for AP) — undefined when the backend does not say. */
  targetHref?:     string
  amount:          string | null
  currency:        string | null
}

export interface PaymentApprovalFilters { status?: PaymentApprovalStatus; action?: PaymentApprovalAction; page?: number; limit?: number }
