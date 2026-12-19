import { get, post, patch, del } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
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
/** POST /invoices/:invoiceId/shipments → created with status SHIPPED */
export async function createShipment(invoiceId: string, payload: CreateShipmentPayload): Promise<{ id: string }> {
  const res = await post<WireEnvelope>(`/invoices/${invoiceId}/shipments`, mapCreateShipmentPayload(payload))
  return { id: unwrap<BackendShipmentRow>(res).id }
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

/** POST /shipments/:id/complete — DELIVERED → COMPLETED (backend checks paid invoice + paid underwriters) */
export async function completeShipment(id: string): Promise<{ id: string }> {
  const res = await post<WireEnvelope>(`/shipments/${id}/complete`)
  return { id: unwrap<BackendShipmentRow>(res).id }
}

// ─── Documents ────────────────────────────────────────────────────
/** POST /shipments/:id/documents (multipart: file + documentType) */
export async function uploadShipmentDocument(id: string, documentType: string, file: File): Promise<ShipmentAttachment> {
  const formData = new FormData()
  formData.append('documentType', documentType)
  formData.append('file', file)
  const res = await post<WireEnvelope>(`/shipments/${id}/documents`, formData)
  return mapShipmentAttachment(unwrap<BackendShipmentDocumentItem>(res))
}

/** DELETE /shipments/:id/documents/:documentId (soft delete) */
export async function deleteShipmentDocument(id: string, documentId: string): Promise<void> {
  await del<WireEnvelope>(`/shipments/${id}/documents/${documentId}`)
}
