/**
 * Raw backend Outgoing Payment (AP) types — outgoing-payments.controller.ts / .service.ts.
 * `{ success, data }` envelope; ids `_id` (unwrap → id); Decimal columns are STRINGS.
 *   GET    /policies/:policyId/outgoing-payments          data: { policyId, invoice, invoices, participants[] }
 *   POST   /policies/:policyId/outgoing-payments          payment:create   { policyParticipantId, amount, currency?, notes? }
 *   PATCH  /outgoing-payments/:id                         payment:update   { amount?, currency?, notes? }
 *   DELETE /outgoing-payments/:id                         payment:update   → { id, deletedInstallments }  (refused if any installment is paid)
 *   POST   /outgoing-payments/:id/installments            payment:create   { amount, dueDate?, paymentDate?, notes? } (one of the dates; max 4)
 *   PATCH  /outgoing-installments/:id                     payment:update   { amount?, dueDate?, notes? } (not once paid)
 *   POST   /outgoing-installments/:id/pay                 payment:update   { paymentDate }
 *   POST   /outgoing-installments/:id/proof               multipart `file`
 *   DELETE /outgoing-installments/:id                     body { reason? } — planned: deleted at once; PAID: reason required → approval request
 */
import type { BackendPendingApproval } from './payment'

export type BackendOutgoingPaymentStatus = 'WAITING_PAYMENT' | 'PARTIAL_PAYMENT' | 'FULLY_PAID'

export interface BackendOutgoingInstallment {
  id:                string
  outgoingPaymentId: string
  installmentOrder:  number | null
  amount:            string | null
  amountInWords?:    string | null
  dueDate:           string | null
  paymentDate:       string | null
  proofOfPaymentUrl: string | null
  notes:             string | null
  isPaid?:           boolean
  isOverdue?:        boolean
  pendingApproval?:  BackendPendingApproval | null
  createdAt:         string
  updatedAt:         string
}

export interface BackendOutgoingPayment {
  id:                  string
  policyParticipantId: string
  amount:              string | null
  amountInWords?:      string | null
  currency:            string | null
  notes:               string | null
  status:              BackendOutgoingPaymentStatus
  installments:        BackendOutgoingInstallment[]
  paid?:               string | null
  planned?:            string | null
  createdAt:           string
  updatedAt:           string
}

export interface BackendOutgoingParticipant {
  id:               string
  quotationId:      string
  orderNo:          number
  role:             string
  share:            string | number | null
  suggestedAmount:  string | null
  insuranceCompany: { id: string; code?: string; name: string }
  outgoingPayment:  BackendOutgoingPayment | null
  createdAt:        string
}

export interface BackendInvoiceRef { id: string; invoiceNumber: string; currency: string; nettPremium: string | null }

export interface BackendOutgoingPaymentListData {
  policyId:     string
  invoice:      BackendInvoiceRef | null
  invoices?:    BackendInvoiceRef[]
  participants: BackendOutgoingParticipant[]
}

export interface BackendCreateOutgoingPaymentPayload { policyParticipantId: string; amount: string; currency?: string; notes?: string }
export interface BackendUpdateOutgoingPaymentPayload { amount?: string; currency?: string; notes?: string | null }
export interface BackendCreateOutgoingInstallmentPayload { amount: string; dueDate?: string; paymentDate?: string; notes?: string }
export interface BackendUpdateOutgoingInstallmentPayload { amount?: string; dueDate?: string; notes?: string | null }
