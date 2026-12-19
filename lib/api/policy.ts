// FILE: lib/api/policy.ts
// ═══════════════════════════════════════════════════════════════
// POLICY & PLACEMENT API — the real backend contract (ppmi-workflow-backend-2, policies.controller.ts).
// Wire shapes: types/backend/policy.ts · mapping: lib/adapters/policy.ts · rules: lib/validations/policy.ts.
//
//   fetchPolicyList          GET   /policies                          policy:read
//   fetchPolicyDetail        GET   /policies/:id                      policy:read
//   fetchPolicyHistory       GET   /policies/:id  (`histories`)       policy:read   — there is no /history endpoint
//   createPolicy             POST  /quotations/:id/issue-policy       policy:create (multipart, file optional)
//   updatePolicy             PATCH /policies/:id                      policy:update (only while POLICY_ISSUED)
//   uploadPolicyDocument     POST  /policies/:id/document             policy:update (multipart)
//   fetchPlacement           GET   /quotations/:id/placement          policy:read
//   replacePlacement         PUT   /quotations/:id/placement          policy:create (WHOLE set, total exactly 100.00)
//   validatePlacement        GET   /policies/:id → isComplete         policy:read
//   completePlacement        POST  /policies/:id/complete-placement   policy:update
//
// addLeader / addMember / updateMember / deleteMember are kept for compatibility: the backend has no per-participant
// endpoints, so each one reads the current placement, applies its single change and PUTs the whole set. The backend
// only accepts a COMPLETE set (one leader, total 100.00), so a single change succeeds only when the result is
// complete. The Policy screen therefore edits the whole set at once with replacePlacement.
// ═══════════════════════════════════════════════════════════════

import { get, post, patch, put } from '@/lib/api/client'
import { fromWire } from '@/lib/api/wireMapper'
import type { PaginatedResponse } from '@/types/api'
import type {
  AddParticipantPayload,
  CreatePolicyPayload,
  PlacementParticipantInput,
  PlacementState,
  PolicyDocument,
  PolicyFilters,
  PolicyHistoryEvent,
  PolicyListItem,
  UpdateParticipantPayload,
  UpdatePolicyPayload,
  ValidatePlacementResult,
} from '@/types/policy'
import type {
  BackendEnvelope,
  BackendPlacement,
  BackendPolicy,
  BackendPolicyDetail,
  BackendPolicyListData,
} from '@/types/backend/policy'
import {
  mapCreatePolicyFields,
  mapPlacement,
  mapPolicyDetail,
  mapPolicyHistoryEvent,
  mapPolicyListItem,
  mapPolicyListPagination,
  mapPolicyQueryParams,
  mapReplacePlacementPayload,
  mapUpdatePolicyPayload,
  mapValidatePlacementResult,
} from '@/lib/adapters/policy'

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

// ─── List ─────────────────────────────────────────────────────────
/** GET /policies — Permission: policy:read. `search` matches the policy number (backend `q`). */
export async function fetchPolicyList(
  filters: PolicyFilters & { page?: number; pageSize?: number } = {}
): Promise<PaginatedResponse<PolicyListItem>> {
  const res  = await get<BackendEnvelope<unknown>>('/policies', { params: mapPolicyQueryParams(filters) })
  const data = fromWire<BackendPolicyListData>(res.data)
  return mapPolicyListPagination(data.items.map(mapPolicyListItem), data)
}

// ─── Detail ───────────────────────────────────────────────────────
async function fetchBackendPolicyDetail(id: string): Promise<BackendPolicyDetail> {
  const res = await get<BackendEnvelope<unknown>>(`/policies/${id}`)
  return fromWire<BackendPolicyDetail>(res.data)
}

/** GET /policies/:id — policy + quotation summary + participants + totalShare + isComplete + histories. Permission: policy:read */
export async function fetchPolicyDetail(id: string): Promise<PolicyDocument> {
  return mapPolicyDetail(await fetchBackendPolicyDetail(id))
}

// ─── Issue (create) ───────────────────────────────────────────────
/**
 * POST /quotations/:quotationId/issue-policy — Permission: policy:create. multipart/form-data.
 * Backend rules: the quotation must be INSURANCE_APPROVED and have no policy yet; policyNumber required (may repeat on a
 * renewal); periodEnd not before periodStart; file optional (PDF / image / Office, max 50 MB).
 */
export async function createPolicy(payload: CreatePolicyPayload): Promise<{ id: string }> {
  const form = new FormData()
  for (const [k, v] of Object.entries(mapCreatePolicyFields(payload))) form.append(k, v)
  if (payload.file) form.append('file', payload.file)
  const res = await post<BackendEnvelope<unknown>>(`/quotations/${payload.quotationId}/issue-policy`, form, MULTIPART)
  return { id: fromWire<BackendPolicy>(res.data).id }
}

