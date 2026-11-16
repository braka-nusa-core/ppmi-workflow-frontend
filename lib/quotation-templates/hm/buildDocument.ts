// FILE: lib/quotation-templates/hm/buildDocument.ts
// Form state → document model (pure; feeds BOTH the HTML preview and the PDF). Spacing (`after`, `ruleAfter`) was
// measured from the supplied paper: default paragraph spacing 8 pt, single × 1.08 line pitch 13.14 pt.
// Authoring annotations on the paper (red/cyan "(MANUAL)", "(fix)", "Bisa di Edit…", "Isinya bisa di Ganti…") are NOT
// printed. Nothing is invented: empty fields print the paper's own dotted placeholder.

import { HM_ADDITIONAL_HEADING_ID, HM_BROKERAGE_SUFFIX, HM_INSURED_SUFFIX, HM_INTEREST, HM_PREMIUM_HEADING, HM_TYPE_INSURANCE } from './clauses'
import { formatAmount, formatLongDate, formatPercent } from './format'
import { installmentLine } from './installments'
import type { HmDocBlock, HmDocument, HmFormData, HmInfoRow, HmTemplate } from './types'

export const HM_DOTS = '………..'
export const HM_NUMBER_PLACEHOLDER = '……./PPMI/HM/…../2026'
export const HM_DATE_PLACEHOLDER = '………… , ………… 2026'

const dots = (s: string) => (s.trim() ? s.trim() : HM_DOTS)

