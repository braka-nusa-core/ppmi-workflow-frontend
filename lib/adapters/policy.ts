// FILE: lib/adapters/policy.ts
// ═══════════════════════════════════════════════════════════════
// Policy & Placement adapters — backend wire shapes (types/backend/policy.ts) ⇄ frontend domain (types/policy.ts).
//
// The domain types stay as the UI knows them (PolicyListItem / PolicyDocument / PolicyParticipant with role
// 'leader' | 'member' and sharePercentage as a number), so RFI and Outgoing Payment, which read them, keep working.
//
// Things the backend does NOT provide are left undefined, never invented:
//   • the list has no participants → `totalShare` is undefined there (the column shows "—");
//   • the quotation summary carries the CLIENT, not the insured → `clientName`, not `insured`;
//   • history rows carry only `actorId` (no user name) → `performedBy` is that id, or "—".
// ═══════════════════════════════════════════════════════════════

import type {
  InsuranceCompanyOption,
  PlacementParticipantInput,
  PlacementState,
  PolicyDocument,
  PolicyFilters,
  PolicyHistoryEvent,
  PolicyListItem,
  PolicyParticipant,
  UpdatePolicyPayload,
  CreatePolicyPayload,
  ValidatePlacementResult,
} from '@/types/policy'
import type {
  BackendInsuranceCompany,
  BackendPlacement,
  BackendPlacementParticipant,
  BackendPolicy,
  BackendPolicyParticipant,
  BackendPolicyDetail,
  BackendPolicyHistory,
  BackendPolicyListData,
  BackendPolicyQueryParams,
  BackendReplacePlacementPayload,
  BackendUpdatePolicyPayload,
} from '@/types/backend/policy'
import { placementIssues, type PlacementDraftRow } from '@/lib/validations/policy'

// ════════════════════════════════════════════════════════════════
// RESPONSE ADAPTERS  (backend → frontend)
// ════════════════════════════════════════════════════════════════

export function mapPolicyListItem(item: BackendPolicy): PolicyListItem {
  return {
    id:              item.id,
    quotationId:     item.quotationId,
    quotationNumber: item.quotation?.quotationNumber,
    policyNumber:    item.policyNumber,
    policyDate:      item.policyDate ?? '',
    status:          item.status,
    createdAt:       item.createdAt,
    updatedAt:       item.updatedAt,
    periodStart:          item.periodStart,
    periodEnd:            item.periodEnd,
    policyDocumentUrl:    item.policyDocumentUrl,
    policyDocumentName:   item.policyDocumentName,
    placementCompletedAt: item.placementCompletedAt,
    clientName:           item.quotation?.client?.name,
    insuranceTypeName:    item.quotation?.insuranceType?.name,
    quotationStatus:      item.quotation?.status,
  }
}

/** LEGACY (old RFI wire shape) — kept unchanged because lib/adapters/rfi.ts still calls it. */
export function mapParticipant(p: BackendPolicyParticipant, role: 'leader' | 'member'): PolicyParticipant {
  return {
    id:                   p.id,
    insuranceCompanyId:   p.insuranceCompanyId,
    insuranceCompanyName: p.insuranceCompanyName,
    role,
    sharePercentage:      p.sharePercentage,
  }
}

/** Backend placement participant → domain participant. */
export function mapPlacementParticipant(p: BackendPlacementParticipant): PolicyParticipant {
  return {
    id:                    p.id,
    insuranceCompanyId:    p.insuranceCompany.id,
    insuranceCompanyName:  p.insuranceCompany.name,
    insuranceCompanyCode:  p.insuranceCompany.code,
    role:                  p.role === 'LEADER' ? 'leader' : 'member',
    sharePercentage:       Number(p.share),
    orderNo:               p.orderNo,
  }
}

export function mapPlacement(p: BackendPlacement): PlacementState {
  return {
    participants: p.participants.map(mapPlacementParticipant),
    totalShare:   Number(p.totalShare),
    isComplete:   p.isComplete,
  }
}

/** Backend action codes that already have a label in the timeline; anything else is shown as received. */
const HISTORY_LABELS: Record<string, string> = {
  ISSUE:              'Policy Created',
  COMPLETE_PLACEMENT: 'Placement Completed',
  UPDATE:             'Policy Updated',
}

export function mapPolicyHistoryEvent(h: BackendPolicyHistory): PolicyHistoryEvent {
  const action = h.action ? (HISTORY_LABELS[h.action] ?? h.action) : h.toStatus
  const transition = `${h.fromStatus ?? '—'} → ${h.toStatus}`
  return {
    id:          h.id,
    action,
    description: h.note ? `${transition} · ${h.note}` : transition,
    performedBy: h.actorId ?? '—',
    createdAt:   h.createdAt,
  }
}

