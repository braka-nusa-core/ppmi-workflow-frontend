// Voucher API — vouchers.controller.ts (no global prefix; `{ success, data }`; ids `_id` → `id` via unwrap).
//   GET    /vouchers                       voucher:read     filters: type,status,currency,q,dates,invoiceId,outgoingPaymentId,page,limit
//   GET    /vouchers/:id                   voucher:read
//   POST   /vouchers                       voucher:create   number NNN/PV-PPMI/MM/YYYY is generated when voucherNumber is omitted
//   PATCH  /vouchers/:id                   voucher:update   only DRAFT / REJECTED
//   DELETE /vouchers/:id                   voucher:delete   only DRAFT / REJECTED
//   POST   /vouchers/:id/submit            voucher:update   DRAFT|REJECTED → WAITING_APPROVAL
//   POST   /vouchers/:id/approve           voucher:approve  WAITING_APPROVAL → APPROVED; the maker cannot approve their own voucher (403)
//   POST   /vouchers/:id/reject {notes}    voucher:approve  WAITING_APPROVAL → REJECTED (notes required)
//   POST   /vouchers/:id/mark-paid {paidAt} voucher:update  GENERAL + APPROVED only, once
import { get, post, patch, del } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import type { PaginatedResponse } from '@/types/api'
import type { VoucherDocument, VoucherListItem, VoucherFilters, VoucherPayload, CreateVoucherPayload } from '@/types/voucher'
import type { BackendVoucherListData } from '@/types/backend/voucher'
import { buildVoucherQuery, requireNotes, dateToISO } from '@/lib/adapters/voucher'

const BASE = '/vouchers'

export async function fetchVoucherList(filters: VoucherFilters = {}): Promise<PaginatedResponse<VoucherListItem>> {
  const d = unwrap<BackendVoucherListData | undefined>(await get<WireEnvelope<BackendVoucherListData>>(BASE, { params: buildVoucherQuery(filters) }))
    ?? { items: [], total: 0, page: 1, limit: filters.limit ?? 50 }
  return {
    success: true,
    data: d.items,
    pagination: { page: d.page, pageSize: d.limit, total: d.total, totalPages: Math.max(1, Math.ceil(d.total / d.limit)) },
  }
}

export async function fetchVoucherDetail(id: string): Promise<VoucherDocument> {
  return unwrap<VoucherDocument>(await get<WireEnvelope<VoucherDocument>>(`${BASE}/${id}`))
}

export async function createVoucher(payload: CreateVoucherPayload): Promise<VoucherDocument> {
  return unwrap<VoucherDocument>(await post<WireEnvelope<VoucherDocument>>(BASE, payload))
}

export async function updateVoucher(id: string, payload: VoucherPayload): Promise<VoucherDocument> {
  return unwrap<VoucherDocument>(await patch<WireEnvelope<VoucherDocument>>(`${BASE}/${id}`, payload))
}

export async function deleteVoucher(id: string): Promise<void> {
  await del<WireEnvelope<unknown>>(`${BASE}/${id}`)
}

export async function submitVoucher(id: string): Promise<VoucherDocument> {
  return unwrap<VoucherDocument>(await post<WireEnvelope<VoucherDocument>>(`${BASE}/${id}/submit`, {}))
}

export async function approveVoucher(id: string): Promise<VoucherDocument> {
  return unwrap<VoucherDocument>(await post<WireEnvelope<VoucherDocument>>(`${BASE}/${id}/approve`, {}))
}

export async function rejectVoucher(id: string, notes: string): Promise<VoucherDocument> {
  return unwrap<VoucherDocument>(await post<WireEnvelope<VoucherDocument>>(`${BASE}/${id}/reject`, { notes: requireNotes(notes) }))
}

export async function markVoucherPaid(id: string, paidAt: string): Promise<VoucherDocument> {
  const iso = dateToISO(paidAt)
  if (!iso) throw new Error('Payment date is required')
  return unwrap<VoucherDocument>(await post<WireEnvelope<VoucherDocument>>(`${BASE}/${id}/mark-paid`, { paidAt: iso }))
}

export async function uploadVoucherAttachment(voucherId: string, file: File): Promise<void> {
  const data = new FormData()
  data.append('file', file)
  await post(`${BASE}/${voucherId}/documents`, data, { headers: { 'Content-Type': 'multipart/form-data' } })
}

export async function deleteVoucherAttachment(voucherId: string, documentId: string): Promise<void> {
  await del(`${BASE}/${voucherId}/documents/${documentId}`)
}