export function buildHmDocument(template: HmTemplate, d: HmFormData): HmDocument {
  const v = d.vessel
  const sum = d.sumInsured.trim() ? `${d.sumInsuredCurrency.trim().toUpperCase()} ${formatAmount(d.sumInsured)}`.trim() : ''
  const insured = d.insured.trim()

  const rows: HmInfoRow[] = [
    { id: 'type', label: 'TYPE INSURANCE', lines: [HM_TYPE_INSURANCE] },
    { id: 'insured', label: 'THE INSURED', lines: [`${insured || HM_DOTS} ${HM_INSURED_SUFFIX}`], center: true, placeholder: !insured },
    { id: 'address', label: 'ADDRESS', lines: [dots(d.insuredAddress)], placeholder: !d.insuredAddress.trim() },
    {
      id: 'vessel', label: 'DETAILS OF VESSEL', lines: [], bold: true,
      pairs: [
        ['Name of Vessel', v.name], ['Type', v.type], ['Class', v.vesselClass], ['GT', v.grossTonnage], ['Flag', v.flag], ['YOB', v.yearOfBuild], ['Construction', v.construction],
      ].map(([label, value]) => ({ label, value: dots(value) })),
    },
    { id: 'sum', label: 'SUM INSURED', lines: [sum || `IDR / USD / SGD / ${HM_DOTS}`], bold: true, placeholder: !sum },
    { id: 'interest', label: 'INTEREST', lines: HM_INTEREST.split('\n'), center: true },
    { id: 'period', label: 'PERIODE', lines: [dots(d.periodText)], placeholder: !d.periodText.trim() },
    { id: 'trading', label: 'TRADING WARRANTY', lines: [dots(d.tradingWarranty)], placeholder: !d.tradingWarranty.trim() },
  ]
  const rowAfter: Record<string, number> = { type: 9.56, insured: 14, address: 14.06, vessel: 30.7, sum: 9.56, interest: 9.56, period: 9.56, trading: 9.56 }

  const blocks: HmDocBlock[] = []
  blocks.push({ id: 'toAttn', to: d.recipient.trim(), attn: d.attentionTo.trim(), after: 8, ruleAfter: 13.7 })
  blocks.push({ id: 'heading', text: 'INSURANCE INFORMATION', section: 'general', leadingSpace: true, after: 8.76 })
  rows.forEach((row, i) => blocks.push({ id: 'infoRow', row, after: rowAfter[row.id], ...(i === rows.length - 1 ? { ruleAfter: 20.3 } : {}) }))

  // ── Terms & Conditions ──
  blocks.push({ id: 'heading', text: 'TERMS & CONDITIONS', section: 'terms', after: 20.26, keepWithNext: true })
  const chosen = template.mainClauses.find((m) => m.id === d.mainClause)
  const options = template.mainClauses.map((m) => ({ id: m.id, label: m.label, selected: m.id === d.mainClause }))
  blocks.push({ id: 'mainClause', options: chosen ? options.filter((o) => o.selected) : options, after: 12.2 })

  const selected = d.clauses.filter((c) => c.selected && c.text.trim() !== '')
  let run = 0
  selected.forEach((c, i) => {
    const cat = template.additionalClauses.find((a) => a.id === c.catalogId)
    const lettered = cat?.kind === 'lettered'
    const nextLettered = template.additionalClauses.find((a) => a.id === selected[i + 1]?.catalogId)?.kind === 'lettered'
    run = lettered ? run + 1 : 0
    const isHeading = c.catalogId === HM_ADDITIONAL_HEADING_ID
    blocks.push({
      id: 'para', text: c.text.trim(), align: cat?.align ?? 'justify', section: 'terms', tight: isHeading,
      ...(lettered ? { letter: `${String.fromCharCode(96 + ((run - 1) % 26) + 1)}.` } : {}),
      after: isHeading ? 12.2 : lettered && nextLettered ? 0 : 8,
    })
  })
  const last = blocks[blocks.length - 1]; last.after = 8; last.ruleAfter = 21.06

  // ── Warranties ──
  blocks.push({ id: 'heading', text: 'WARRANTIES', section: 'warranties', after: 8, keepWithNext: true })
  d.warranties.forEach((w, i) => {
    const next = d.warranties[i + 1]
    if (w.kind === 'text') {
      if (!w.text.trim()) return
      const cat = template.textWarranties.find((t) => t.id === w.catalogId)
      const b: HmDocBlock = { id: 'para', text: w.text.trim(), align: cat?.align ?? 'justify', section: 'warranties', after: 8 }
      // the paper's rule separates the plain warranties from the first firm clause
      if (next && next.kind !== 'text') b.ruleAfter = 13.16
      blocks.push(b)
      return
    }
    const firm = template.firmClauses.find((f) => f.id === w.catalogId) ?? template.firmClauses.find((f) => f.kind === w.kind)
    blocks.push({ id: 'para', text: firm?.title ?? '', align: 'justify', bold: true, section: 'warranties', after: 8, keepWithNext: true })
    blocks.push({ id: 'para', text: w.intro.trim(), align: 'justify', section: 'warranties', after: 8 })
    const names = (w.kind === 'ADJUSTER' ? d.adjusters : d.surveyors).map((f) => f.name).filter(Boolean)
    if (names.length) blocks.push({ id: 'firmList', names, after: 8 })
    if (w.closing.trim()) blocks.push({ id: 'para', text: w.closing.trim(), align: 'left', section: 'warranties', after: 8 })
  })
  // the rule that closes the warranties (paper: below the Surveyor Clause, above Deductible)
  const lastW = blocks[blocks.length - 1]; lastW.ruleAfter = 25.06

  // ── Financial terms ──
  const fin: HmDocBlock[] = []
  fin.push({ id: 'finRow', label: 'Deductible', lines: [dots(d.deductibleText)], after: 9.56 })
  if (d.premiumPaymentEnabled) {
    fin.push({ id: 'finRow', label: 'Premium Payment', lines: [HM_PREMIUM_HEADING, ...d.installments.map((r, i) => `- ${installmentLine(r, i)}`)], dash: true, after: 9.56 })
  }
  fin.push({ id: 'finRow', label: 'Rate', lines: [d.rate.trim() ? formatPercent(d.rate) : '……..%'], bold: true, after: 9.56 })
  if (d.brokerageEnabled && d.brokerage.trim()) fin.push({ id: 'finRow', label: 'Brokerage', lines: [`${formatPercent(d.brokerage)} ${HM_BROKERAGE_SUFFIX}`], after: 9.56 })
  fin[fin.length - 1].ruleAfter = 20.2
  blocks.push(...fin)

  // ── Confirmation ──
  blocks.push({ id: 'heading', text: 'CONFIRMATION', section: 'confirmation', after: 8, keepWithNext: true })
  blocks.push({ id: 'confirmation', signatory: template.signatory, customerName: d.confirmedAcceptedBy.trim(), after: 0 })

  return {
    template,
    header: { title: 'QUOTATION SLIP', numberLine: d.quotationNumber.trim() || HM_NUMBER_PLACEHOLDER, dateLine: formatLongDate(d.quotationDate) || HM_DATE_PLACEHOLDER },
    blocks, footer: template.footer, branding: template.branding,
  }
}
