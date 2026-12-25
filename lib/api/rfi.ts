import { get, post, patch, del } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import type { PaginatedResponse } from '@/types/api'
import type {
  RfiDetail,
  RfiListItem,
  RfiDocument,
  CreateRfiPayload,
  UpdateRfiPayload,
  ApproveRfiPayload,
  ReturnRfiPayload,
  RfiFilters,
  RfiDocumentType,
} from '@/types/rfi'
import type {
  BackendRfiListResponse,
  BackendRfiDetailResponse,
  BackendRfiCreateResponse,
  BackendRfiUpdateResponse,
  BackendRfiDocumentResponse,
  BackendRfiDeleteResponse,
} from '@/types/backend/rfi'
import {
  mapRfiDocument,
  mapRfiListItem,
  mapRfiDetail,
  mapCreateRfiPayload,
  mapUpdateRfiPayload,
  mapApproveRfiPayload,
  mapReturnRfiPayload,
  mapRfiQueryParams,
  mapRfiListPagination,
} from '@/lib/adapters/rfi'

// Backend (request-invoices.controller.ts) has no global prefix. Every response is `{ success, data }`
// with ids as `_id`; `unwrap` opens the envelope and maps `_id` → `id`.
const BASE = '/request-invoices'
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }
const EMPTY_LIST: BackendRfiListResponse = { items: [], total: 0, page: 1, limit: 50 }

// ─── List ─────────────────────────────────────────────────────────
/** GET /request-invoices — Permission: request-invoice.read */
export async function fetchRfiList(
  filters: RfiFilters & { page?: number; limit?: number } = {}
): Promise<PaginatedResponse<RfiListItem>> {
  const params   = mapRfiQueryParams(filters)
  const response = unwrap<BackendRfiListResponse | undefined>(
    await get<WireEnvelope<BackendRfiListResponse>>(BASE, { params })
  ) ?? EMPTY_LIST
  const items    = response.items.map(mapRfiListItem)
  return mapRfiListPagination(items, response)
}

// ─── Detail ───────────────────────────────────────────────────────
/** GET /request-invoices/:id — Permission: request-invoice.read
 * Returns RFI with documents, reviews, and computed checklist inline.
 */
export async function fetchRfiDetail(id: string): Promise<RfiDetail> {
  const response = unwrap<BackendRfiDetailResponse>(
    await get<WireEnvelope<BackendRfiDetailResponse>>(`${BASE}/${id}`)
  )
  return mapRfiDetail(response)
}

// ─── Create ───────────────────────────────────────────────────────
/** POST /policies/:policyId/request-invoices — Permission: request-invoice.create
 * Business rules (backend): policy must be PLACEMENT_COMPLETED; one RFI per policy; status starts DRAFT.
 */
export async function createRfi(policyId: string, payload: CreateRfiPayload): Promise<{ id: string }> {
  const response = unwrap<BackendRfiCreateResponse>(
    await post<WireEnvelope<BackendRfiCreateResponse>>(
      `/policies/${policyId}/request-invoices`,
      mapCreateRfiPayload(payload)
    )
  )
  return { id: response.id }
}

// ─── Update ───────────────────────────────────────────────────────
/** PATCH /request-invoices/:id — only while status is DRAFT or RETURNED_TO_TECHNICAL */
export async function updateRfi(id: string, payload: UpdateRfiPayload): Promise<void> {
  await patch<WireEnvelope<BackendRfiUpdateResponse>>(`${BASE}/${id}`, mapUpdateRfiPayload(payload))
}

// ─── Documents ────────────────────────────────────────────────────
/** POST /request-invoices/:id/documents — multipart/form-data
 * Permission: request-invoice.update
 */
export async function uploadRfiDocument(
  id: string,
  file: File,
  documentType: RfiDocumentType
): Promise<RfiDocument> {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('documentType', documentType)
  
  const response = unwrap<BackendRfiDocumentResponse>(
    await post<WireEnvelope<BackendRfiDocumentResponse>>(`${BASE}/${id}/documents`, formData, MULTIPART)
  )
  return mapRfiDocument(response)
}

/** DELETE /request-invoices/:id/documents/:documentId
 * Permission: request-invoice.update
 */
export async function deleteRfiDocument(id: string, documentId: string): Promise<void> {
  await del<WireEnvelope<BackendRfiDeleteResponse>>(`${BASE}/${id}/documents/${documentId}`)
}

// ─── Submit ───────────────────────────────────────────────────────
/** POST /request-invoices/:id/submit — Permission: request-invoice.submit
 * Backend validates: all required documents uploaded.
 * Status DRAFT → RFI_SUBMITTED.
 */
export async function submitRfi(id: string): Promise<void> {
  await post<WireEnvelope<BackendRfiUpdateResponse>>(`${BASE}/${id}/submit`, {})
}

// ─── Finance Actions ──────────────────────────────────────────────
/** POST /request-invoices/:id/approve — Permission: request-invoice.review
 * Finance approves: status RFI_SUBMITTED → READY_FOR_INVOICE.
 */
export async function approveRfi(id: string, payload: ApproveRfiPayload): Promise<void> {
  await post<WireEnvelope<BackendRfiUpdateResponse>>(`${BASE}/${id}/approve`, mapApproveRfiPayload(payload))
}

/** POST /request-invoices/:id/return — Permission: request-invoice.review
 * Finance returns to Technical: status RFI_SUBMITTED → RETURNED_TO_TECHNICAL.
 * Notes required.
 */
export async function returnRfi(id: string, payload: ReturnRfiPayload): Promise<void> {
  await post<WireEnvelope<BackendRfiUpdateResponse>>(`${BASE}/${id}/return`, mapReturnRfiPayload(payload))
}

// ─── Delete ───────────────────────────────────────────────────────
/** DELETE /request-invoices/:id — Permission: request-invoice.update
 * Soft delete (DRAFT only).
 */
export async function deleteRfi(id: string): Promise<void> {
  await del<WireEnvelope<BackendRfiDeleteResponse>>(`${BASE}/${id}`)
}
