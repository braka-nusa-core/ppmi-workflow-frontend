import { get, post, patch, del } from '@/lib/api/client'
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
  mapRfiListItem,
  mapRfiDetail,
  mapCreateRfiPayload,
  mapUpdateRfiPayload,
  mapApproveRfiPayload,
  mapReturnRfiPayload,
  mapRfiQueryParams,
  mapRfiListPagination,
} from '@/lib/adapters/rfi'

const BASE = '/api/v1/request-invoices'

// ─── List ─────────────────────────────────────────────────────────
/** GET /api/v1/request-invoices — Permission: request-invoice.read */
export async function fetchRfiList(
  filters: RfiFilters & { page?: number; limit?: number } = {}
): Promise<PaginatedResponse<RfiListItem>> {
  const params   = mapRfiQueryParams(filters)
  const response = await get<BackendRfiListResponse>(BASE, { params })
  const items    = response.items.map(mapRfiListItem)
  return mapRfiListPagination(items, response)
}

// ─── Detail ───────────────────────────────────────────────────────
/** GET /api/v1/request-invoices/:id — Permission: request-invoice.read
 * Returns RFI with documents, reviews, and computed checklist inline.
 */
export async function fetchRfiDetail(id: string): Promise<RfiDetail> {
  const response = await get<BackendRfiDetailResponse>(`${BASE}/${id}`)
  return mapRfiDetail(response)
}

// ─── Create ───────────────────────────────────────────────────────
/** POST /api/v1/policies/:policyId/request-invoices — Permission: request-invoice.create
 * Business rules: policy must be PLACEMENT_COMPLETED; one RFI per policy; status starts DRAFT.
 */
export async function createRfi(policyId: string, payload: CreateRfiPayload): Promise<{ id: string }> {
  const response = await post<BackendRfiCreateResponse>(
    `/api/v1/policies/${policyId}/request-invoices`,
    mapCreateRfiPayload(payload)
  )
  return { id: response.id }
}

// ─── Update ───────────────────────────────────────────────────────
/** PATCH /api/v1/request-invoices/:id — only while status is DRAFT or RETURNED_TO_TECHNICAL */
export async function updateRfi(id: string, payload: UpdateRfiPayload): Promise<void> {
  await patch<BackendRfiUpdateResponse>(`${BASE}/${id}`, mapUpdateRfiPayload(payload))
}

// ─── Documents ────────────────────────────────────────────────────
/** POST /api/v1/request-invoices/:id/documents — multipart/form-data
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
  
  const response = await post<BackendRfiDocumentResponse>(`${BASE}/${id}/documents`, formData)
  return {
    id:           response.id,
    documentType: response.documentType,
    fileName:     response.fileName,
    url:          response.url,
    mimeType:     '',
    fileSize:     0,
    uploadedById: '',
    createdAt:    new Date().toISOString(),
    updatedAt:    new Date().toISOString(),
  }
}

/** DELETE /api/v1/request-invoices/:id/documents/:documentId
 * Permission: request-invoice.update
 */
export async function deleteRfiDocument(id: string, documentId: string): Promise<void> {
  await del<BackendRfiDeleteResponse>(`${BASE}/${id}/documents/${documentId}`)
}

// ─── Submit ───────────────────────────────────────────────────────
/** POST /api/v1/request-invoices/:id/submit — Permission: request-invoice.submit
 * Backend validates: all required documents uploaded.
 * Status DRAFT → RFI_SUBMITTED.
 */
export async function submitRfi(id: string): Promise<void> {
  await post<BackendRfiUpdateResponse>(`${BASE}/${id}/submit`, {})
}

// ─── Finance Actions ──────────────────────────────────────────────
/** POST /api/v1/request-invoices/:id/approve — Permission: request-invoice.review
 * Finance approves: status RFI_SUBMITTED → READY_FOR_INVOICE.
 */
export async function approveRfi(id: string, payload: ApproveRfiPayload): Promise<void> {
  await post<BackendRfiUpdateResponse>(`${BASE}/${id}/approve`, mapApproveRfiPayload(payload))
}

/** POST /api/v1/request-invoices/:id/return — Permission: request-invoice.review
 * Finance returns to Technical: status RFI_SUBMITTED → RETURNED_TO_TECHNICAL.
 * Notes required.
 */
export async function returnRfi(id: string, payload: ReturnRfiPayload): Promise<void> {
  await post<BackendRfiUpdateResponse>(`${BASE}/${id}/return`, mapReturnRfiPayload(payload))
}

// ─── Delete ───────────────────────────────────────────────────────
/** DELETE /api/v1/request-invoices/:id — Permission: request-invoice.update
 * Soft delete (DRAFT only).
 */
export async function deleteRfi(id: string): Promise<void> {
  await del<BackendRfiDeleteResponse>(`${BASE}/${id}`)
}
