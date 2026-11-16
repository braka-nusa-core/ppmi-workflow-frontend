// FILE: lib/quotation-templates/cargo/mapping.ts
// The ONE place where form state ⇄ backend contract is translated (pure, unit-tested).
// Verified against ppmi-workflow-backend-2: createQuotationSchema / updateQuotationSchema (quotations.validation.ts),
// cargoFieldsSchema (cargo.validation.ts) and the Prisma models.
//
// Backend facts this file relies on (each verified in source):
//   • rate / brokerage / sumInsured are Decimal columns whose request type is z.number() — numbers are sent, never strings.
//   • The backend can NOT clear a number or a date once set (z.number().optional(); toDate('') is ignored), so an
//     attempt to empty such a field on an existing quotation is reported to the user instead of silently ignored.
//   • Brokerage visibility has no backend field. "Hidden" is stored as brokerage 0 and read back as hidden.
//   • Dates are sent as YYYY-MM-DD strings (new Date('YYYY-MM-DD') = UTC midnight) and read back via slice(0, 10).

import { amountToText, fractionToPercentText, parseAmount, parsePercentToFraction } from './decimal'
import type { CargoClientContext } from './context'
import { termsToClauseItems, type TermLike } from './termSync'
import type { CargoFormData } from './types'
import type { CargoQuotationDetail, CreateCargoQuotationPayload, UpdateCargoQuotationPayload } from '@/types/cargo'
import type { CreateQuotationPayload, Quotation, UpdateQuotationPayload } from '@/types/quotation'

export class CargoMappingError extends Error {
  constructor(public readonly messages: string[]) {
    super(messages.join('\n'))
    this.name = 'CargoMappingError'
  }
}

const day = (iso: string | null | undefined): string => (iso ? iso.slice(0, 10) : '')

/** Stored quotation + Cargo detail + term rows → form state. */
export function buildFormData(input: { quotation: Quotation; cargo: Pick<CargoQuotationDetail, 'interestInsured' | 'voyageFrom' | 'voyageTo' | 'etd' | 'eta' | 'conveyance' | 'instituteCargoClause'>; terms: readonly TermLike[] }): CargoFormData {
  const { quotation: q, cargo: c, terms } = input
  const brokerageVisible = q.brokerage !== null && q.brokerage !== undefined && Number(q.brokerage) > 0
  return {
    quotationNumber: q.quotationNumber,
    quotationDate: day(q.quotationDate),
    recipient: q.recipient ?? '',
    attentionTo: q.attentionTo ?? '',
    insured: q.insured ?? '',
    insuredAddress: q.address ?? '',
    interestInsured: c.interestInsured ?? '',
    sumInsuredCurrency: q.sumInsuredCurrency ?? 'USD',
    sumInsured: amountToText(q.sumInsured),
    voyageFrom: c.voyageFrom ?? '',
    voyageTo: c.voyageTo ?? '',
    etd: day(c.etd),
    eta: day(c.eta),
    conveyance: c.conveyance ?? '',
    rate: fractionToPercentText(q.rate),
    deductibleText: q.deductibleText ?? '',
    instituteCargoClause: c.instituteCargoClause ?? '',
    clauses: termsToClauseItems(terms),
    brokerageVisible,
    brokerage: brokerageVisible ? fractionToPercentText(q.brokerage) : '',
    insuranceLabelValue: q.insuranceLabelValue ?? '',
    confirmedAcceptedBy: q.confirmedAcceptedBy ?? '',
  }
}

const orNull = (s: string | null | undefined) => s ?? ''

/** POST /quotations body. Empty text fields are omitted (stored as NULL, not ''). */
export function buildBaseCreatePayload(data: CargoFormData, ctx: CargoClientContext, insuranceTypeId: string, templateVersion: string): CreateQuotationPayload {
  const errors: string[] = []
  const rate = parsePercentToFraction(data.rate, 'Rate')
  const sum = parseAmount(data.sumInsured, 'Sum insured')
  const brokerage = data.brokerageVisible ? parsePercentToFraction(data.brokerage, 'Brokerage') : undefined
  for (const p of [rate, sum, brokerage]) if (p && !p.ok) errors.push(p.error)

  let client: { clientId: string } | { client: { name: string; address?: string; phone?: string; email?: string; contactPerson?: string } } | null = null
  if (ctx.clientMode === 'existing') {
    if (!ctx.clientId) errors.push('Select the client this quotation is for.')
    else client = { clientId: ctx.clientId }
  } else {
    const n = ctx.newClient
    if (!n.name.trim()) errors.push('Enter the new client’s name.')
    else client = { client: { name: n.name.trim(), ...(n.address.trim() && { address: n.address.trim() }), ...(n.phone.trim() && { phone: n.phone.trim() }), ...(n.email.trim() && { email: n.email.trim() }), ...(n.contactPerson.trim() && { contactPerson: n.contactPerson.trim() }) } }
  }
  if (errors.length || !client) throw new CargoMappingError(errors)

  const text = (v: string) => (v.trim() === '' ? undefined : v)
  return {
    ...client,
    insuranceTypeId,
    templateVersion,
    quotationDate: data.quotationDate || undefined,
    recipient: text(data.recipient),
    attentionTo: text(data.attentionTo),
    insured: text(data.insured),
    address: text(data.insuredAddress),
    sumInsured: sum.ok ? sum.value : undefined,
    sumInsuredCurrency: /^[A-Za-z]{3}$/.test(data.sumInsuredCurrency) ? data.sumInsuredCurrency.toUpperCase() : undefined,
    rate: rate.ok ? rate.value : undefined,
    deductibleText: text(data.deductibleText),
    brokerage: brokerage?.ok ? brokerage.value : undefined,
    insuranceLabelValue: text(data.insuranceLabelValue),
    confirmedAcceptedBy: text(data.confirmedAcceptedBy),
  } as CreateQuotationPayload
}

