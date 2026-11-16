// FILE: lib/quotation-templates/hm/fixtures.ts
import { todayLocal } from '../cargo/fixtures'
import { HM_ADDITIONAL_CLAUSES, HM_BROKERAGE_SUFFIX, HM_DEFAULT_BROKERAGE_PERCENT, HM_DEFAULT_DEDUCTIBLE, HM_FIRM_CLAUSES, HM_TEXT_WARRANTIES } from './clauses'
import { defaultInstallments } from './installments'
import type { HmClauseItem, HmFormData, HmVesselForm, HmWarrantyItem } from './types'

void HM_BROKERAGE_SUFFIX

export const emptyVessel = (): HmVesselForm => ({ vesselId: '', name: '', type: '', vesselClass: '', grossTonnage: '', flag: '', yearOfBuild: '', construction: '' })

/** The paper prints the whole additional-perils list by default and lets the user edit / delete / replace entries. */
export const defaultClauseItems = (): HmClauseItem[] => HM_ADDITIONAL_CLAUSES.map((c) => ({ key: c.id, catalogId: c.id, text: c.label, selected: true }))

/** The paper's standard warranties, in paper order: two warranted lines, then the Nominated Adjuster and Surveyor clauses. */
export function defaultWarrantyItems(): HmWarrantyItem[] {
  return [
    ...HM_TEXT_WARRANTIES.map((w): HmWarrantyItem => ({ key: w.id, catalogId: w.id, kind: 'text', text: w.label, intro: '', closing: '' })),
    ...HM_FIRM_CLAUSES.map((f): HmWarrantyItem => ({ key: f.id, catalogId: f.id, kind: f.kind, text: '', intro: f.intro, closing: f.closing })),
  ]
}

export function createBlankHmData(): HmFormData {
  return {
    quotationNumber: '', quotationDate: todayLocal(), recipient: '', attentionTo: '',
    insured: '', insuredAddress: '', vessel: emptyVessel(),
    sumInsuredCurrency: 'IDR', sumInsured: '', periodText: '', tradingWarranty: '',
    mainClause: '', clauses: defaultClauseItems(), warranties: defaultWarrantyItems(), adjusters: [], surveyors: [],
    deductibleText: HM_DEFAULT_DEDUCTIBLE, premiumPaymentEnabled: true, installments: defaultInstallments(),
    rate: '', brokerageEnabled: true, brokerage: HM_DEFAULT_BROKERAGE_PERCENT,
    confirmedAcceptedBy: '',
  }
}
