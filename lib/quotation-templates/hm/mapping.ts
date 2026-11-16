// FILE: lib/quotation-templates/hm/mapping.ts
// The ONE place where H&M form state ⇄ backend contract is translated (pure, unit-tested).
// Verified against ppmi-workflow-backend-2: createQuotationSchema / updateQuotationSchema (quotations.validation.ts),
// hmFieldsSchema (hm.validation.ts), schema.prisma (Quotation, HmQuotation, HmQuotationInstallment, QuotationObject).
//
//   Base Quotation  : quotationDate, recipient(To), attentionTo(Attn), insured, address, sumInsured+Currency, periodText,
//                     rate (fraction, Decimal(15,4)), brokerage (fraction), deductibleText, confirmedAcceptedBy
//   HmQuotation     : vesselType, tradingWarranty, premiumPaymentEnabled, brokerageEnabled, installments[],
//                     adjusterIds[], surveyorIds[]
//   QuotationObject : the vessel block (objectType 'VESSEL', free-form JSON) — the backend has no vessel columns on HM
//   Fixed paper wording (Type Insurance, Interest, The Insured suffix …) is NOT stored: it is template wording.
// Numbers are sent as JSON numbers (the backend's zod type), never strings. The backend cannot clear a number/date once
// set, so such edits are reported to the user instead of being silently ignored.

import { amountToText, fractionToPercentText, parseAmount, parsePercentToFraction } from '../cargo/decimal'
import type { HmClientContext } from './context'
import { installmentsFromBackend, parseInstallments, sameInstallments } from './installments'
import { HM_FIRM_CLAUSES } from './clauses'
import { readAdditionalClauses, readMainClause, readWarranties, type TermLike, type WarrantyLike } from './plan'
import type { HmFormData, HmVesselForm } from './types'
import type { HmInstallmentInput, HmQuotationDetail, HmQuotationFieldsInput } from '@/types/hm'
import type { CreateQuotationPayload, Quotation, QuotationObject, UpdateQuotationPayload } from '@/types/quotation'

export const HM_VESSEL_OBJECT_TYPE = 'VESSEL'

export class HmMappingError extends Error {
  constructor(public readonly messages: string[]) { super(messages.join('\n')); this.name = 'HmMappingError' }
}

const day = (iso: string | null | undefined) => (iso ? iso.slice(0, 10) : '')
const orEmpty = (s: string | null | undefined) => s ?? ''
const str = (v: unknown) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '')

// ─── vessel block ⇄ QuotationObject.data ───
export const isVesselEmpty = (v: HmVesselForm) => Object.values(v).every((x) => x.trim() === '')
export function vesselToObjectData(v: HmVesselForm): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, val] of Object.entries(v)) if (val.trim() !== '') out[k] = val.trim()
  return out
}
export function vesselFromObject(obj: Pick<QuotationObject, 'data'> | undefined, fallbackType: string | null | undefined): HmVesselForm {
  const d = (obj?.data && typeof obj.data === 'object' ? obj.data : {}) as Record<string, unknown>
  return { vesselId: str(d.vesselId), name: str(d.name), type: str(d.type) || orEmpty(fallbackType), vesselClass: str(d.vesselClass), grossTonnage: str(d.grossTonnage), flag: str(d.flag), yearOfBuild: str(d.yearOfBuild), construction: str(d.construction) }
}

export interface HmStored {
  quotation: Quotation
  hm: Pick<HmQuotationDetail, 'vesselType' | 'tradingWarranty' | 'premiumPaymentEnabled' | 'brokerageEnabled' | 'installments'> & { quotation?: Partial<Pick<HmQuotationDetail['quotation'], 'adjusters' | 'surveyors'>> }
  terms: readonly TermLike[]
  warranties: readonly WarrantyLike[]
  objects: readonly QuotationObject[]
}

