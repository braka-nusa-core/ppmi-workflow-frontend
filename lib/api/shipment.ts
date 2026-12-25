import { get, post, patch, del } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import { isShipmentDocumentType, type ShipmentDocumentType } from '@/lib/shipmentDocuments'
import type { PaginatedResponse } from '@/types/api'
import type {
  ShipmentDocument, ShipmentListItem, CreateShipmentPayload, UpdateShipmentPayload,
  DeliverShipmentPayload, ShipmentFilters, ShipmentAttachment,
} from '@/types/shipment'
import type {
  BackendShipmentListData, BackendShipmentDetail, BackendShipmentRow, BackendShipmentDocumentItem,
  BackendShipmentQueryParams,
} from '@/types/backend/shipment'
import {
  mapShipmentListItem, mapShipmentDetail, mapShipmentAttachment,
  mapCreateShipmentPayload, mapUpdateShipmentPayload, mapDeliverPayload,
} from '@/lib/adapters/shipment'

/**
 * Shipment API layer — endpoints and DTOs documented in types/backend/shipment.ts.
 * Mutations other than create/documents return the bare row (no documents/invoice),
 * so callers invalidate and refetch the detail.
 */

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

// ─── List ─────────────────────────────────────────────────────────
/** GET /shipments — server-side status / invoiceId filter and pagination only (no search, no sort). */
export async function fetchShipmentList(
  filters: ShipmentFilters & { page?: number; pageSize?: number } = {}
): Promise<PaginatedResponse<ShipmentListItem>> {
  const params: BackendShipmentQueryParams = {}
  if (filters.status)    params.status = filters.status
  if (filters.invoiceId) params.invoiceId = filters.invoiceId
  params.page  = String(filters.page ?? 1)
  params.limit = String(filters.pageSize ?? 25)

  const res = await get<WireEnvelope>('/shipments', { params })
  const data = unwrap<BackendShipmentListData | undefined>(res)
  const total = data?.total ?? 0
  const limit = data?.limit ?? Number(params.limit)
  return {
    success: true,
    data: (data?.items ?? []).map(mapShipmentListItem),
    pagination: {
      page:       data?.page ?? Number(params.page),
      pageSize:   limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  }
}

// ─── Detail ───────────────────────────────────────────────────────
/** GET /shipments/:id */
export async function fetchShipmentDetail(id: string): Promise<ShipmentDocument> {
  const res = await get<WireEnvelope>(`/shipments/${id}`)
  const data = unwrap<BackendShipmentDetail | undefined>(res)
  if (!data) throw new Error('Empty response from shipments')
  return mapShipmentDetail(data)
}

// ─── Create ───────────────────────────────────────────────────────
/** POST /shipments { invoiceIds, … } → one shipment for one or more invoices, created with status SHIPPED. */
export async function createShipment(payload: CreateShipmentPayload): Promise<{ id: string }> {
  const { invoiceIds, ...rest } = payload
  const ids = [...new Set(invoiceIds.map((i) => i.trim()).filter(Boolean))]
  if (ids.length === 0) throw new Error('Select at least one invoice')
  const res = await post<WireEnvelope>('/shipments', { invoiceIds: ids, ...mapCreateShipmentPayload(rest) })
  return { id: unwrap<BackendShipmentRow>(res).id }
}

// ─── Invoices of a shipment (not allowed once COMPLETED; a shipment keeps at least one) ───
/** POST /shipments/:id/invoices { invoiceIds } */
export async function addShipmentInvoices(id: string, invoiceIds: string[]): Promise<void> {
  const ids = [...new Set(invoiceIds.filter(Boolean))]
  if (ids.length === 0) throw new Error('Select at least one invoice')
  await post<WireEnvelope>(`/shipments/${id}/invoices`, { invoiceIds: ids })
}

/** DELETE /shipments/:id/invoices/:invoiceId */
export async function removeShipmentInvoice(id: string, invoiceId: string): Promise<void> {
  await del<WireEnvelope>(`/shipments/${id}/invoices/${invoiceId}`)
}

// ─── Update ───────────────────────────────────────────────────────
/** PATCH /shipments/:id — rejected by the backend once COMPLETED */
export async function updateShipment(id: string, payload: UpdateShipmentPayload): Promise<{ id: string }> {
  const res = await patch<WireEnvelope>(`/shipments/${id}`, mapUpdateShipmentPayload(payload))
  return { id: unwrap<BackendShipmentRow>(res).id }
}

// ─── Status transitions ───────────────────────────────────────────
/** POST /shipments/:id/deliver — SHIPPED → DELIVERED */
export async function deliverShipment(id: string, payload: DeliverShipmentPayload): Promise<{ id: string }> {
  const res = await post<WireEnvelope>(`/shipments/${id}/deliver`, mapDeliverPayload(payload))
  return { id: unwrap<BackendShipmentRow>(res).id }
}

/**
 * POST /shipments/:id/complete — DELIVERED → COMPLETED. Needs every invoice PAID, every policy participant's outgoing payment
 * FULLY_PAID and the required documents. On failure the backend returns ONE message listing all problems
 * ("Shipment cannot be completed: a; b"): use parseCompletionProblems (lib/shipmentDocuments.ts) to show each of them.
 */
export async function completeShipment(id: string): Promise<{ id: string }> {
  const res = await post<WireEnvelope>(`/shipments/${id}/complete`)
  return { id: unwrap<BackendShipmentRow>(res).id }
}

// ─── Documents ────────────────────────────────────────────────────
/** POST /shipments/:id/documents (multipart: file + documentType ∈ RFI|CN_DN|COVER_NOTE|POLICY|INVOICE|OTHER). Locked after COMPLETED. */
export async function uploadShipmentDocument(id: string, documentType: ShipmentDocumentType, file: File): Promise<ShipmentAttachment> {
  if (!isShipmentDocumentType(documentType)) throw new Error('Select a document type')
  const formData = new FormData()
  formData.append('documentType', documentType)
  formData.append('file', file)
  const res = await post<WireEnvelope>(`/shipments/${id}/documents`, formData, MULTIPART)
  return mapShipmentAttachment(unwrap<BackendShipmentDocumentItem>(res))
}

/** DELETE /shipments/:id/documents/:documentId (soft delete) */
export async function deleteShipmentDocument(id: string, documentId: string): Promise<void> {
  await del<WireEnvelope>(`/shipments/${id}/documents/${documentId}`)
}
