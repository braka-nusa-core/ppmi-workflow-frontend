/**
 * RFI adapters — map raw backend RFI records to frontend shapes.
 */

import type {
  RfiListItem,
  RfiDetail,
  RfiChecklistItem,
  RfiDocument,
  RfiReview,
  CreateRfiPayload,
  UpdateRfiPayload,
  ApproveRfiPayload,
  ReturnRfiPayload,
  RfiFilters,
} from '@/types/rfi'
import type {
  BackendRfiListResponse,
  BackendRfiDetail,
  BackendRfiListItem,
  BackendRfiDocument,
  BackendRfiReview,
  BackendRfiChecklistItem,
  BackendCreateRfiPayload,
  BackendUpdateRfiPayload,
  BackendApproveRfiPayload,
  BackendReturnRfiPayload,
} from '@/types/backend/rfi'
import { mapParticipant } from '@/lib/adapters/policy'

// ════════════════════════════════════════════════════════════════
// RESPONSE ADAPTERS  (backend → frontend)
// ════════════════════════════════════════════════════════════════

export function mapRfiListItem(item: BackendRfiListItem): RfiListItem {
  return {
    id:            item.id,
    requestNumber: item.requestNumber,
    policyId:      item.policyId,
    status:        item.status,
    notes:         item.notes,
    submittedAt:   item.submittedAt,
    createdAt:     item.createdAt,
    updatedAt:     item.updatedAt,
    policyNumber:    item.policy.policyNumber,
    quotationNumber: item.policy.quotation.quotationNumber,
    clientName:      item.policy.quotation.client.name,
    insuranceType:   item.policy.quotation.insuranceType.name,
  }
}

export function mapRfiDocument(doc: BackendRfiDocument): RfiDocument {
  return {
    id:           doc.id,
    documentType: doc.documentType,
    fileName:     doc.fileName ?? '',
    url:          doc.url ?? '',
    mimeType:     doc.mimeType ?? '',
    fileSize:     doc.fileSize ?? 0,
    uploadedById: doc.uploadedById ?? '',
    createdAt:    doc.createdAt,
    updatedAt:    doc.updatedAt,
  }
}

export function mapRfiReview(review: BackendRfiReview): RfiReview {
  return {
    id:        review.id,
    action:    review.action,
    notes:     review.notes,
    createdAt: review.createdAt,
  }
}

export function mapRfiChecklistItem(item: BackendRfiChecklistItem): RfiChecklistItem {
  return {
    documentType: item.documentType,
    required:     item.required,
    uploaded:     item.uploaded,
  }
}

export function mapRfiDetail(item: BackendRfiDetail): RfiDetail {
  return {
    ...mapRfiListItem(item),
    documents: item.documents.map(mapRfiDocument),
    reviews:   item.reviews.map(mapRfiReview),
    checklist: item.checklist.map(mapRfiChecklistItem),
  }
}

// ════════════════════════════════════════════════════════════════
// REQUEST ADAPTERS  (frontend → backend)
// ════════════════════════════════════════════════════════════════

export function mapCreateRfiPayload(payload: CreateRfiPayload): BackendCreateRfiPayload {
  const result: BackendCreateRfiPayload = {}
  if (payload.notes !== undefined) result.notes = payload.notes
  return result
}

export function mapUpdateRfiPayload(payload: UpdateRfiPayload): BackendUpdateRfiPayload {
  const result: BackendUpdateRfiPayload = {}
  if (payload.notes !== undefined) result.notes = payload.notes
  return result
}

export function mapApproveRfiPayload(payload: ApproveRfiPayload): BackendApproveRfiPayload {
  const result: BackendApproveRfiPayload = {}
  if (payload.notes !== undefined) result.notes = payload.notes
  return result
}

export function mapReturnRfiPayload(payload: ReturnRfiPayload): BackendReturnRfiPayload {
  return { notes: payload.notes }
}

export function mapRfiQueryParams(filters: RfiFilters & { page?: number; limit?: number }) {
  const params: Record<string, number | string> = {}
  if (filters.status)  params.status  = filters.status
  if (filters.policyId) params.policyId = filters.policyId
  if (filters.page)    params.page    = filters.page
  if (filters.limit)   params.limit   = filters.limit
  return params
}

// ─── Pagination adapter ───────────────────────────────────────────
// Backend returns { items, total, page, limit }
export function mapRfiListPagination(
  items: RfiListItem[],
  response: { total: number; page: number; limit: number }
) {
  return {
    success: true,
    data: items,
    pagination: {
      total:      response.total,
      page:       response.page,
      pageSize:   response.limit,
      totalPages: Math.ceil(response.total / response.limit),
    },
  }
}
