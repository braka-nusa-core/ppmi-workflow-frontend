// FILE: lib/quotation-templates/shared/vesselPrefill.ts
// ═══════════════════════════════════════════════════════════════
// VESSEL AUTO-FILL FROM EXISTING CLIENT
//
// When an existing client is selected, fetch their vessel policies,
// resolve vessel master data, and present candidates for the user
// to select into the quotation editor.
//
// Rules:
//  • Vessel status determines eligibility hints (no silent filtering)
//  • User explicitly selects which vessels to include
//  • Selected vessels append to the form (never replace user entries)
//  • Mapping is template-specific (MSIG vs Eagle field shapes)
// ═══════════════════════════════════════════════════════════════

import type { DirectoryVessel, DirectoryPolicy, VesselPolicyStatus } from '@/types/clientDirectory'

/** Status meanings confirmed from backend enum values. */
export const STATUS_LABELS: Record<VesselPolicyStatus, string> = {
  ON: 'Active',
  NEW_VESSEL: 'New',
  OFF: 'Off risk',
  CANCEL: 'Cancelled',
  SELL: 'Sold',
}

/** Statuses that typically indicate current/active insurance (business rule: prefer these). */
export const ACTIVE_STATUSES: VesselPolicyStatus[] = ['ON', 'NEW_VESSEL']

/** Candidate vessel with policy context for selection UI. */
export interface VesselCandidate {
  vessel: DirectoryVessel
  policy: DirectoryPolicy
  /** Derived from policy.status — UI hint, not a hard filter. */
  statusLabel: string
  /** True if status is ON or NEW_VESSEL. */
  isLikelyActive: boolean
}

/** Map DirectoryVessel → MSIG editor vessel fields. */
export function mapToMsigVessel(v: DirectoryVessel, policy: DirectoryPolicy): Record<string, string | boolean> {
  return {
    id: v.id,
    name: v.name ?? policy.vesselName ?? '',
    type: v.vesselType ?? '',
    imoNumber: '', // DirectoryVessel has no IMO; user types if known
    vesselClass: v.vesselClass ?? '',
    classNotApplicable: false, // boolean: the string 'false' is truthy and would disable the Class input
    grossTonnage: v.grossTonnage?.toString() ?? '',
    builtYear: v.builtYear?.toString() ?? '',
    flag: '', // DirectoryVessel has no flag; user types if known
    portOfRegistry: '', // DirectoryVessel has no port; user types if known
  }
}

/** Map DirectoryVessel → Eagle editor vessel fields. */
export function mapToEagleVessel(v: DirectoryVessel, policy: DirectoryPolicy): Record<string, string> {
  return {
    id: v.id,
    vesselId: v.id,
    name: v.name ?? policy.vesselName ?? '',
    imoNumber: '', // DirectoryVessel has no IMO
    grossTonnage: v.grossTonnage?.toString() ?? '',
    builtYear: v.builtYear?.toString() ?? '',
    vesselType: v.vesselType ?? '',
    flag: '', // DirectoryVessel has no flag
    vesselClass: v.vesselClass ?? '',
    annualPremium: '',
    limit: '',
  }
}

/** Build candidates from policy list + vessel details. */
export function buildVesselCandidates(
  policies: DirectoryPolicy[],
  vesselDetails: Map<string, DirectoryVessel>,
): VesselCandidate[] {
  return policies
    .filter((p) => p.vesselId) // only policies with vessel linkage
    .map((p) => {
      const vessel = vesselDetails.get(p.vesselId)
      if (!vessel) return null
      const status = p.status
      return {
        vessel,
        policy: p,
        statusLabel: status ? STATUS_LABELS[status] : 'Unknown',
        isLikelyActive: status ? ACTIVE_STATUSES.includes(status) : false,
      }
    })
    .filter((c): c is VesselCandidate => c !== null)
}

/** Dedupe by vessel ID (same vessel may have multiple policies). */
export function dedupeCandidates(candidates: VesselCandidate[]): VesselCandidate[] {
  const seen = new Set<string>()
  const out: VesselCandidate[] = []
  for (const c of candidates) {
    if (!seen.has(c.vessel.id)) {
      seen.add(c.vessel.id)
      out.push(c)
    }
  }
  return out
}

