// FILE: lib/quotation-templates/cargo/buildDocument.ts
// Form state → document model. Pure; the same model feeds the preview and the PDF.
// Nothing is invented: empty fields print the paper's own dotted placeholder, and no wording beyond the paper is added.

import { CARGO_SP } from './layout'
import { formatAmount, formatLongDate, formatPercent } from './format'
import type { CargoBlock, CargoDocument, CargoFormData, CargoInfoRow, CargoTemplate } from './types'

export const DOTS = '……..'
export const NUMBER_PLACEHOLDER = '00…/PPMI/MC/…./20…'
export const DATE_PLACEHOLDER = '…………'
export const INSURED_SUFFIX = 'as owner/ principal and/or as contractors as cargo owner'

const val = (s: string): { value: string; placeholder: boolean } => (s.trim() ? { value: s.trim(), placeholder: false } : { value: DOTS, placeholder: true })

export function buildCargoDocument(template: CargoTemplate, d: CargoFormData): CargoDocument {
  const insured = d.insured.trim()
  const sum = d.sumInsured.trim() ? `${d.sumInsuredCurrency.trim().toUpperCase()} ${formatAmount(d.sumInsured)}`.trim() : ''
  const rate = d.rate.trim() ? formatPercent(d.rate) : ''

  const rows: CargoInfoRow[] = [
    { id: 'type', label: 'TYPE INSURANCE', lines: [{ value: 'Marine Cargo Insurance', placeholder: false }], lineGap: 0, gapAfter: 11.15 },
    { id: 'insured', label: 'THE INSURED', lines: [{ value: `${insured || DOTS} ${INSURED_SUFFIX}`, placeholder: !insured }], lineGap: 0, gapAfter: 11.15 },
    { id: 'address', label: 'ADDRESS', lines: [val(d.insuredAddress)], lineGap: 0, gapAfter: 11.15 },
    { id: 'interest', label: 'INTEREST INSURED', lines: [val(d.interestInsured)], lineGap: 0, gapAfter: 11.15 },
    { id: 'sum', label: 'SUM INSURED', lines: [val(sum)], lineGap: 0, gapAfter: 11.15 },
    { id: 'voyage', label: 'VOYAGE', subWidth: 38.6, lineGap: 8.1, gapAfter: 11.3, lines: [{ sub: 'FROM', ...val(d.voyageFrom) }, { sub: 'TO', ...val(d.voyageTo) }] },
    { id: 'sailing', label: 'SAILING DATE', subWidth: 40.5, lineGap: 0, gapAfter: 11.2, lines: [{ sub: 'ETD', ...val(formatLongDate(d.etd)) }, { sub: 'ETA', ...val(formatLongDate(d.eta)) }] },
    { id: 'conveyance', label: 'CONVEYANCE', lines: [val(d.conveyance)], lineGap: 0, gapAfter: 11.15 },
    { id: 'rate', label: 'Rate', lines: [val(rate)], lineGap: 0, gapAfter: 11.15 },
    { id: 'deductible', label: 'Deductible', lines: [val(d.deductibleText)], lineGap: 0, gapAfter: 11.15 },
  ]

  // Main clause: the paper lists the six options to choose from. Until one is chosen the six are shown as on the
  // paper; once chosen only the chosen one prints.
  const options = template.mainClauses.map((m) => ({ code: m.code, label: m.label, selected: d.instituteCargoClause === m.code }))
  const shownOptions = d.instituteCargoClause ? options.filter((o) => o.selected) : options

  const blocks: CargoDocument['blocks'] = [
    { id: 'toAttn', to: d.recipient.trim(), attn: d.attentionTo.trim() },
    { id: 'rule' },
    { id: 'info', rows },
    { id: 'rule' },
    { id: 'termsHeading' },
    { id: 'mainClauses', options: shownOptions },
    ...d.clauses.filter((c) => c.selected && c.text.trim() !== '').map((c): CargoBlock => ({ id: 'clause', key: c.key, text: c.text.trim() })),
  ]
  if (d.brokerageVisible && d.brokerage.trim()) blocks.push({ id: 'rule', extraBefore: CARGO_SP.brokerageRuleExtra }, { id: 'brokerage', value: `${formatPercent(d.brokerage)} (Exclude VAT)` })
  blocks.push({ id: 'insurance', value: d.insuranceLabelValue.trim(), breakBefore: true })
  blocks.push({ id: 'confirmation', signatory: template.signatory, customerName: d.confirmedAcceptedBy.trim() })

  return {
    template,
    header: { title: 'QUOTATION SLIP', numberLine: d.quotationNumber.trim() || NUMBER_PLACEHOLDER, dateLine: formatLongDate(d.quotationDate) || DATE_PLACEHOLDER },
    blocks,
    footer: template.footer,
    branding: template.branding,
  }
}
