import { get, post } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import type { PaginatedResponse } from '@/types/api'
import type { BackendApprovalListData, BackendApprovalRequest } from '@/types/backend/payment'
import type { PaymentApprovalFilters, PaymentApprovalItem } from '@/types/paymentApproval'
import { mapApprovalRequest } from '@/lib/adapters/paymentApproval'

/** Payment approvals — payment-approvals.controller.ts: list/get payment:read; approve/reject payment:approve; cancel payment:update. */
const BASE = '/payment-approvals'

/** GET /payment-approvals?status&action&page&limit → { items, total, page, limit } */
export async function fetchPaymentApprovals(f: PaymentApprovalFilters = {}): Promise<PaginatedResponse<PaymentApprovalItem>> {
  const params: Record<string, string | number> = {}
  if (f.status) params.status = f.status
  if (f.action) params.action = f.action
  if (f.page)   params.page   = f.page
  if (f.limit)  params.limit  = f.limit
  const d = unwrap<BackendApprovalListData | undefined>(await get<WireEnvelope<BackendApprovalListData>>(BASE, { params }))
    ?? { items: [], total: 0, page: 1, limit: f.limit ?? 50 }
  return {
    success: true,
    data: d.items.map(mapApprovalRequest),
    pagination: { page: d.page, pageSize: d.limit, total: d.total, totalPages: Math.max(1, Math.ceil(d.total / d.limit)) },
  }
}

/** POST /payment-approvals/:id/approve { notes? } — executes the refund / deletion. Requester ≠ approver (backend 403). */
export async function approvePaymentRequest(id: string, notes?: string): Promise<PaymentApprovalItem> {
  const n = notes?.trim()
  return mapApprovalRequest(unwrap<BackendApprovalRequest>(await post<WireEnvelope<BackendApprovalRequest>>(`${BASE}/${id}/approve`, n ? { notes: n } : {})))
}

/** POST /payment-approvals/:id/reject { notes } — notes are required. */
export async function rejectPaymentRequest(id: string, notes: string): Promise<PaymentApprovalItem> {
  const n = notes.trim()
  if (!n) throw new Error('Notes are required when rejecting a request')
  return mapApprovalRequest(unwrap<BackendApprovalRequest>(await post<WireEnvelope<BackendApprovalRequest>>(`${BASE}/${id}/reject`, { notes: n })))
}

/** POST /payment-approvals/:id/cancel — only the requester (backend 403 otherwise). */
export async function cancelPaymentRequest(id: string): Promise<PaymentApprovalItem> {
  return mapApprovalRequest(unwrap<BackendApprovalRequest>(await post<WireEnvelope<BackendApprovalRequest>>(`${BASE}/${id}/cancel`, {})))
}
