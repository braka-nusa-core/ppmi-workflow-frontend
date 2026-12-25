/**
 * Raw backend Incoming Payment (AR) + Payment Approval types — from incoming-payments.controller/service and
 * payment-approvals.service (payments module). Every response is `{ success, data }`; ids arrive as `_id`
 * (lib/api/envelope.ts `unwrap` maps them to `id`). Prisma Decimal columns serialise as STRINGS.
 *
 *   GET    /invoices/:invoiceId/incoming-payments   data: { summary, payments[] }
 *   POST   /invoices/:invoiceId/incoming-payments   data: payment row
 *   GET    /incoming-payments/:id                   data: formatted payment
 *   PATCH  /incoming-payments/:id                   data: payment row
 *   POST   /incoming-payments/:id/proof             multipart `file`
 *   POST   /incoming-payments/:id/verify            { status: VERIFIED | REJECTED, notes? }  (payment:approve, recorder ≠ verifier)
 *   POST   /incoming-payments/:id/refund            { reason }  → approval request (nothing changes yet)
 *   DELETE /incoming-payments/:id                   { reason }  → approval request (nothing changes yet)
 */

export type BackendIncomingPaymentStatus = 'PAID' | 'REFUNDED'
export type BackendVerificationStatus = 'PENDING' | 'VERIFIED' | 'REJECTED'
export type BackendApprovalAction = 'INCOMING_REFUND' | 'INCOMING_DELETE' | 'OUTGOING_INSTALLMENT_DELETE'
export type BackendApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'

export interface BackendUserRef { id: string; fullname: string }

export interface BackendPendingApproval {
  id:            string
  action:        BackendApprovalAction
  reason:        string
  requestedById: string
  createdAt:     string
  requestedBy:   BackendUserRef | null
}

export interface BackendIncomingPayment {
  id:                string
  invoiceId:         string
  paymentDate:       string | null
  amount:            string | null
  currency:          string | null
  paymentMethod:     string | null
  bankId:            string | null
  bank?:             { id: string; name: string } | null
  receiptNumber:     string | null
  proofOfPaymentUrl: string | null
  status:            BackendIncomingPaymentStatus
  notes:             string | null
  recordedById:      string | null
  verificationStatus: BackendVerificationStatus
  verifiedById:      string | null
  verifiedAt:        string | null
  verificationNotes: string | null
  verifiedBy?:       BackendUserRef | null
  amountInWords?:    string | null
  pendingApproval?:  BackendPendingApproval | null
  invoice?:          { id: string; invoiceNumber: string; currency: string; status: string }
  createdAt:         string
  updatedAt:         string
}

export interface BackendPaymentListData {
  summary:  { balanceDue: string | null; paid: string | null; remaining: string | null; status: string }
  payments: BackendIncomingPayment[]
}

export interface BackendCreatePaymentPayload {
  paymentDate:    string
  amount:         string
  paymentMethod?: string
  bankId?:        string
  receiptNumber?: string
  notes?:         string
}

export interface BackendUpdatePaymentPayload {
  paymentDate?:   string
  amount?:        string
  paymentMethod?: string | null
  bankId?:        string | null
  receiptNumber?: string | null
  notes?:         string | null
}

export interface BackendVerifyPaymentPayload { status: 'VERIFIED' | 'REJECTED'; notes?: string }

// ─── Payment approval requests (GET /payment-approvals[/:id]) ─────
export type BackendApprovalTarget =
  | {
      type: 'INCOMING_PAYMENT'
      incomingPaymentId: string; invoiceId: string; invoiceNumber: string; receiptNumber: string | null
      amount: string | null; currency: string | null; paymentStatus: BackendIncomingPaymentStatus; isDeleted: boolean
    }
  | {
      type: 'OUTGOING_INSTALLMENT'
      outgoingInstallmentId: string; outgoingPaymentId: string; installmentOrder: number | null
      amount: string | null; currency: string | null; dueDate: string | null; paymentDate: string | null
      insuranceCompanyName: string | null; policyId: string | null; policyNumber?: string | null; isDeleted?: boolean
    }

export interface BackendApprovalRequest {
  id:            string
  action:        BackendApprovalAction
  status:        BackendApprovalStatus
  reason:        string
  requestedById: string
  decidedById:   string | null
  decidedAt:     string | null
  decisionNotes: string | null
  requestedBy:   BackendUserRef | null
  decidedBy:     BackendUserRef | null
  target:        BackendApprovalTarget | null
  createdAt:     string
  updatedAt:     string
}

export interface BackendApprovalListData { items: BackendApprovalRequest[]; total: number; page: number; limit: number }
