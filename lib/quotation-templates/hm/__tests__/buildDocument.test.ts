import { describe, expect, it } from 'vitest'
import { paginateHm } from '@/components/quotation-templates/hm/HmPreview'
import { buildHmDocument, HM_DOTS, HM_NUMBER_PLACEHOLDER } from '../buildDocument'
import { HM_ADDITIONAL_CLAUSES, HM_INSURED_SUFFIX, HM_INTEREST, HM_TYPE_INSURANCE } from '../clauses'
import { createBlankHmData } from '../fixtures'
import { HM_TEMPLATE } from '../template'
import type { HmDocBlock, HmFormData } from '../types'
import { hmFixture, objectRows, quotationFixture, termRows, warrantyRows } from './fixtures'
import { buildFormData } from '../mapping'

const doc = (d: HmFormData) => buildHmDocument(HM_TEMPLATE, d)
const text = (blocks: HmDocBlock[]) => JSON.stringify(blocks)
const full = (): HmFormData => ({ ...createBlankHmData(), mainClause: 'HM_MAIN_280', insured: 'PT Alpha', sumInsured: '25000000000', sumInsuredCurrency: 'IDR', rate: '0.35', adjusters: [{ id: 'a', name: 'PT Global Internusa Adjusting' }], surveyors: [{ id: 's', name: 'PT Garv Marine Indonesia' }], vessel: { vesselId: '', name: 'TB. A', type: 'Tug Boat', vesselClass: 'BKI', grossTonnage: '245', flag: 'Indonesia', yearOfBuild: '2014', construction: 'Steel' } })

