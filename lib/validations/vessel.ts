// FILE: lib/validations/vessel.ts
// Vessel create/edit form validation + payload builders. Mirrors the audited backend contract
// (src/vessels/vessels.validation.ts): name required; builtYear integer 1800…current year+1;
// grossTonnage ≥ 0 stored as Decimal(15,2); vesselType / vesselClass free text.
import { z } from 'zod'
import type { CreateVesselPayload, UpdateVesselPayload, Vessel, VesselFormField, VesselFormValues } from '@/types/vessel'

export const VESSEL_FORM_FIELDS: readonly VesselFormField[] = ['name', 'vesselType', 'builtYear', 'grossTonnage', 'vesselClass']
export const VESSEL_MIN_BUILT_YEAR = 1800
/** Backend allows up to current year + 1. */
export const maxVesselBuiltYear = (now: Date = new Date()): number => now.getFullYear() + 1
/** Decimal(15,2) → at most 13 digits before the decimal point. */
export const VESSEL_GT_MAX_INTEGER_DIGITS = 13

export const emptyVesselFormValues = (): VesselFormValues => ({ name: '', vesselType: '', builtYear: '', grossTonnage: '', vesselClass: '' })

/** Registered vessel → form strings. Null / missing → '' . */
export function vesselToFormValues(v: Pick<Vessel, 'name' | 'vesselType' | 'builtYear' | 'grossTonnage' | 'vesselClass'>): VesselFormValues {
  return {
    name:         v.name ?? '',
    vesselType:   v.vesselType ?? '',
    builtYear:    v.builtYear === null ? '' : String(v.builtYear),
    grossTonnage: v.grossTonnage === null ? '' : String(v.grossTonnage),
    vesselClass:  v.vesselClass ?? '',
  }
}

export function validateBuiltYear(raw: string, now: Date = new Date()): string | null {
  const v = raw.trim()
  if (v === '') return null
  const max = maxVesselBuiltYear(now)
  if (!/^\d{4}$/.test(v) || Number(v) < VESSEL_MIN_BUILT_YEAR || Number(v) > max) return `Enter a 4-digit year between ${VESSEL_MIN_BUILT_YEAR} and ${max}.`
  return null
}

export function validateGrossTonnage(raw: string): string | null {
  const v = raw.trim()
  if (v === '') return null
  if (v.startsWith('-')) return 'GT/GRT cannot be negative.'
  if (!/^\d+(\.\d*)?$/.test(v)) return 'Enter a number, using a dot for decimals (e.g. 299.50).'
  const [int, dec = ''] = v.split('.')
  if (dec.length > 2) return 'GT/GRT allows at most 2 decimal places.'
  if (int.replace(/^0+(?=\d)/, '').length > VESSEL_GT_MAX_INTEGER_DIGITS) return `GT/GRT is too large (max ${VESSEL_GT_MAX_INTEGER_DIGITS} digits before the decimal point).`
  return null
}

const sameNumber = (a: string, b: string): boolean => a.trim() === b.trim() || (a.trim() !== '' && b.trim() !== '' && Number(a) === Number(b))

/**
 * Form schema. In EDIT mode pass the initial values: an optional field the user did not change is not
 * re-validated, so legacy imported values (e.g. an out-of-range year) never block saving something else.
 */
export function createVesselFormSchema(initial?: VesselFormValues, now: Date = new Date()) {
  const unchanged = (field: 'builtYear' | 'grossTonnage', value: string) => !!initial && sameNumber(initial[field], value)
  return z.object({
    name:         z.string().trim().min(1, 'Vessel name is required.'),
    vesselType:   z.string(),
    builtYear:    z.string(),
    grossTonnage: z.string(),
    vesselClass:  z.string(),
  }).superRefine((v, ctx) => {
    const year = unchanged('builtYear', v.builtYear) ? null : validateBuiltYear(v.builtYear, now)
    if (year) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['builtYear'], message: year })
    const gt = unchanged('grossTonnage', v.grossTonnage) ? null : validateGrossTonnage(v.grossTonnage)
    if (gt) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['grossTonnage'], message: gt })
  })
}

const text = (s: string): string => s.trim()

/** Create: name + only the populated optional fields (never null / ""). */
export function toCreatePayload(values: VesselFormValues): CreateVesselPayload {
  const p: CreateVesselPayload = { name: text(values.name) }
  if (text(values.vesselType)) p.vesselType = text(values.vesselType)
  if (text(values.builtYear)) p.builtYear = Number(text(values.builtYear))
  if (text(values.grossTonnage)) p.grossTonnage = Number(text(values.grossTonnage))
  if (text(values.vesselClass)) p.vesselClass = text(values.vesselClass)
  return p
}

/** Update: ONLY changed fields; an intentionally cleared optional field → null (never ""). `{}` = no change. */
export function toUpdatePayload(initial: VesselFormValues, values: VesselFormValues): UpdateVesselPayload {
  const p: UpdateVesselPayload = {}
  if (text(values.name) !== text(initial.name)) p.name = text(values.name)
  if (text(values.vesselType) !== text(initial.vesselType)) p.vesselType = text(values.vesselType) || null
  if (text(values.vesselClass) !== text(initial.vesselClass)) p.vesselClass = text(values.vesselClass) || null
  if (!sameNumber(values.builtYear, initial.builtYear)) p.builtYear = text(values.builtYear) ? Number(text(values.builtYear)) : null
  if (!sameNumber(values.grossTonnage, initial.grossTonnage)) p.grossTonnage = text(values.grossTonnage) ? Number(text(values.grossTonnage)) : null
  return p
}

export const hasVesselChanges = (initial: VesselFormValues, values: VesselFormValues): boolean =>
  Object.keys(toUpdatePayload(initial, values)).length > 0
