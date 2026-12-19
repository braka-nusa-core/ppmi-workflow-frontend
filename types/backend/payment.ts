/**
 * Raw backend Incoming Payment (AR) response/payload types.
 *
 * Actual backend contract from incoming-payments.controller.ts +
 * incoming-payments.service.ts (Phase 4).
 *
 * Endpoints:
 * - GET /invoices/:invoiceId/incoming-payments
 * - POST /invoices/:invoiceId/incoming-payments
 * - PATCH /incoming-payments/:id
 * - DELETE /incoming-payments/:id
 * - POST /incoming-payments/:id/proof (upload file)
 * - POST /incoming-payments/:id/refund
 *
 * Origin: invoiceId. Status: UNPAID → PARTIAL → PAID (system-computed).
 *
 * Used ONLY in lib/adapters/payment.ts — never imported by components.
 */

// ─── Status ────────────────────────────────────────────────────────
/**
 * Per the latest Finance API Specification's documented Incoming
 * Payment status flow: UNPAID → PARTIAL → PAID (system-derived from
 * Total Invoice - Total Payment = Remaining Balance).
 */
export type BackendPaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID'

// ─── List/detail item ──────────────────────────────────────────────
export interface BackendPaymentItem {
  id:               string
  invoiceId:        string
  paymentDate:      string
  amount:           number
  paymentMethod:    string
  bankId?:          string          // FK to Bank
  receiptNumber?:   string          // auto-generated if omitted
  notes?:           string
  status:           BackendPaymentStatus
  createdBy:        string
  createdAt:        string
  updatedAt:        string
}

export type BackendPaymentDetail = BackendPaymentItem

// ─── List response with balance summary ───────────────────────────
export interface BackendPaymentListResponse {
  success:    boolean
  data:       BackendPaymentItem[]
  summary: {
    balanceDue:   number
    paid:         number
    remaining:    number
    status:       BackendPaymentStatus
  }
  pagination?: { page: number; limit: number; total: number; totalPages: number }
}

export interface BackendPaymentDetailEnvelope {
  success:  boolean
  message?: string
  data:     BackendPaymentDetail
}

export interface BackendPaymentMutationEnvelope {
  success:  boolean
  message?: string
  data:     { id: string; status: BackendPaymentStatus }
}

// ─── Create payload ──────────────────────────────────────────────
/**
 * POST /invoices/:invoiceId/incoming-payments
 * { paymentDate, amount, paymentMethod, bankId, receiptNumber, notes }
 * receiptNumber is optional; backend auto-generates if omitted.
 */
export interface BackendCreatePaymentPayload {
  paymentDate:      string
  amount:           number
  paymentMethod:    string
  bankId?:          string
  receiptNumber?:   string
  notes?:           string
}

export interface BackendUpdatePaymentPayload {
  paymentDate?:     string
  amount?:          number
  paymentMethod?:   string | null
  bankId?:          string | null
  receiptNumber?:   string | null
  notes?:           string | null
}

export interface BackendRefundPaymentPayload {
  reason: string
}

// ─── Query params ──────────────────────────────────────────────────
export interface BackendPaymentQueryParams {
  invoiceId?: string
  status?:    string
  search?:    string
  page?:      string
  limit?:     string
}