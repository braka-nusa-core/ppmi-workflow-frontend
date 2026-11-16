// Realistic SAVED H&M data in the shapes the backend returns (Prisma Decimal → string, ISO dates, soft-delete fields).
import { HM_ADDITIONAL_CLAUSES } from '../clauses'
import { HM_MAIN_GROUP, HM_SRC } from '../plan'
import type { Quotation } from '@/types/quotation'

export const quotationFixture = (over: Partial<Quotation> = {}): Quotation => ({
  id: 'q1', quotationNumber: '045/PPMI/HM/XI/2026', clientId: 'cl1', insuranceTypeId: 'it-hm', technicalUnitId: null, status: 'DRAFT',
  insured: 'PT Samudera Tug & Barge', address: 'Jl. Pelabuhan Raya 12, Jakarta Utara', recipient: 'PT Samudera Tug & Barge', attentionTo: 'Mr. Budi Santoso',
  quotationDate: '2026-11-12T00:00:00.000Z', periodStart: null, periodEnd: null, periodText: '12 (twelve) months', interest: null,
  sumInsuredCurrency: 'IDR', sumInsured: '25000000000.00', rate: '0.0035', premium: null, deductible: null, deductibleText: '1% of Sum Insured any one accident or occurrence.', deductibleBasis: null,
  brokerage: '0.1500', insuranceLabelValue: null, confirmedAcceptedBy: 'PT Samudera Tug & Barge', templateVersion: '1.0.0',
  createdAt: '2026-11-10T00:00:00.000Z', updatedAt: '2026-11-12T00:00:00.000Z', deletedAt: null, ...over,
} as Quotation)

const inst = (no: number, days: number) => ({ id: `i${no}`, hmQuotationId: 'h1', installmentNo: no, percentage: '25.00', dueAfterDays: days, amount: null, currency: null, dueDate: null, sortOrder: no - 1, deletedAt: null })
export const hmFixture = (over: Record<string, unknown> = {}) => ({
  id: 'h1', quotationId: 'q1', vesselType: 'Tug Boat', tradingWarranty: 'Indonesian waters', premiumPaymentEnabled: true, brokerageEnabled: true,
  installments: [inst(1, 30), inst(2, 60), inst(3, 90), inst(4, 120)],
  quotation: {
    adjusters: [{ adjusterId: 'a1', sortOrder: 0, adjuster: { id: 'a1', name: 'PT Global Internusa Adjusting' } }, { adjusterId: 'a2', sortOrder: 1, adjuster: { id: 'a2', name: 'PT Radita Hutama lnternusa' } }],
    surveyors: [{ surveyorId: 's1', sortOrder: 0, surveyor: { id: 's1', name: 'PT Garv Marine Indonesia' } }],
  },
  ...over,
})

const mainRule = (catalogId: string) => ({ source: HM_SRC.main, catalogId })
export const termRows = (opts: { main?: string; selected?: (i: number) => boolean } = {}) => [
  { id: 'tm', description: 'Institute Time Clause – Hulls 1/10/83 (Cl. 284)', sortOrder: 0, isSelected: true, isEditable: false, isRemovable: false, selectionGroup: HM_MAIN_GROUP, conditionRule: mainRule(opts.main ?? 'HM_MAIN_284') },
  ...HM_ADDITIONAL_CLAUSES.map((c, i) => ({ id: `ta${i + 1}`, description: i === 1 ? 'Payment On Account Clause (amended for this vessel).' : c.label, sortOrder: i, isSelected: (opts.selected ?? ((n) => n !== 2))(i), isEditable: true, isRemovable: true, conditionRule: { source: HM_SRC.add, catalogId: c.id } })),
  { id: 'tcust', description: 'Special towage clause.', sortOrder: 16, isSelected: true, isEditable: true, isRemovable: true, conditionRule: { source: HM_SRC.add, catalogId: null } },
  { id: 'tadj', description: 'Edited adjuster intro.\nEdited closing.', sortOrder: 3, isSelected: true, isEditable: true, isRemovable: true, conditionRule: { source: HM_SRC.firm, kind: 'ADJUSTER' } },
  { id: 'foreign', description: 'Unrelated term created elsewhere', sortOrder: 5, isSelected: true, isEditable: false, isRemovable: false, conditionRule: null },
]
export const warrantyRows = () => [
  { id: 'w1', description: 'Warranted vessel classed and class maintained.', sortOrder: 0 },
  { id: 'w2', description: 'Warranted crew certified for the trade.', sortOrder: 1 },
  { id: 'w3', description: 'Warranted availability of valid documents/certificates at the time of accident.', sortOrder: 2 },
]
export const objectRows = () => [{ id: 'o1', quotationId: 'q1', objectType: 'VESSEL', data: { vesselId: 'v1', name: 'TB. Samudera 01', type: 'Tug Boat', vesselClass: 'BKI', grossTonnage: '245', flag: 'Indonesia', yearOfBuild: '2014', construction: 'Steel' }, deletedAt: null }]
