// Real PDF generation (react-pdf, no browser): valid PDF, A4, and the page counts the paper requires.
import { renderToBuffer } from '@react-pdf/renderer'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { createHmPdfElement } from '@/components/quotation-templates/hm/HmPdfDocument'
import { buildHmDocument } from '../buildDocument'
import { createBlankHmData } from '../fixtures'
import { buildFormData } from '../mapping'
import { HM_TEMPLATE } from '../template'
import type { HmFormData } from '../types'
import { hmFixture, objectRows, quotationFixture, termRows, warrantyRows } from './fixtures'

const assets = path.resolve(__dirname, '../../../../public/pdf-assets')
const tpl = { ...HM_TEMPLATE, branding: { letterheadSrc: path.join(assets, 'hm-letterhead.jpg') } }
const render = async (d: HmFormData) => renderToBuffer(createHmPdfElement(buildHmDocument(tpl as never, d), assets) as never)
const pages = (buf: Buffer) => (buf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g) ?? []).length
const mediaBox = (buf: Buffer) => buf.toString('latin1').match(/\/MediaBox\s*\[\s*0\s+0\s+([\d.]+)\s+([\d.]+)\s*\]/)?.slice(1).map(Number)

const reference = (): HmFormData => ({ ...createBlankHmData(), mainClause: 'HM_MAIN_280', quotationNumber: '045/PPMI/HM/XI/2026', insured: 'PT Samudera Tug & Barge', rate: '0.35',
  adjusters: [{ id: 'a1', name: 'PT Global Internusa Adjusting' }, { id: 'a2', name: 'PT Radita Hutama lnternusa' }, { id: 'a3', name: 'PT Axis International Indonesia' }],
  surveyors: [{ id: 's1', name: 'PT Garv Marine Indonesia' }, { id: 's2', name: 'PT Riswan Brahmana Mandiri Survei' }, { id: 's3', name: 'PT Asuka Bahari Nusantara' }] })

describe('H&M PDF export', () => {
  it('the reference scenario (the paper’s default content) is a valid A4 PDF of exactly three pages', async () => {
    const buf = await render(reference())
    expect(buf.subarray(0, 5).toString()).toBe('%PDF-'); expect(buf.length).toBeGreaterThan(20_000) // embeds the letterhead + fonts
    expect(pages(buf)).toBe(3)
    const box = mediaBox(buf); expect(box?.[0]).toBeCloseTo(595.28, 1); expect(box?.[1]).toBeCloseTo(841.89, 1)
  })
  it('a blank quotation is also three pages', async () => { expect(pages(await render(createBlankHmData()))).toBe(3) })
  it('a saved backend quotation (reopen mapping) renders as three pages', async () => {
    const d = buildFormData({ quotation: quotationFixture(), hm: hmFixture() as never, terms: termRows(), warranties: warrantyRows(), objects: objectRows() as never })
    expect(pages(await render(d))).toBe(3)
  })
  it('legitimately more content adds pages', async () => {
    const d = reference(); d.clauses = [...d.clauses, ...Array.from({ length: 30 }, (_, i) => ({ key: `custom-new-${i}`, catalogId: null, text: `Custom clause number ${i + 1} with enough wording to occupy a couple of lines on the paper when it is typeset at ten points.`, selected: true }))]
    expect(pages(await render(d))).toBeGreaterThan(3)
  })
})
