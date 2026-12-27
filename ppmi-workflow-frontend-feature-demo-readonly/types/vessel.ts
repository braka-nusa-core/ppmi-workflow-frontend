// FILE: types/vessel.ts
// Vessel Master (read-only) — mirrors the backend as it exists (GET /vessels).
// Only fields the backend stores are listed: no IMO, flag, trading area, photos or documents.
import type { VesselPolicyStatus } from '@/lib/clientDirectory/statuses'

export interface Vessel {
  id:           string
  name:         string
  vesselType:   string | null
  builtYear:    number | null
  /** Prisma Decimal arrives as a string on the wire → number; null stays null (never 0). */
  grossTonnage: number | null
  vesselClass:  string | null
}

export interface VesselListQuery {
  /** Name search (backend `q`). Omitted when empty. */
  q?:    string
  page:  number
  /** Backend allows 1–200 (default 50). */
  limit: number
}

export interface VesselListPage {
  items: Vessel[]
  total: number
  page:  number
  limit: number
}

/**
 * One policy row as returned inside GET /vessels/:id. The backend selects exactly these fields
 * (all non-deleted policies of the vessel — NOT filtered to "active"): the *Raw columns,
 * insured text and client name are not part of this response.
 */
export interface VesselPolicySummary {
  id:           string
  clientId:     string
  policyNumber: string | null
  periodStart:  string | null
  periodEnd:    string | null
  clubCode:     string | null
  /** Stored enum value as-is (ON / NEW_VESSEL / OFF / CANCEL / SELL); never interpreted. */
  status:       VesselPolicyStatus | null
}

/** GET /vessels/:id */
export interface VesselDetail extends Vessel {
  policies: VesselPolicySummary[]
}

/**
 * POST /vessels body (vessel:create). `name` is required; empty optional fields are OMITTED
 * (the backend rejects null / "" on create). grossTonnage must be a JSON number, never a string.
 */
export interface CreateVesselPayload {
  name:          string
  vesselType?:   string
  builtYear?:    number
  grossTonnage?: number
  vesselClass?:  string
}

/**
 * PATCH /vessels/:id body (vessel:update). Only CHANGED fields are sent; `null` clears an optional
 * field (never ""). `name` cannot be null.
 */
export interface UpdateVesselPayload {
  name?:         string
  vesselType?:   string | null
  builtYear?:    number | null
  grossTonnage?: number | null
  vesselClass?:  string | null
}

/** Editable form fields (all strings, as typed). */
export type VesselFormField = 'name' | 'vesselType' | 'builtYear' | 'grossTonnage' | 'vesselClass'
export type VesselFormValues = Record<VesselFormField, string>