// ═══════════════════════════════════════════════════════════════
// EDITABLE VESSEL DRAFTS (review before adding)
//
// Only fields that exist on the P&I quotation vessel (backend PniVessel:
// name, vesselType, builtYear, grossTonnage, vesselClass, imoNumber, flag,
// portOfRegistry) are offered. A draft is a SNAPSHOT: adding it copies the
// values into the quotation form; the client's registered Vessel record is
// never modified, and the quotation keeps no reference to it.
// ═══════════════════════════════════════════════════════════════

/** Editable vessel fields shared by the MSIG and Eagle papers (all strings, as in the editors). */
export interface VesselDraft {
  name: string
  vesselType: string
  vesselClass: string
  grossTonnage: string
  builtYear: string
  imoNumber: string
  flag: string
  portOfRegistry: string
}

export type VesselDraftErrors = Partial<Record<keyof VesselDraft, string>>

/** Id prefix of vessels typed in manually (not registered under the client). */
export const MANUAL_VESSEL_PREFIX = 'manual-'
export const isManualVesselId = (id: string): boolean => id.startsWith(MANUAL_VESSEL_PREFIX)

export function emptyVesselDraft(): VesselDraft {
  return { name: '', vesselType: '', vesselClass: '', grossTonnage: '', builtYear: '', imoNumber: '', flag: '', portOfRegistry: '' }
}

/** Pre-fills a draft from the registered vessel. IMO / flag / port are not in the vessel register → left for the user. */
export function draftFromCandidate(c: VesselCandidate): VesselDraft {
  return {
    ...emptyVesselDraft(),
    name: c.vessel.name ?? c.policy.vesselName ?? '',
    vesselType: c.vessel.vesselType ?? '',
    vesselClass: c.vessel.vesselClass ?? '',
    grossTonnage: c.vessel.grossTonnage?.toString() ?? '',
    builtYear: c.vessel.builtYear?.toString() ?? '',
  }
}

/** Same limits the editors / backend enforce (name required, year 1800–3000, GT ≥ 0). */
export function validateVesselDraft(d: VesselDraft): VesselDraftErrors {
  const errors: VesselDraftErrors = {}
  if (!d.name.trim()) errors.name = 'Vessel name is required.'
  const year = d.builtYear.trim()
  if (year && (!/^\d{4}$/.test(year) || Number(year) < 1800 || Number(year) > 3000)) errors.builtYear = 'Enter a 4-digit year (1800–3000).'
  const gt = d.grossTonnage.trim()
  if (gt && (!/^\d+(\.\d+)?$/.test(gt.replace(/,/g, '')))) errors.grossTonnage = 'Enter a number.'
  return errors
}

const t = (s: string): string => s.trim()

/** Draft → MSIG editor vessel row. `id` is the registered vessel id, or a manual-… id for typed vessels. */
export function draftToMsigVessel(id: string, d: VesselDraft): Record<string, string | boolean> {
  return {
    id, name: t(d.name), type: t(d.vesselType), imoNumber: t(d.imoNumber), vesselClass: t(d.vesselClass), classNotApplicable: false,
    grossTonnage: t(d.grossTonnage), builtYear: t(d.builtYear), flag: t(d.flag), portOfRegistry: t(d.portOfRegistry),
  }
}

/** Draft → Eagle editor vessel row (Eagle has no port-of-registry column). The “Id” column only carries registered ids. */
export function draftToEagleVessel(id: string, d: VesselDraft): Record<string, string> {
  return {
    id, vesselId: isManualVesselId(id) ? '' : id, name: t(d.name), imoNumber: t(d.imoNumber), grossTonnage: t(d.grossTonnage),
    builtYear: t(d.builtYear), vesselType: t(d.vesselType), flag: t(d.flag), vesselClass: t(d.vesselClass), annualPremium: '', limit: '',
  }
}