export function mapPolicyDetail(d: BackendPolicyDetail): PolicyDocument {
  const participants = d.participants.map(mapPlacementParticipant)
  return {
    ...mapPolicyListItem(d),
    totalShare:          Number(d.totalShare),
    isPlacementComplete: d.isComplete,
    leader:              participants.find((p) => p.role === 'leader') ?? null,
    members:             participants.filter((p) => p.role === 'member'),
    participants,
    history:             (d.histories ?? []).map(mapPolicyHistoryEvent),
  }
}

/** Outcome of "Validate Placement" — the backend's own `isComplete`, with the reasons spelled out. */
export function mapValidatePlacementResult(p: PlacementState): ValidatePlacementResult {
  if (p.isComplete) return { valid: true, totalShare: p.totalShare }
  const rows: PlacementDraftRow[] = p.participants.map((x) => ({
    insuranceCompanyId: x.insuranceCompanyId, role: x.role, sharePercentage: x.sharePercentage,
  }))
  return { valid: false, totalShare: p.totalShare, message: placementIssues(rows).join(' ') }
}

export function mapInsuranceCompany(c: BackendInsuranceCompany): InsuranceCompanyOption {
  return { id: c.id, code: c.code, name: c.name, status: c.status, contactPerson: c.contactPerson, email: c.email }
}

// ════════════════════════════════════════════════════════════════
// REQUEST ADAPTERS  (frontend → backend)
// ════════════════════════════════════════════════════════════════

/** Empty strings mean "not sent" (the backend treats empty multipart fields the same way). */
const text = (v: string | undefined): string | undefined => (v && v.trim() !== '' ? v.trim() : undefined)

/** Fields of POST quotations/:id/issue-policy (the file is appended by the API function). */
export function mapCreatePolicyFields(payload: CreatePolicyPayload): Record<string, string> {
  const out: Record<string, string> = { policyNumber: payload.policyNumber.trim() }
  for (const k of ['policyDate', 'periodStart', 'periodEnd'] as const) {
    const v = text(payload[k])
    if (v) out[k] = v
  }
  return out
}

/** PATCH policies/:id — an emptied date is sent as null (clears it); an untouched/absent field is omitted. */
export function mapUpdatePolicyPayload(payload: UpdatePolicyPayload): BackendUpdatePolicyPayload {
  const out: BackendUpdatePolicyPayload = {}
  if (payload.policyNumber !== undefined) out.policyNumber = payload.policyNumber.trim()
  for (const k of ['policyDate', 'periodStart', 'periodEnd'] as const) {
    if (payload[k] !== undefined) out[k] = text(payload[k]) ?? null
  }
  return out
}

/**
 * Whole participant set for PUT quotations/:id/placement. The array order becomes `orderNo` (1-based, backend default);
 * the leader is listed first, as the backend sorts it.
 */
export function mapReplacePlacementPayload(rows: PlacementParticipantInput[]): BackendReplacePlacementPayload {
  const ordered = [...rows].sort((a, b) => Number(b.role === 'leader') - Number(a.role === 'leader'))
  return {
    participants: ordered.map((r) => ({
      insuranceCompanyId: r.insuranceCompanyId,
      role:               r.role === 'leader' ? 'LEADER' : 'MEMBER',
      share:              r.sharePercentage,
    })),
  }
}

/** Filters → query. Only `POLICY_ISSUED` / `PLACEMENT_COMPLETED` exist on the backend; any other status is not sent. */
export function mapPolicyQueryParams(filters: PolicyFilters & { page?: number; pageSize?: number }): BackendPolicyQueryParams {
  const params: BackendPolicyQueryParams = {}
  if (filters.search) params.q = filters.search
  if (filters.status === 'POLICY_ISSUED' || filters.status === 'PLACEMENT_COMPLETED') params.status = filters.status
  if (filters.insuranceType) params.insuranceTypeId = filters.insuranceType
  if (filters.quotationId) params.quotationId = filters.quotationId
  if (filters.page) params.page = filters.page
  if (filters.pageSize) params.limit = filters.pageSize
  return params
}

/** `{items,total,page,limit}` → the PaginatedResponse the tables already use. */
export function mapPolicyListPagination(items: PolicyListItem[], data: Pick<BackendPolicyListData, 'total' | 'page' | 'limit'>) {
  return {
    success: true,
    data:    items,
    pagination: {
      page:       data.page,
      pageSize:   data.limit,
      total:      data.total,
      totalPages: Math.max(1, Math.ceil(data.total / data.limit)),
    },
  }
}
