/**
 * Raw backend Request For Invoice (RFI) types.
 * Matches actual backend response shapes.
 */

// ─── Status ────────────────────────────────────────────────────────
export type BackendRfiStatus = 'DRAFT' | 'RFI_SUBMITTED' | 'RETURNED_TO_TECHNICAL' | 'READY_FOR_INVOICE'

// ─── Document type ─────────────────────────────────────────────────
export type BackendRfiDocumentType = 
  | 'POLICY_DOCUMENT'
  | 'SIGNED_QS'
  | 'CN_DN'
  | 'RENEWAL_ATTACHMENT'
  | 'OTHER'

// ─── Checklist item (computed by backend) ──────────────────────────
export interface BackendRfiChecklistItem {
  documentType: BackendRfiDocumentType
  required:     boolean
  uploaded:     boolean
}

// ─── Document ──────────────────────────────────────────────────────
// Prisma RequestInvoiceDocument row (file metadata columns are nullable in the schema).
export interface BackendRfiDocument {
  id:           string
  documentType: BackendRfiDocumentType
  fileName:     string | null
  url:          string | null
  mimeType:     string | null
  fileSize:     number | null
  uploadedById: string | null
  createdAt:    string
  updatedAt:    string
}

// ─── Review ────────────────────────────────────────────────────────
export interface BackendRfiReview {
  id:        string
  reviewerId: string | null
  action:    'APPROVED' | 'RETURNED'
  notes:     string | null
  createdAt: string
}

// ─── Policy summary (included in list/detail) ──────────────────────
export interface BackendRfiPolicySummary {
  id:             string
  policyNumber:   string
  status:         string
  quotation: {
    id:               string
    quotationNumber:  string
    status:           string
    technicalUnitId:  string
    client:           { id: string; name: string }
    insuranceType:    { id: string; name: string }
  }
}

// ─── List item (raw backend response) ──────────────────────────────
export interface BackendRfiListItem {
  id:            string
  requestNumber: string
  policyId:      string
  status:        BackendRfiStatus
  notes:         string | null
  submittedAt:   string | null
  createdAt:     string
  updatedAt:     string
  policy:        BackendRfiPolicySummary
}

// ─── Detail (raw backend response) ────────────────────────────────
export interface BackendRfiDetail extends BackendRfiListItem {
  documents: BackendRfiDocument[]
  reviews:   BackendRfiReview[]
  checklist: BackendRfiChecklistItem[]
}

// ─── Response payloads (the `data` of the backend `{ success, data }` envelope) ──
// Ids arrive as `_id` on the wire; lib/api/envelope.ts `unwrap` maps them to `id`.

// List data: { items, total, page, limit }
export interface BackendRfiListResponse {
  items: BackendRfiListItem[]
  total: number
  page:  number
  limit: number
}

// Detail data: RFI row + documents + reviews + computed checklist
export type BackendRfiDetailResponse = BackendRfiDetail

// Create data: the created RFI row
export interface BackendRfiCreateResponse {
  id:            string
  requestNumber: string
  policyId:      string
  status:        BackendRfiStatus
  notes:         string | null
  createdAt:     string
}

// Mutation data: the updated RFI row
export interface BackendRfiUpdateResponse {
  id:            string
  requestNumber: string
  status:        BackendRfiStatus
}

// Upload data: the created document row
export type BackendRfiDocumentResponse = BackendRfiDocument

// DELETE /request-invoices/:id and …/documents/:documentId return { id }
export interface BackendRfiDeleteResponse {
  id: string
}

// ─── Request payloads ──────────────────────────────────────────────

export interface BackendCreateRfiPayload {
  notes?: string
}

export interface BackendUpdateRfiPayload {
  notes?: string | null
}

export interface BackendApproveRfiPayload {
  notes?: string
}

export interface BackendReturnRfiPayload {
  notes: string
}

export interface BackendUploadDocumentPayload {
  file:         File
  documentType: BackendRfiDocumentType
}

// ─── Query params ──────────────────────────────────────────────────
export interface BackendRfiQueryParams {
  page?:     number
  limit?:    number
  status?:   BackendRfiStatus
  policyId?: string
}