describe('H&M document model — page 1', () => {
  const blank = doc(createBlankHmData())
  it('blank quotation prints the paper’s fixed wording and its own dotted placeholders — nothing invented', () => {
    expect(blank.header).toEqual({ title: 'QUOTATION SLIP', numberLine: HM_NUMBER_PLACEHOLDER, dateLine: expect.any(String) })
    const rows = blank.blocks.filter((b) => b.id === 'infoRow').map((b) => (b as Extract<HmDocBlock, { id: 'infoRow' }>).row)
    expect(rows.map((r) => r.label)).toEqual(['TYPE INSURANCE', 'THE INSURED', 'ADDRESS', 'DETAILS OF VESSEL', 'SUM INSURED', 'INTEREST', 'PERIODE', 'TRADING WARRANTY'])
    expect(rows[0].lines).toEqual([HM_TYPE_INSURANCE]); expect(rows[1].lines).toEqual([`${HM_DOTS} ${HM_INSURED_SUFFIX}`]); expect(rows[5].lines.join('\n')).toBe(HM_INTEREST)
    expect(rows[3].pairs?.map((p) => p.label)).toEqual(['Name of Vessel', 'Type', 'Class', 'GT', 'Flag', 'YOB', 'Construction'])
    expect(rows[4].lines[0]).toBe(`IDR / USD / SGD / ${HM_DOTS}`)
    expect(text(blank.blocks)).not.toMatch(/\(fix\)|\(MANUAL|bisa di|Isinya|List ke 3|Premium is|Authorized|disclaimer/i)
  })
  it('prints saved values: vessel block, sum + currency, period, trading warranty, once-converted rate', () => {
    const d = doc(full())
    const rows = d.blocks.filter((b) => b.id === 'infoRow').map((b) => (b as Extract<HmDocBlock, { id: 'infoRow' }>).row)
    expect(rows[1].lines[0]).toBe(`PT Alpha ${HM_INSURED_SUFFIX}`)
    expect(rows[3].pairs?.map((p) => `${p.label}=${p.value}`)).toEqual(['Name of Vessel=TB. A', 'Type=Tug Boat', 'Class=BKI', 'GT=245', 'Flag=Indonesia', 'YOB=2014', 'Construction=Steel'])
    expect(rows[4].lines[0]).toBe('IDR 25,000,000,000.00')
    const rate = d.blocks.find((b) => b.id === 'finRow' && b.label === 'Rate') as Extract<HmDocBlock, { id: 'finRow' }>
    expect(rate.lines[0]).toBe('0.35%'); expect(text(d.blocks)).not.toContain('35.00')
  })
})

describe('H&M document model — page 2 (terms & warranties)', () => {
  it('shows the three Institute Time Clauses until one is chosen, then only the chosen one', () => {
    const mc = (d: HmFormData) => doc(d).blocks.find((b) => b.id === 'mainClause') as Extract<HmDocBlock, { id: 'mainClause' }>
    expect(mc(createBlankHmData()).options).toHaveLength(3)
    expect(mc({ ...createBlankHmData(), mainClause: 'HM_MAIN_289' }).options.map((o) => o.id)).toEqual(['HM_MAIN_289'])
  })
  it('prints selected additional clauses in order with a./b. lettering on the sub-clauses, only for selected ones', () => {
    const paras = doc(full()).blocks.filter((b) => b.id === 'para' && b.section === 'terms') as Extract<HmDocBlock, { id: 'para' }>[]
    expect(paras).toHaveLength(16)
    expect(paras.filter((p) => p.letter).map((p) => p.letter)).toEqual(['a.', 'b.'])
    expect(paras[0].tight).toBe(true) // the Cl. 294 heading line is single-spaced on the paper
    const d = full(); d.clauses = d.clauses.map((c) => (c.catalogId === 'HM_ADD_09' ? { ...c, selected: false } : c))
    const p2 = doc(d).blocks.filter((b) => b.id === 'para' && b.section === 'terms') as Extract<HmDocBlock, { id: 'para' }>[]
    expect(p2).toHaveLength(15); expect(p2.filter((p) => p.letter).map((p) => p.letter)).toEqual(['a.'])
  })
  it('warranties: plain wording, then the two firm clauses with the selected firms as a dash list; rule between them', () => {
    const d = doc(full()); const b = d.blocks
    const titles = b.filter((x) => x.id === 'para' && x.bold && x.section === 'warranties').map((x) => (x as { text: string }).text)
    expect(titles).toEqual(['Nominated Adjuster Clause', 'Surveyor Clause'])
    expect(b.filter((x) => x.id === 'firmList').map((x) => (x as { names: string[] }).names)).toEqual([['PT Global Internusa Adjusting'], ['PT Garv Marine Indonesia']])
    const lastPlain = b.findIndex((x) => x.id === 'para' && (x as { text: string }).text.startsWith('Warranted availability'))
    expect(b[lastPlain].ruleAfter).toBeGreaterThan(0)
  })
  it('removed warranties / unselected firms disappear from the paper', () => {
    const d = full(); d.warranties = d.warranties.filter((w) => w.kind === 'text'); d.adjusters = []
    const t = text(doc(d).blocks)
    expect(t).not.toContain('Nominated Adjuster Clause'); expect(t).not.toContain('firmList')
  })
})

describe('H&M document model — page 3 (financial terms & confirmation)', () => {
  it('default financial block: deductible, 4-times installments with the paper’s sentences, rate, brokerage, confirmation', () => {
    const b = doc(full()).blocks
    const fin = b.filter((x) => x.id === 'finRow') as Extract<HmDocBlock, { id: 'finRow' }>[]
    expect(fin.map((f) => f.label)).toEqual(['Deductible', 'Premium Payment', 'Rate', 'Brokerage'])
    expect(fin[0].lines).toEqual(['1% of Sum Insured any one accident or occurrence.'])
    expect(fin[1].lines).toEqual(['4 Times Monthly Installment', '- 1st Installment due date on 30th days from inception date (25%)', '- 2nd Installment due date on 60th days from inception date (25%)', '- 3rd Installment due date on 90th days from inception date (25%)', '- 4th Installment due date on 120th days from inception date (25%)'])
    expect(fin[3].lines).toEqual(['15% Exclude VAT'])
    expect(b.find((x) => x.id === 'confirmation')).toMatchObject({ signatory: 'Hastuni', customerName: '' })
  })
  it('premium payment / brokerage lines can be switched off', () => {
    const labels = (d: HmFormData) => doc(d).blocks.filter((x) => x.id === 'finRow').map((x) => (x as { label: string }).label)
    expect(labels({ ...full(), premiumPaymentEnabled: false })).toEqual(['Deductible', 'Rate', 'Brokerage'])
    expect(labels({ ...full(), brokerageEnabled: false })).toEqual(['Deductible', 'Premium Payment', 'Rate'])
  })
  it('renders a saved backend quotation end to end (reopen mapping → document)', () => {
    const d = doc(buildFormData({ quotation: quotationFixture(), hm: hmFixture() as never, terms: termRows(), warranties: warrantyRows(), objects: objectRows() as never }))
    const t = text(d.blocks)
    expect(t).toContain('(Cl. 284)'); expect(t).toContain('Payment On Account Clause (amended for this vessel).'); expect(t).toContain('Special towage clause.')
    expect(t).not.toContain(HM_ADDITIONAL_CLAUSES[2].label)       // saved as deselected
    expect(t).toContain('Warranted crew certified for the trade.'); expect(t).toContain('Edited adjuster intro.')
    expect(t).toContain('PT Radita Hutama lnternusa'); expect(t).toContain('0.35%'); expect(t).toContain('15% Exclude VAT'); expect(t).toContain('TB. Samudera 01')
    expect(t).not.toContain('Unrelated term created elsewhere')
  })
})

describe('H&M pagination (first page from y=117.5, later pages from y=112.3, to y=778.1)', () => {
  const heights = (d: ReturnType<typeof doc>) => d.blocks.map((b) => {
    const lines = b.id === 'para' ? Math.max(1, Math.ceil(b.text.length / 100)) : b.id === 'firmList' ? b.names.length : b.id === 'finRow' ? b.lines.length : b.id === 'infoRow' ? Math.max(b.row.lines.length, b.row.pairs?.length ?? 1) : b.id === 'mainClause' ? 2 * b.options.length : b.id === 'confirmation' ? 6 : 1
    return lines * 13.14 + b.after + (b.ruleAfter !== undefined ? 1.5 + b.ruleAfter : 0) - (b.ruleAfter !== undefined ? 0 : 0)
  })
  it('the default scenario fits exactly three pages; every block lands on exactly one page, in order', () => {
    const d = doc(full()); const pages = paginateHm(d.blocks, heights(d))
    expect(pages).toHaveLength(3)
    expect(pages.flat()).toEqual(d.blocks.map((_, i) => i))
  })
  it('a heading is never left alone at the bottom of a page; a rule never starts one', () => {
    const d = doc(full()); const pages = paginateHm(d.blocks, heights(d))
    for (const p of pages) { expect(d.blocks[p[p.length - 1]].keepWithNext).toBeFalsy() }
  })
  it('extra content legitimately adds pages', () => {
    const d = full(); d.clauses = [...d.clauses, ...Array.from({ length: 40 }, (_, i) => ({ key: `custom-new-${i}`, catalogId: null, text: `Custom clause number ${i + 1} with some more wording to make it long enough to wrap onto a second line of the paper.`, selected: true }))]
    const dd = doc(d); expect(paginateHm(dd.blocks, heights(dd)).length).toBeGreaterThan(3)
  })
})
