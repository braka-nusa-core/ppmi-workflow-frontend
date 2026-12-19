// FILE: lib/quotation-templates/shared/pniSettings.ts
// ═══════════════════════════════════════════════════════════════
// P&I QUOTATION SETTINGS — the backend fields no insurer paper prints
//
//   Our Reference Date   → pni.referenceDate          (the NUMBER stays on the paper: pni.referenceNumber)
//   Premium Type         → pni.premiumType            MUTUAL | FIX   (NOT premiumBasis — that is per insurance block)
//   Cover Type           → pni.coverType              FULL | LIMITED
//   Vessel Scope         → pni.vesselScope            SINGLE | FLEET
//   Declared Vessel Count→ pni.declaredVesselCount    FLEET only, whole number ≥ 1
//   Voyage Type          → quotation.voyageType       UNDER_VOYAGE | SINGLE_VOYAGE
//
// Contract: pni.validation.ts (pniFieldsSchema, quotationFieldsSchema), docs/module-pni.md.
// On PATCH every one of them may be null (= clear). declaredVesselCount with a non-FLEET scope is a 400, and
// switching the scope away from FLEET clears the count on the server — so the count is simply never sent then.
// Nothing here prints on a paper, changes a template, or decides a business rule.
// ═══════════════════════════════════════════════════════════════

import type { PniCoverType, PniPremiumType, PniQuotationDetail, PniVesselScope, PniVoyageType } from '@/types/pni'
import { clean, isBlank, isoDay, type NotPrintedSection } from './fromPni'

export interface PniQuotationSettings {
  /** yyyy-mm-dd, or '' */
  referenceDate: string
  premiumType: PniPremiumType | ''
  coverType: PniCoverType | ''
  vesselScope: PniVesselScope | ''
  /** Text of the input; '' when empty. */
  declaredVesselCount: string
  voyageType: PniVoyageType | ''
}

export const PREMIUM_TYPE_LABELS: Record<PniPremiumType, string> = { MUTUAL: 'Mutual Premium', FIX: 'Fix Premium' }
export const COVER_TYPE_LABELS: Record<PniCoverType, string> = { FULL: 'Full Cover', LIMITED: 'Limited Cover' }
export const VESSEL_SCOPE_LABELS: Record<PniVesselScope, string> = { SINGLE: 'Single', FLEET: 'Fleet' }
export const VOYAGE_TYPE_LABELS: Record<PniVoyageType, string> = { UNDER_VOYAGE: 'Under Voyage', SINGLE_VOYAGE: 'Single Voyage' }

export const emptySettings = (): PniQuotationSettings => ({
  referenceDate: '', premiumType: '', coverType: '', vesselScope: '', declaredVesselCount: '', voyageType: '',
})

const pick = <T extends string>(v: unknown, allowed: readonly T[]): T | '' => (allowed as readonly unknown[]).includes(v) ? (v as T) : ''

/** A saved quotation → the editor values. Quotations saved before these fields existed simply come back empty. */
export function settingsFromDetail(d: PniQuotationDetail): PniQuotationSettings {
  const count = d.declaredVesselCount
  return {
    referenceDate: isoDay(d.referenceDate),
    premiumType: pick(d.premiumType, ['MUTUAL', 'FIX'] as const),
    coverType: pick(d.coverType, ['FULL', 'LIMITED'] as const),
    vesselScope: pick(d.vesselScope, ['SINGLE', 'FLEET'] as const),
    declaredVesselCount: typeof count === 'number' ? String(count) : '',
    voyageType: pick((d.quotation as Record<string, unknown>).voyageType, ['UNDER_VOYAGE', 'SINGLE_VOYAGE'] as const),
  }
}

const isRealDate = (s: string): boolean => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s)
  if (!m) return false
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]))
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3]
}

