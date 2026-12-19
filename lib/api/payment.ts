import { get, post, patch, del } from '@/lib/api/client'
import type { PaginatedResponse } from '@/types/api'
import type { PaymentListItem, PaymentDocument, PaymentFilters, PaymentBalanceSummary } from '@/types/payment'
import type {
  BackendPaymentListResponse,
  BackendPaymentDetailEnvelope,
  BackendPaymentMutationEnvelope,
} from '@/types/backend/payment'
import {
  mapPaymentListItem,
  mapPaymentDetail,
  mapPaymentQueryParams,
  mapPaymentListPagination,
  mapCreatePaymentPayload,
  mapUpdatePaymentPayload,
  mapBalanceSummary,
} from '@/lib/adapters/payment'

/**
 * Incoming Payment (AR) API layer.
 * Endpoints: /invoices/:invoiceId/incoming-payments, /incoming-payments/:id
 */

// ─── List (invoice-scoped) ────────────────────────────────────────
/** GET /invoices/:invoiceId/incoming-payments */
export async function fetchPaymentList(
  invoiceId: string,
  filters: PaymentFilters & { page?: number } = {}
): Promise<PaginatedResponse<PaymentListItem> & { summary: PaymentBalanceSummary }> {
  const params = mapPaymentQueryParams(filters)
  const response = await get<BackendPaymentListResponse>(
    `/invoices/${invoiceId}/incoming-payments`,
    { params }
  )
  const items = response.data.map(mapPaymentListItem)
  const summary = mapBalanceSummary(response.summary)
  return {
    ...mapPaymentListPagination(items, response.pagination ?? { page: 1, limit: 50, total: items.length, totalPages: 1 }),
    summary,
  }
}

// ─── Detail ───────────────────────────────────────────────────────
/** GET /incoming-payments/:id */
export async function fetchPaymentDetail(id: string): Promise<PaymentDocument> {
  const envelope = await get<BackendPaymentDetailEnvelope>(`/incoming-payments/${id}`)
  return mapPaymentDetail(envelope.data)
}

// ─── Create (invoice-scoped) ──────────────────────────────────────
/** POST /invoices/:invoiceId/incoming-payments */
export async function createPayment(payload: {
  invoiceId:       string
  paidDate:        string
  paidAmount:      number
  paymentMethod:   string
  bankId?:         string
  receiptNumber?:  string
  notes?:          string
}): Promise<PaymentDocument> {
  const { invoiceId, ...rest } = payload
  const envelope = await post<BackendPaymentMutationEnvelope>(
    `/invoices/${invoiceId}/incoming-payments`,
    mapCreatePaymentPayload(rest)
  )
  return fetchPaymentDetail(envelope.data.id)
}

// ─── Update ───────────────────────────────────────────────────────
/** PATCH /incoming-payments/:id */
export async function updatePayment(
  id: string,
  payload: {
    paidAmount?:      number
    paidDate?:        string
    paymentMethod?:   string
    bankId?:          string
    receiptNumber?:   string
    notes?:           string
  }
): Promise<PaymentDocument> {
  const envelope = await patch<BackendPaymentMutationEnvelope>(`/incoming-payments/${id}`, mapUpdatePaymentPayload(payload))
  return fetchPaymentDetail(envelope.data.id)
}

// ─── Delete ───────────────────────────────────────────────────────
/** DELETE /incoming-payments/:id */
export async function deletePayment(id: string): Promise<void> {
  await del<{ success: boolean }>(`/incoming-payments/${id}`)
}

// ─── Upload Proof ─────────────────────────────────────────────────
/** POST /incoming-payments/:id/proof */
export async function uploadPaymentProof(id: string, file: File): Promise<{ proofUrl: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const response = await post<{ success: boolean; data: { proofUrl: string } }>(
    `/incoming-payments/${id}/proof`,
    formData
  )
  return response.data
}

// ─── Refund ───────────────────────────────────────────────────────
/** POST /incoming-payments/:id/refund */
export async function refundPayment(id: string, reason: string): Promise<PaymentDocument> {
  const envelope = await post<BackendPaymentMutationEnvelope>(
    `/incoming-payments/${id}/refund`,
    { reason }
  )
  return fetchPaymentDetail(envelope.data.id)
}