/** Stored quotation + H&M detail + rows → form state (the editor's reopen mapping AND the detail page's paper). */
export function buildFormData(s: HmStored): HmFormData {
  const q = s.quotation; const hm = s.hm
  const adjusters = [...(hm.quotation?.adjusters ?? [])].sort((a, b) => a.sortOrder - b.sortOrder).map((e) => ({ id: e.adjusterId, name: e.adjuster?.name ?? '' }))
  const surveyors = [...(hm.quotation?.surveyors ?? [])].sort((a, b) => a.sortOrder - b.sortOrder).map((e) => ({ id: e.surveyorId, name: e.surveyor?.name ?? '' }))
  // A quotation can carry adjusters / surveyors without a stored firm-clause row (e.g. saved by the older generic form).
  // The paper must then still print those firms — and saving must never silently clear them — so the clause is shown.
  const warranties = readWarranties(s.warranties, s.terms)
  for (const f of HM_FIRM_CLAUSES) {
    const firms = f.kind === 'ADJUSTER' ? adjusters : surveyors
    if (firms.length && !warranties.some((w) => w.kind === f.kind)) warranties.push({ key: f.id, catalogId: f.id, kind: f.kind, text: '', intro: f.intro, closing: f.closing })
  }
  const vesselObj = s.objects.find((o) => o.objectType === HM_VESSEL_OBJECT_TYPE && !o.deletedAt)
  return {
    quotationNumber: q.quotationNumber, quotationDate: day(q.quotationDate), recipient: orEmpty(q.recipient), attentionTo: orEmpty(q.attentionTo),
    insured: orEmpty(q.insured), insuredAddress: orEmpty(q.address), vessel: vesselFromObject(vesselObj, hm.vesselType),
    sumInsuredCurrency: q.sumInsuredCurrency ?? 'IDR', sumInsured: amountToText(q.sumInsured), periodText: orEmpty(q.periodText), tradingWarranty: orEmpty(hm.tradingWarranty),
    mainClause: readMainClause(s.terms), clauses: readAdditionalClauses(s.terms), warranties, adjusters, surveyors,
    deductibleText: orEmpty(q.deductibleText), premiumPaymentEnabled: hm.premiumPaymentEnabled, installments: installmentsFromBackend(hm.installments),
    rate: fractionToPercentText(q.rate), brokerageEnabled: hm.brokerageEnabled, brokerage: hm.brokerageEnabled ? fractionToPercentText(q.brokerage) : '',
    confirmedAcceptedBy: orEmpty(q.confirmedAcceptedBy),
  }
}

// ─── base quotation ───
/** POST /quotations body. Empty text fields are omitted (stored NULL). */
export function buildBaseCreatePayload(data: HmFormData, ctx: HmClientContext, insuranceTypeId: string, templateVersion: string): CreateQuotationPayload {
  const errors: string[] = []
  const rate = parsePercentToFraction(data.rate, 'Rate')
  const sum = parseAmount(data.sumInsured, 'Sum insured')
  const brokerage = data.brokerageEnabled ? parsePercentToFraction(data.brokerage, 'Brokerage') : undefined
  for (const p of [rate, sum, brokerage]) if (p && !p.ok) errors.push(p.error)
  let client: { clientId: string } | { client: { name: string; address?: string; phone?: string; email?: string; contactPerson?: string } } | null = null
  if (ctx.clientMode === 'existing') {
    if (!ctx.clientId) errors.push('Select the client this quotation is for.'); else client = { clientId: ctx.clientId }
  } else {
    const n = ctx.newClient
    if (!n.name.trim()) errors.push('Enter the new client’s name.')
    else client = { client: { name: n.name.trim(), ...(n.address.trim() && { address: n.address.trim() }), ...(n.phone.trim() && { phone: n.phone.trim() }), ...(n.email.trim() && { email: n.email.trim() }), ...(n.contactPerson.trim() && { contactPerson: n.contactPerson.trim() }) } }
  }
  if (errors.length || !client) throw new HmMappingError(errors)
  const text = (v: string) => (v.trim() === '' ? undefined : v)
  return {
    ...client, insuranceTypeId, templateVersion, quotationDate: data.quotationDate || undefined,
    recipient: text(data.recipient), attentionTo: text(data.attentionTo), insured: text(data.insured), address: text(data.insuredAddress),
    sumInsured: sum.ok ? sum.value : undefined, sumInsuredCurrency: /^[A-Za-z]{3}$/.test(data.sumInsuredCurrency) ? data.sumInsuredCurrency.toUpperCase() : undefined,
    periodText: text(data.periodText), rate: rate.ok ? rate.value : undefined, deductibleText: text(data.deductibleText),
    brokerage: brokerage?.ok ? brokerage.value : undefined, confirmedAcceptedBy: text(data.confirmedAcceptedBy),
  } as CreateQuotationPayload
}