// ─── Update ───────────────────────────────────────────────────────
/** PATCH /policies/:id — Permission: policy:update. Backend: only while the policy is POLICY_ISSUED. */
export async function updatePolicy(id: string, payload: UpdatePolicyPayload): Promise<void> {
  await patch<BackendEnvelope<unknown>>(`/policies/${id}`, mapUpdatePolicyPayload(payload))
}

/** POST /policies/:id/document — Permission: policy:update. Uploads or replaces the policy document (field `file`). */
export async function uploadPolicyDocument(id: string, file: File): Promise<void> {
  const form = new FormData()
  form.append('file', file)
  await post<BackendEnvelope<unknown>>(`/policies/${id}/document`, form, MULTIPART)
}

// ─── Placement (whole set) ────────────────────────────────────────
/** GET /quotations/:quotationId/placement — Permission: policy:read. */
export async function fetchPlacement(quotationId: string): Promise<PlacementState> {
  const res = await get<BackendEnvelope<unknown>>(`/quotations/${quotationId}/placement`)
  return mapPlacement(fromWire<BackendPlacement>(res.data))
}

/**
 * PUT /quotations/:quotationId/placement — Permission: policy:create.
 * Replaces ALL participants. Backend: exactly one LEADER, a company only once, shares > 0 (≤ 2 decimals), total exactly
 * 100.00; allowed while the quotation is INSURANCE_APPROVED or POLICY_ISSUED and the placement is not completed yet.
 * The Policy screen only offers it once the policy has been issued (Blueprint §4).
 */
export async function replacePlacement(quotationId: string, rows: PlacementParticipantInput[]): Promise<PlacementState> {
  const res = await put<BackendEnvelope<unknown>>(`/quotations/${quotationId}/placement`, mapReplacePlacementPayload(rows))
  return mapPlacement(fromWire<BackendPlacement>(res.data))
}

/** "Validate Placement": the backend's own `isComplete` (one leader, total 100.00) from GET /policies/:id. */
export async function validatePlacement(id: string): Promise<ValidatePlacementResult> {
  const d = await fetchBackendPolicyDetail(id)
  return mapValidatePlacementResult(mapPlacement(d))
}

// ─── Complete Placement ──────────────────────────────────────────
/**
 * POST /policies/:id/complete-placement — Permission: policy:update.
 * Backend: the policy must be POLICY_ISSUED and the placement complete (one leader, total 100.00) → PLACEMENT_COMPLETED.
 */
export async function completePlacement(id: string): Promise<void> {
  await post<BackendEnvelope<unknown>>(`/policies/${id}/complete-placement`)
}

// ─── History ──────────────────────────────────────────────────────
/** History comes inside GET /policies/:id (`histories`); there is no separate endpoint. Placement edits are not recorded there. */
export async function fetchPolicyHistory(id: string): Promise<PolicyHistoryEvent[]> {
  const d = await fetchBackendPolicyDetail(id)
  return (d.histories ?? []).map(mapPolicyHistoryEvent)
}

// ─── Single-participant helpers (compatibility; see header) ───────
async function currentSet(id: string) {
  const d = await fetchBackendPolicyDetail(id)
  const rows = d.participants.map((p) => ({
    participantId:      p.id,
    insuranceCompanyId: p.insuranceCompany.id,
    role:               (p.role === 'LEADER' ? 'leader' : 'member') as 'leader' | 'member',
    sharePercentage:    Number(p.share),
  }))
  return { quotationId: d.quotationId, rows }
}

const strip = (rows: Awaited<ReturnType<typeof currentSet>>['rows']): PlacementParticipantInput[] =>
  rows.map(({ insuranceCompanyId, role, sharePercentage }) => ({ insuranceCompanyId, role, sharePercentage }))

export async function addLeader(id: string, payload: AddParticipantPayload): Promise<void> {
  const { quotationId, rows } = await currentSet(id)
  await replacePlacement(quotationId, [...strip(rows), { ...payload, role: 'leader' }])
}

export async function addMember(id: string, payload: AddParticipantPayload): Promise<void> {
  const { quotationId, rows } = await currentSet(id)
  await replacePlacement(quotationId, [...strip(rows), { ...payload, role: 'member' }])
}

export async function updateMember(id: string, memberId: string, payload: UpdateParticipantPayload): Promise<void> {
  const { quotationId, rows } = await currentSet(id)
  await replacePlacement(quotationId, strip(rows.map((r) => (r.participantId === memberId ? { ...r, ...payload } : r))))
}

export async function deleteMember(id: string, memberId: string): Promise<void> {
  const { quotationId, rows } = await currentSet(id)
  await replacePlacement(quotationId, strip(rows.filter((r) => r.participantId !== memberId)))
}