/** PATCH /quotations/:id body — only what changed. Throws CargoMappingError for edits the backend cannot store. */
export function buildBaseUpdatePayload(data: CargoFormData, ctx: CargoClientContext, templateVersion: string, original: Quotation): UpdateQuotationPayload {
  const errors: string[] = []
  const p: UpdateQuotationPayload = {}
  const strings: Array<[keyof UpdateQuotationPayload, string, string | null]> = [
    ['recipient', data.recipient, original.recipient],
    ['attentionTo', data.attentionTo, original.attentionTo],
    ['insured', data.insured, original.insured],
    ['address', data.insuredAddress, original.address],
    ['deductibleText', data.deductibleText, original.deductibleText],
    ['insuranceLabelValue', data.insuranceLabelValue, original.insuranceLabelValue],
    ['confirmedAcceptedBy', data.confirmedAcceptedBy, original.confirmedAcceptedBy],
  ]
  for (const [key, next, prev] of strings) if (next !== orNull(prev)) (p as Record<string, unknown>)[key] = next

  // quotation date: cannot be cleared
  const prevDate = day(original.quotationDate)
  if (data.quotationDate === '' && prevDate !== '') errors.push('The quotation date was saved earlier and cannot be cleared — pick a date.')
  else if (data.quotationDate !== '' && data.quotationDate !== prevDate) p.quotationDate = data.quotationDate

  // numbers: cannot be cleared
  const num = (label: string, parsed: ReturnType<typeof parseAmount>, prev: string | null, key: 'sumInsured' | 'rate' | 'brokerage') => {
    if (!parsed.ok) { errors.push(parsed.error); return }
    if (parsed.value === undefined) { if (prev !== null && prev !== undefined) errors.push(`${label} was saved earlier and cannot be cleared — enter a value.`); return }
    if (prev === null || prev === undefined || Number(prev) !== parsed.value) p[key] = parsed.value
  }
  num('Sum insured', parseAmount(data.sumInsured, 'Sum insured'), original.sumInsured, 'sumInsured')
  num('Rate', parsePercentToFraction(data.rate, 'Rate'), original.rate, 'rate')
  if (data.brokerageVisible) {
    const b = parsePercentToFraction(data.brokerage, 'Brokerage')
    if (b.ok && b.value === undefined) errors.push('Enter the brokerage percentage, or switch the brokerage line off.')
    else num('Brokerage', b, original.brokerage, 'brokerage')
  } else if (original.brokerage !== null && original.brokerage !== undefined && Number(original.brokerage) !== 0) {
    p.brokerage = 0 // "line removed" — the backend cannot null a number
  }

  const cur = data.sumInsuredCurrency.trim().toUpperCase()
  if (/^[A-Za-z]{3}$/.test(cur) && cur !== (original.sumInsuredCurrency ?? '')) p.sumInsuredCurrency = cur

  if (ctx.clientMode === 'existing' && ctx.clientId && ctx.clientId !== original.clientId) p.clientId = ctx.clientId
  if (original.templateVersion === null || original.templateVersion === undefined) p.templateVersion = templateVersion // pinned once, never switched

  if (errors.length) throw new CargoMappingError(errors)
  return p
}

/** POST/PATCH /cargo/quotations/:id body. `original` null = create. */
export function buildCargoPayload(data: CargoFormData, original: Pick<CargoQuotationDetail, 'interestInsured' | 'voyageFrom' | 'voyageTo' | 'etd' | 'eta' | 'conveyance' | 'instituteCargoClause'> | null): CreateCargoQuotationPayload & UpdateCargoQuotationPayload {
  const errors: string[] = []
  const p: CreateCargoQuotationPayload & UpdateCargoQuotationPayload = {}
  const strings: Array<['interestInsured' | 'voyageFrom' | 'voyageTo' | 'conveyance', string]> = [
    ['interestInsured', data.interestInsured], ['voyageFrom', data.voyageFrom], ['voyageTo', data.voyageTo], ['conveyance', data.conveyance],
  ]
  for (const [key, next] of strings) {
    if (original === null) { if (next.trim() !== '') p[key] = next } else if (next !== orNull(original[key])) p[key] = next
  }
  for (const [key, label] of [['etd', 'ETD'], ['eta', 'ETA']] as const) {
    const next = data[key]
    const prev = original ? day(original[key]) : ''
    if (next === '') { if (prev !== '') errors.push(`${label} was saved earlier and cannot be cleared — pick a date.`) } else if (next !== prev) p[key] = next
  }
  if (data.instituteCargoClause && data.instituteCargoClause !== (original?.instituteCargoClause ?? '')) p.instituteCargoClause = data.instituteCargoClause
  if (!data.instituteCargoClause && original?.instituteCargoClause) errors.push('The Institute Cargo Clause was saved earlier and cannot be cleared — choose one.')
  if (errors.length) throw new CargoMappingError(errors)
  return p
}
