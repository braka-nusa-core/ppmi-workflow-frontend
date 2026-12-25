import { get, post, patch, del } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import type { PaginatedResponse } from '@/types/api'
import type { PaymentListItem, PaymentDocument, PaymentFilters, PaymentBalanceSummary } from '@/types/payment'
import type {
  BackendIncomingPayment, BackendPaymentListData, BackendApprovalRequest,
} from '@/types/backend/payment'
import type { PaymentApprovalItem } from '@/types/paymentApproval'
import { mapApprovalRequest } from '@/lib/adapters/paymentApproval'
import {
  mapPaymentListItem, mapPaymentDetail, mapBalanceSummary, mapCreatePaymentPayload, mapUpdatePaymentPayload,
  mapVerifyPayload, requireReason, type InvoiceContext,
} from '@/lib/adapters/payment'

/**
 * Incoming Payment (AR) API. Backend: incoming-payments.controller.ts (no global prefix; `{ success, data }`; `_id`).
 * Refund and delete do NOT act immediately: they create a PaymentApprovalRequest for the head of Finance.
 */
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

/** GET /invoices/:invoiceId/incoming-payments → { summary, payments } (no pagination, no query params). */
export async function fetchPaymentList(
  invoiceId: string,
  ctx: InvoiceContext = {},
  _filters: PaymentFilters & { page?: number } = {},
): Promise<PaginatedResponse<PaymentListItem> & { summary: PaymentBalanceSummary }> {
  const data = unwrap<BackendPaymentListData | undefined>(
    await get<WireEnvelope<BackendPaymentListData>>(`/invoices/${invoiceId}/incoming-payments`),
  )
  const payments = data?.payments ?? []
  const summary = data?.summary ?? { balanceDue: null, paid: null, remaining: null, status: ctx.status ?? 'UNPAID' }
  const items = payments.map((p) => mapPaymentListItem(p, summary, ctx))
  return {
    success: true,
    data: items,
    pagination: { page: 1, pageSize: items.length || 1, total: items.length, totalPages: 1 },
    summary: mapBalanceSummary(summary),
  }
}

/** GET /incoming-payments/:id */
export async function fetchPaymentDetail(id: string): Promise<PaymentDocument> {
  return mapPaymentDetail(unwrap<BackendIncomingPayment>(await get<WireEnvelope<BackendIncomingPayment>>(`/incoming-payments/${id}`)))
}

/** POST /invoices/:invoiceId/incoming-payments — amount is sent as an exact 2-decimal string. */
export async function createPayment(payload: {
  invoiceId: string; paidDate: string; paidAmount: number; paymentMethod: string
  bankId?: string; receiptNumber?: string; notes?: string
}): Promise<PaymentDocument> {
  const { invoiceId, ...rest } = payload
  const created = unwrap<BackendIncomingPayment>(
    await post<WireEnvelope<BackendIncomingPayment>>(`/invoices/${invoiceId}/incoming-payments`, mapCreatePaymentPayload(rest)),
  )
  return fetchPaymentDetail(created.id)
}

/** PATCH /incoming-payments/:id — the backend locks fields of a VERIFIED payment. */
export async function updatePayment(
  id: string,
  payload: { paidAmount?: number; paidDate?: string; paymentMethod?: string; bankId?: string; receiptNumber?: string; notes?: string },
): Promise<PaymentDocument> {
  await patch<WireEnvelope<BackendIncomingPayment>>(`/incoming-payments/${id}`, mapUpdatePaymentPayload(payload))
  return fetchPaymentDetail(id)
}

/** POST /incoming-payments/:id/proof (multipart `file`) → the updated row. */
export async function uploadPaymentProof(id: string, file: File): Promise<{ proofUrl: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const row = unwrap<BackendIncomingPayment>(
    await post<WireEnvelope<BackendIncomingPayment>>(`/incoming-payments/${id}/proof`, formData, MULTIPART),
  )
  return { proofUrl: row.proofOfPaymentUrl ?? '' }
}

/** POST /incoming-payments/:id/verify — payment:approve; the recorder cannot verify their own payment (backend 403). */
export async function verifyPayment(id: string, status: 'VERIFIED' | 'REJECTED', notes?: string): Promise<PaymentDocument> {
  const row = unwrap<BackendIncomingPayment>(
    await post<WireEnvelope<BackendIncomingPayment>>(`/incoming-payments/${id}/verify`, mapVerifyPayload(status, notes)),
  )
  return mapPaymentDetail(row)
}

/** POST /incoming-payments/:id/refund { reason } → an approval REQUEST (the payment is not refunded yet). */
export async function requestPaymentRefund(id: string, reason: string): Promise<PaymentApprovalItem> {
  return mapApprovalRequest(unwrap<BackendApprovalRequest>(
    await post<WireEnvelope<BackendApprovalRequest>>(`/incoming-payments/${id}/refund`, { reason: requireReason(reason) }),
  ))
}

/** DELETE /incoming-payments/:id with body { reason } → an approval REQUEST (nothing is deleted yet). */
export async function requestPaymentDelete(id: string, reason: string): Promise<PaymentApprovalItem> {
  return mapApprovalRequest(unwrap<BackendApprovalRequest>(
    await del<WireEnvelope<BackendApprovalRequest>>(`/incoming-payments/${id}`, { data: { reason: requireReason(reason) } }),
  ))
}
