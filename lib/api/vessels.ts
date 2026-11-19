// FILE: lib/api/vessels.ts
// Vessel Master API — thin wrapper over the shared axios client (lib/api/client.ts).
//   GET /vessels   (vessel:read)   query: q (name search), page, limit (1–200, default 50)
//   → { success, data: { items, total, page, limit } }
// Read, create and update. No delete (separate increment).
import { get, patch, post } from './client'
import { fromWire } from './wireMapper'
import type { VesselPolicyStatus } from '@/lib/clientDirectory/statuses'
import type {
  CreateVesselPayload, UpdateVesselPayload, Vessel, VesselDetail, VesselFormField, VesselListPage, VesselListQuery, VesselPolicySummary,
} from '@/types/vessel'

interface Envelope<T> { success: boolean; data: T }

export const VESSEL_MAX_LIMIT = 200

const str = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)
// Prisma Decimal serializes as a string; keep null as null, never default to 0.
const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '') return null
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/** Wire vessel → domain vessel (exported for tests). */
export function normalizeVessel(w: Record<string, unknown>): Vessel {
  return {
    id:           String(w.id),
    name:         String(w.name ?? ''),
    vesselType:   str(w.vesselType),
    builtYear:    num(w.builtYear),
    grossTonnage: num(w.grossTonnage),
    vesselClass:  str(w.vesselClass),
  }
}

/** Query params actually sent: trimmed `q` only when non-empty, page ≥ 1, limit clamped to 1–200. */
export function buildVesselListParams(q: VesselListQuery): Record<string, string | number> {
  const search = q.q?.trim()
  return {
    ...(search ? { q: search } : {}),
    page:  Math.max(1, Math.floor(q.page) || 1),
    limit: Math.min(VESSEL_MAX_LIMIT, Math.max(1, Math.floor(q.limit) || 50)),
  }
}

export async function fetchVessels(q: VesselListQuery): Promise<VesselListPage> {
  const res = await get<Envelope<unknown>>('/vessels', { params: buildVesselListParams(q) })
  const d = fromWire<{ items?: Record<string, unknown>[]; total?: number; page?: number; limit?: number }>(res.data)
  const items = (d.items ?? []).map(normalizeVessel)
  return { items, total: d.total ?? items.length, page: d.page ?? q.page, limit: d.limit ?? q.limit }
}

/** Wire policy (inside GET /vessels/:id) → domain policy (exported for tests). */
export function normalizeVesselPolicy(w: Record<string, unknown>): VesselPolicySummary {
  return {
    id:           String(w.id),
    clientId:     String(w.clientId ?? ''),
    policyNumber: str(w.policyNumber),
    periodStart:  str(w.periodStart),
    periodEnd:    str(w.periodEnd),
    clubCode:     str(w.clubCode),
    status:       str(w.status) as VesselPolicyStatus | null,
  }
}

/**
 * GET /vessels/:id → vessel + its policies. (`fetchVessel` in clientDirectory.ts drops the policies
 * and is used by the Client pages, so it is left untouched; the vessel fields share `normalizeVessel`.)
 */
export async function fetchVesselDetail(id: string): Promise<VesselDetail> {
  const res = await get<Envelope<unknown>>(`/vessels/${encodeURIComponent(id)}`)
  const w = fromWire<Record<string, unknown> & { policies?: Record<string, unknown>[] }>(res.data)
  return { ...normalizeVessel(w), policies: (w.policies ?? []).map(normalizeVesselPolicy) }
}

// ─── Create / update (vessel:create / vessel:update) ───────────────

/** POST /vessels → 201 { success, data: vessel }. Send only name + populated optional fields. */
export async function createVessel(payload: CreateVesselPayload): Promise<Vessel> {
  const res = await post<Envelope<unknown>>('/vessels', payload)
  return normalizeVessel(fromWire<Record<string, unknown>>(res.data))
}

/** PATCH /vessels/:id → 200 { success, data: vessel }. Send only changed fields; null clears an optional field. */
export async function updateVessel(id: string, payload: UpdateVesselPayload): Promise<Vessel> {
  const res = await patch<Envelope<unknown>>(`/vessels/${encodeURIComponent(id)}`, payload)
  return normalizeVessel(fromWire<Record<string, unknown>>(res.data))
}

// ─── Error helpers ─────────────────────────────────────────────────

interface ApiErrorLike { status?: number; message?: string; details?: unknown }

/**
 * The backend reports a duplicate as HTTP 400 `BadRequestException` with the message
 * "A vessel with the same name, build year, and GRT already exists" — no 409 and no error code,
 * so this text match is the only signal. Keep it centralized here.
 */
export function isDuplicateVesselError(err: unknown): boolean {
  const e = err as ApiErrorLike | null
  return !!e && e.status === 400 && /already exists/i.test(e.message ?? '')
}

export const DUPLICATE_VESSEL_MESSAGE =
  'A vessel with the same name, built year and GT/GRT already exists. Change one of these values. ' +
  'It may not be visible in the list if that vessel was deleted earlier.'

const FORM_FIELDS = new Set<string>(['name', 'vesselType', 'builtYear', 'grossTonnage', 'vesselClass'])

/**
 * Backend validation failure (400, message "Validation failed", details: [{ field: ['builtYear'], message }])
 * → form-field messages. Entries for unknown fields are ignored (the caller shows the general message).
 */
export function mapVesselFieldErrors(err: unknown): Partial<Record<VesselFormField, string>> {
  const details = (err as ApiErrorLike | null)?.details
  const out: Partial<Record<VesselFormField, string>> = {}
  if (!Array.isArray(details)) return out
  for (const d of details as { field?: unknown; message?: unknown }[]) {
    const first = Array.isArray(d.field) ? d.field[0] : typeof d.field === 'string' ? d.field.split('.')[0] : undefined
    if (typeof first === 'string' && FORM_FIELDS.has(first) && typeof d.message === 'string' && !out[first as VesselFormField]) out[first as VesselFormField] = d.message
  }
  return out
}
