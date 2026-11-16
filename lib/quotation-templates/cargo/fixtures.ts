// FILE: lib/quotation-templates/cargo/fixtures.ts
// Blank Cargo quotation — initial form state for a NEW quotation.

import { ADDITIONAL_CLAUSES } from './clauses'
import type { CargoClauseItem, CargoFormData } from './types'

/** Today as YYYY-MM-DD in the user's local calendar (never via toISOString, which shifts the day across time zones). */
export function todayLocal(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

/**
 * The paper prints the whole blue clause list by default and lets the user remove / edit entries, so a new quotation
 * starts with every official clause selected (the user deselects what must not print).
 */
export function defaultClauseItems(): CargoClauseItem[] {
  return ADDITIONAL_CLAUSES.map((c) => ({ key: c.id, catalogId: c.id, text: c.label, selected: true }))
}

/** The paper prints "Brokerage 20% (Exclude VAT)" by default; the line can be removed. */
export const DEFAULT_BROKERAGE_PERCENT = '20'

export function createBlankCargoData(): CargoFormData {
  return {
    quotationNumber: '',
    quotationDate: todayLocal(),
    recipient: '',
    attentionTo: '',
    insured: '',
    insuredAddress: '',
    interestInsured: '',
    sumInsuredCurrency: 'USD',
    sumInsured: '',
    voyageFrom: '',
    voyageTo: '',
    etd: '',
    eta: '',
    conveyance: '',
    rate: '',
    deductibleText: '',
    instituteCargoClause: '',
    clauses: defaultClauseItems(),
    brokerageVisible: true,
    brokerage: DEFAULT_BROKERAGE_PERCENT,
    insuranceLabelValue: '',
    confirmedAcceptedBy: '',
  }
}
