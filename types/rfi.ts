/**
 * Frontend Request For Invoice (RFI) types.
 * Matches actual backend implementation.
 */

import type { PolicyParticipant } from './policy'

// ─── Status ───────────────────────────────────────────────────────
export type RfiStatus = 'DRAFT' | 'RFI_SUBMITTED' | 'RETURNED_TO_TECHNICAL' | 'READY_FOR_INVOICE'

export type RfiDocumentType = 'POLICY_DOCUMENT' | 'SIGNED_QS' | 'CN_DN' | 'RENEWAL_ATTACHMENT' | 'OTHER'

// ─── Checklist item ───────────────────────────────────────────────
export interface RfiChecklistItem {
  documentType: RfiDocumentType
  required:     boolean
  uploaded:     boolean
}

// ─── Document ─────────────────────────────────────────────────────
export interface RfiDocument {
  id:           string
  documentType: RfiDocumentType
  fileName:     string
  url:          string
  mimeType:     string
  fileSize:     number
  uploadedById: string
  createdAt:    string
  updatedAt:    string
}

// ─── Review (Finance actions) ─────────────────────────────────────
export interface RfiReview {
  id:        string
  action:    'APPROVED' | 'RETURNED'
  notes:     string | null
  createdAt: string
}

// ─── List item ────────────────────────────────────────────────────
export interface RfiListItem {
  id:              string
  requestNumber:   string
  policyId:        string
  status:          RfiStatus
  notes:           string | null
  submittedAt:     string | null
  createdAt:       string
  updatedAt:       string
  policyNumber:    string
  quotationNumber: string
  clientName:      string
  insuranceType:   string
}

// ─── Detail ───────────────────────────────────────────────────────
export interface RfiDetail extends RfiListItem {
  documents: RfiDocument[]
  reviews:   RfiReview[]
  checklist: RfiChecklistItem[]
}

// ─── Mutations ────────────────────────────────────────────────────

export interface CreateRfiPayload {
  notes?: string
}

export interface UpdateRfiPayload {
  notes?: string | null
}

export interface ApproveRfiPayload {
  notes?: string
}

export interface ReturnRfiPayload {
  notes: string
}

export interface RfiFilters {
  status?:   RfiStatus
  policyId?: string
}