/** Parsed count: undefined when blank, NaN when not a whole number ≥ 1. */
const parseCount = (s: string): number | undefined => {
  const t = clean(s)
  if (t === '') return undefined
  const n = Number(t)
  return Number.isInteger(n) && n >= 1 ? n : Number.NaN
}

/** Frontend-side mirror of the server rules, reported together instead of as a bare 400. */
export function settingsIssues(s: PniQuotationSettings | undefined): string[] {
  if (!s) return []
  const issues: string[] = []
  if (clean(s.referenceDate) && !isRealDate(clean(s.referenceDate))) issues.push('Our Reference date is not a valid date.')
  const count = parseCount(s.declaredVesselCount)
  if (s.vesselScope === 'FLEET') {
    if (count === undefined) issues.push('Declared vessel count is required when the vessel scope is Fleet.')
    else if (Number.isNaN(count)) issues.push('Declared vessel count must be a whole number of at least 1.')
  } else if (count !== undefined) {
    issues.push('Declared vessel count is only for a Fleet — clear it or choose Fleet.')
  }
  return issues
}

export interface SettingsWrite {
  /** Merged into the payload's `pni` object. */
  pni: Record<string, unknown>
  /** Merged into the payload's `quotation` object. */
  quotation: Record<string, unknown>
}

/**
 * Payload parts for the settings.
 *  • no `settings` at all (old callers) → nothing is added, payloads stay byte-for-byte what they were;
 *  • create → only values that were chosen;
 *  • edit   → chosen values, and `null` only to clear a value that was saved. An untouched empty field is omitted.
 */
export function settingsWrite(s: PniQuotationSettings | undefined, original?: PniQuotationDetail): SettingsWrite {
  const out: SettingsWrite = { pni: {}, quotation: {} }
  if (!s) return out
  const edit = Boolean(original)
  const q = (original?.quotation ?? {}) as Record<string, unknown>

  const put = (target: Record<string, unknown>, key: string, next: string | number | '', persisted: unknown) => {
    if (next !== '') target[key] = next
    else if (edit && !isBlank(persisted)) target[key] = null
  }

  put(out.pni, 'referenceDate', clean(s.referenceDate), original?.referenceDate)
  put(out.pni, 'premiumType', s.premiumType, original?.premiumType)
  put(out.pni, 'coverType', s.coverType, original?.coverType)
  put(out.pni, 'vesselScope', s.vesselScope, original?.vesselScope)
  put(out.quotation, 'voyageType', s.voyageType, q.voyageType)
  const count = parseCount(s.declaredVesselCount)
  if (s.vesselScope === 'FLEET' && typeof count === 'number' && !Number.isNaN(count)) out.pni.declaredVesselCount = count
  return out
}

/** `buildNotPrinted()` output plus the saved settings (beside the paper, never printed), so nothing the quotation holds is hidden. */
export function withSettingsSection(sections: NotPrintedSection[], d: PniQuotationDetail): NotPrintedSection[] {
  const s = settingsNotPrinted(d)
  return s ? [...sections, s] : sections
}

function settingsNotPrinted(d: PniQuotationDetail): NotPrintedSection | null {
  const s = settingsFromDetail(d)
  const items: string[] = []
  if (s.referenceDate) items.push(`Our Reference date: ${s.referenceDate}`)
  if (s.premiumType) items.push(`Premium type: ${PREMIUM_TYPE_LABELS[s.premiumType]}`)
  if (s.coverType) items.push(`Cover type: ${COVER_TYPE_LABELS[s.coverType]}`)
  if (s.vesselScope) items.push(`Vessel scope: ${VESSEL_SCOPE_LABELS[s.vesselScope]}${s.declaredVesselCount ? ` (declared vessels: ${s.declaredVesselCount})` : ''}`)
  if (s.voyageType) items.push(`Voyage type: ${VOYAGE_TYPE_LABELS[s.voyageType]}`)
  return items.length ? { title: 'Quotation settings', items } : null
}