/** PATCH /quotations/:id body — only what changed. */
export function buildBaseUpdatePayload(data: HmFormData, ctx: HmClientContext, templateVersion: string, original: Quotation): UpdateQuotationPayload {
  const errors: string[] = []
  const p: UpdateQuotationPayload = {}
  const strings: Array<[keyof UpdateQuotationPayload, string, string | null]> = [
    ['recipient', data.recipient, original.recipient], ['attentionTo', data.attentionTo, original.attentionTo], ['insured', data.insured, original.insured],
    ['address', data.insuredAddress, original.address], ['periodText', data.periodText, original.periodText], ['deductibleText', data.deductibleText, original.deductibleText],
    ['confirmedAcceptedBy', data.confirmedAcceptedBy, original.confirmedAcceptedBy],
  ]
  for (const [key, next, prev] of strings) if (next !== orEmpty(prev)) (p as Record<string, unknown>)[key] = next
  const prevDate = day(original.quotationDate)
  if (data.quotationDate === '' && prevDate !== '') errors.push('The quotation date was saved earlier and cannot be cleared — pick a date.')
  else if (data.quotationDate !== '' && data.quotationDate !== prevDate) p.quotationDate = data.quotationDate
  const num = (label: string, parsed: ReturnType<typeof parseAmount>, prev: string | null, key: 'sumInsured' | 'rate' | 'brokerage') => {
    if (!parsed.ok) { errors.push(parsed.error); return }
    if (parsed.value === undefined) { if (prev !== null && prev !== undefined) errors.push(`${label} was saved earlier and cannot be cleared — enter a value.`); return }
    if (prev === null || prev === undefined || Number(prev) !== parsed.value) p[key] = parsed.value
  }
  num('Sum insured', parseAmount(data.sumInsured, 'Sum insured'), original.sumInsured, 'sumInsured')
  num('Rate', parsePercentToFraction(data.rate, 'Rate'), original.rate, 'rate')
  if (data.brokerageEnabled) {
    const b = parsePercentToFraction(data.brokerage, 'Brokerage')
    if (b.ok && b.value === undefined) errors.push('Enter the brokerage percentage, or switch the brokerage line off.'); else num('Brokerage', b, original.brokerage, 'brokerage')
  }
  const cur = data.sumInsuredCurrency.trim().toUpperCase()
  if (/^[A-Za-z]{3}$/.test(cur) && cur !== (original.sumInsuredCurrency ?? '')) p.sumInsuredCurrency = cur
  if (ctx.clientMode === 'existing' && ctx.clientId && ctx.clientId !== original.clientId) p.clientId = ctx.clientId
  if (original.templateVersion === null || original.templateVersion === undefined) p.templateVersion = templateVersion
  if (errors.length) throw new HmMappingError(errors)
  return p
}

// ─── H&M detail ───
const ids = (xs: readonly { id: string }[]) => xs.map((x) => x.id)
const sameIds = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((v, i) => v === b[i])

/** POST (original = null) / PATCH /hm/quotations/:id body — only what changed. */
export function buildHmPayload(data: HmFormData, original: Pick<HmQuotationDetail, 'vesselType' | 'tradingWarranty' | 'premiumPaymentEnabled' | 'brokerageEnabled' | 'installments'> & { quotation?: Partial<Pick<HmQuotationDetail['quotation'], 'adjusters' | 'surveyors'>> } | null): HmQuotationFieldsInput {
  const errors: string[] = []
  const p: HmQuotationFieldsInput = {}
  const type = data.vessel.type.trim()
  if (original === null) { if (type) p.vesselType = type } else if (type !== orEmpty(original.vesselType)) p.vesselType = type
  if (original === null) { if (data.tradingWarranty.trim()) p.tradingWarranty = data.tradingWarranty } else if (data.tradingWarranty !== orEmpty(original.tradingWarranty)) p.tradingWarranty = data.tradingWarranty
  if (original === null || data.premiumPaymentEnabled !== original.premiumPaymentEnabled) p.premiumPaymentEnabled = data.premiumPaymentEnabled
  if (original === null || data.brokerageEnabled !== original.brokerageEnabled) p.brokerageEnabled = data.brokerageEnabled
  if (data.premiumPaymentEnabled) {
    const parsed = parseInstallments(data.installments)
    if (!parsed.ok) errors.push(...parsed.errors)
    else if (original === null || !sameInstallments(data.installments, installmentsFromBackend(original.installments))) p.installments = parsed.payload as HmInstallmentInput[]
  }
  // firm lists: sent only when the matching warranty clause is on the paper (removing the clause clears its firms)
  const adjIds = data.warranties.some((w) => w.kind === 'ADJUSTER') ? ids(data.adjusters) : []
  const surIds = data.warranties.some((w) => w.kind === 'SURVEYOR') ? ids(data.surveyors) : []
  const origAdj = (original?.quotation?.adjusters ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder).map((e) => e.adjusterId)
  const origSur = (original?.quotation?.surveyors ?? []).slice().sort((a, b) => a.sortOrder - b.sortOrder).map((e) => e.surveyorId)
  if (original === null ? adjIds.length > 0 : !sameIds(adjIds, origAdj)) p.adjusterIds = adjIds
  if (original === null ? surIds.length > 0 : !sameIds(surIds, origSur)) p.surveyorIds = surIds
  if (errors.length) throw new HmMappingError(errors)
  return p
}
