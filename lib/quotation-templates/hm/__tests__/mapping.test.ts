import { describe, expect, it } from 'vitest'
import { emptyHmContext, type HmClientContext } from '../context'
import { createBlankHmData } from '../fixtures'
import { buildBaseCreatePayload, buildBaseUpdatePayload, buildFormData, buildHmPayload, HmMappingError, isVesselEmpty, vesselToObjectData } from '../mapping'
import { hmFixture, objectRows, quotationFixture, termRows, warrantyRows } from './fixtures'

const ctx = (clientId = 'cl1'): HmClientContext => ({ ...emptyHmContext(), clientId })
const stored = () => ({ quotation: quotationFixture(), hm: hmFixture() as never, terms: termRows(), warranties: warrantyRows(), objects: objectRows() as never })

describe('backend → form (reopen)', () => {
  const f = buildFormData(stored())
  it('maps base + H&M + vessel object + rows, with rate / brokerage / installments converted exactly once', () => {
    expect(f).toMatchObject({
      quotationNumber: '045/PPMI/HM/XI/2026', quotationDate: '2026-11-12', recipient: 'PT Samudera Tug & Barge', attentionTo: 'Mr. Budi Santoso', insured: 'PT Samudera Tug & Barge', insuredAddress: 'Jl. Pelabuhan Raya 12, Jakarta Utara',
      sumInsuredCurrency: 'IDR', sumInsured: '25000000000', periodText: '12 (twelve) months', tradingWarranty: 'Indonesian waters', mainClause: 'HM_MAIN_284',
      deductibleText: '1% of Sum Insured any one accident or occurrence.', premiumPaymentEnabled: true, rate: '0.35', brokerageEnabled: true, brokerage: '15.00', confirmedAcceptedBy: 'PT Samudera Tug & Barge',
    })
    expect(f.vessel).toEqual({ vesselId: 'v1', name: 'TB. Samudera 01', type: 'Tug Boat', vesselClass: 'BKI', grossTonnage: '245', flag: 'Indonesia', yearOfBuild: '2014', construction: 'Steel' })
    expect(f.installments.map((r) => [r.percentage, r.dueAfterDays])).toEqual([['25', '30'], ['25', '60'], ['25', '90'], ['25', '120']])
    expect(f.adjusters).toEqual([{ id: 'a1', name: 'PT Global Internusa Adjusting' }, { id: 'a2', name: 'PT Radita Hutama lnternusa' }])
    expect(f.surveyors).toEqual([{ id: 's1', name: 'PT Garv Marine Indonesia' }])
    expect(f.clauses).toHaveLength(17); expect(f.warranties.map((w) => w.kind)).toEqual(['text', 'text', 'text', 'ADJUSTER', 'SURVEYOR']) // the surveyor clause is shown because surveyors are stored without a clause row
  })
  it('falls back to HmQuotation.vesselType when there is no vessel object (legacy quotations); nulls become empty strings', () => {
    const g = buildFormData({ ...stored(), objects: [], quotation: quotationFixture({ rate: null, sumInsured: null, brokerage: null, periodText: null, deductibleText: null, insured: null }), hm: hmFixture({ brokerageEnabled: false, tradingWarranty: null }) as never })
    expect(g.vessel.type).toBe('Tug Boat'); expect(g.vessel.name).toBe('')
    expect(g).toMatchObject({ rate: '', sumInsured: '', periodText: '', deductibleText: '', insured: '', tradingWarranty: '', brokerageEnabled: false, brokerage: '' })
  })
  it('reopen → save without edits produces NO base / H&M changes (no drift, no double conversion)', () => {
    const q = quotationFixture(); const hm = hmFixture() as never
    expect(buildBaseUpdatePayload(f, ctx(), '1.0.0', q)).toEqual({})
    expect(buildHmPayload(f, hm)).toEqual({})
  })
})

describe('form → create payloads', () => {
  const filled = () => ({ ...createBlankHmData(), insured: 'PT Alpha', insuredAddress: 'Jl. A 1', sumInsured: '1500000.50', sumInsuredCurrency: 'usd', rate: '0.35', periodText: '12 months', tradingWarranty: 'Indonesian waters', vessel: { ...createBlankHmData().vessel, type: 'Tug Boat', name: 'TB. A' } })
  it('base: numbers (never strings), real field names, resolved ids; fixed paper wording is not stored', () => {
    const p = buildBaseCreatePayload(filled(), ctx('cl9'), 'it-hm', '1.0.0') as unknown as Record<string, unknown>
    expect(p).toMatchObject({ clientId: 'cl9', insuranceTypeId: 'it-hm', templateVersion: '1.0.0', insured: 'PT Alpha', address: 'Jl. A 1', sumInsured: 1500000.5, sumInsuredCurrency: 'USD', rate: 0.0035, brokerage: 0.15, periodText: '12 months', deductibleText: '1% of Sum Insured any one accident or occurrence.' })
    for (const k of ['rate', 'brokerage', 'sumInsured']) expect(typeof p[k]).toBe('number')
    expect(p).not.toHaveProperty('interest'); expect(p).not.toHaveProperty('insuredAddress'); expect(p.client).toBeUndefined()
  })
  it('hidden brokerage line sends no brokerage; empty optional fields are omitted (no NaN / empty strings)', () => {
    const p = buildBaseCreatePayload({ ...createBlankHmData(), brokerageEnabled: false }, ctx(), 'it', '1.0.0') as unknown as Record<string, unknown>
    expect(p.brokerage).toBeUndefined(); expect(p.rate).toBeUndefined(); expect(p.recipient).toBeUndefined()
    expect(JSON.stringify(p)).not.toMatch(/NaN|null|""/)
  })
  it('client: existing → clientId; new → inline client, never both; both required', () => {
    const nc: HmClientContext = { ...emptyHmContext(), clientMode: 'new', newClient: { name: ' New Co ', address: 'Jl B', phone: '', email: '', contactPerson: 'Ms X' } }
    const p = buildBaseCreatePayload(filled(), nc, 'it', '1.0.0') as unknown as Record<string, unknown>
    expect(p.client).toEqual({ name: 'New Co', address: 'Jl B', contactPerson: 'Ms X' }); expect(p.clientId).toBeUndefined()
    expect(() => buildBaseCreatePayload(filled(), ctx(''), 'it', '1.0.0')).toThrow(HmMappingError)
    expect(() => buildBaseCreatePayload(filled(), { ...emptyHmContext(), clientMode: 'new' }, 'it', '1.0.0')).toThrow(/name/)
  })
  it('rate is never clamped or rounded: invalid input is an error', () => {
    expect(() => buildBaseCreatePayload({ ...filled(), rate: '150' }, ctx(), 'it', '1.0.0')).toThrow(/100%/)
    expect(() => buildBaseCreatePayload({ ...filled(), rate: '0.355' }, ctx(), 'it', '1.0.0')).toThrow(/2 decimal/)
  })
  it('H&M: vessel type, trading warranty, flags, 4 installments as numbers, firm ids only when the clause is on the paper', () => {
    const d = { ...filled(), adjusters: [{ id: 'a1', name: 'A' }], surveyors: [{ id: 's1', name: 'S' }] }
    const p = buildHmPayload(d, null)
    expect(p).toMatchObject({ vesselType: 'Tug Boat', tradingWarranty: 'Indonesian waters', premiumPaymentEnabled: true, brokerageEnabled: true, adjusterIds: ['a1'], surveyorIds: ['s1'] })
    expect(p.installments).toEqual([{ installmentNo: 1, percentage: 25, dueAfterDays: 30, sortOrder: 0 }, { installmentNo: 2, percentage: 25, dueAfterDays: 60, sortOrder: 1 }, { installmentNo: 3, percentage: 25, dueAfterDays: 90, sortOrder: 2 }, { installmentNo: 4, percentage: 25, dueAfterDays: 120, sortOrder: 3 }])
    const noAdj = buildHmPayload({ ...d, warranties: d.warranties.filter((w) => w.kind !== 'ADJUSTER') }, null)
    expect(noAdj.adjusterIds).toBeUndefined(); expect(noAdj.surveyorIds).toEqual(['s1'])
    expect(buildHmPayload({ ...d, premiumPaymentEnabled: false }, null).installments).toBeUndefined()
    expect(() => buildHmPayload({ ...d, installments: d.installments.slice(0, 3) }, null)).toThrow(/exactly 4/)
  })
})

describe('form → update payloads (only what changed)', () => {
  const q = quotationFixture(); const hm = hmFixture() as never
  const base = () => buildFormData(stored())
  it('base: diffs only', () => {
    expect(buildBaseUpdatePayload({ ...base(), rate: '0.40', insured: 'PT Beta' }, ctx(), '1.0.0', q)).toEqual({ rate: 0.004, insured: 'PT Beta' })
    expect(buildBaseUpdatePayload({ ...base(), periodText: '' }, ctx(), '1.0.0', q)).toEqual({ periodText: '' })
    expect(buildBaseUpdatePayload({ ...base(), brokerage: '12.5' }, ctx(), '1.0.0', q)).toEqual({ brokerage: 0.125 })
  })
  it('hiding brokerage flips the flag only — the stored percentage is untouched', () => {
    const f = { ...base(), brokerageEnabled: false }
    expect(buildBaseUpdatePayload(f, ctx(), '1.0.0', q)).toEqual({}); expect(buildHmPayload(f, hm)).toEqual({ brokerageEnabled: false })
  })
  it('installments are re-sent only when their VALUES change', () => {
    expect(buildHmPayload({ ...base(), installments: base().installments.map((r) => ({ ...r, percentage: `${r.percentage}.00` })) }, hm)).toEqual({})
    const changed = buildHmPayload({ ...base(), installments: base().installments.map((r, i) => (i < 2 ? { ...r, percentage: '30' } : i === 2 ? { ...r, percentage: '20' } : { ...r, percentage: '20' })) }, hm)
    expect(changed.installments?.map((i) => i.percentage)).toEqual([30, 30, 20, 20])
  })
  it('removing the adjuster clause clears the adjuster list; changing firms sends the new ordered ids', () => {
    expect(buildHmPayload({ ...base(), warranties: base().warranties.filter((w) => w.kind !== 'ADJUSTER') }, hm)).toEqual({ adjusterIds: [] })
    expect(buildHmPayload({ ...base(), adjusters: [{ id: 'a2', name: 'x' }, { id: 'a1', name: 'y' }] }, hm)).toEqual({ adjusterIds: ['a2', 'a1'] })
  })
  it('refuses edits the backend cannot store instead of ignoring them', () => {
    for (const f of [{ ...base(), rate: '' }, { ...base(), sumInsured: '' }, { ...base(), quotationDate: '' }]) expect(() => buildBaseUpdatePayload(f, ctx(), '1.0.0', q)).toThrow(/cannot be cleared/)
  })
  it('client change is sent; template version is pinned once and never switched', () => {
    expect(buildBaseUpdatePayload(base(), ctx('cl2'), '9.9.9', q)).toEqual({ clientId: 'cl2' })
    expect(buildBaseUpdatePayload(base(), ctx(), '1.0.0', quotationFixture({ templateVersion: null }))).toEqual({ templateVersion: '1.0.0' })
  })
})

describe('vessel block', () => {
  it('empty detection and stored data keep only filled fields', () => {
    expect(isVesselEmpty(createBlankHmData().vessel)).toBe(true)
    expect(vesselToObjectData({ ...createBlankHmData().vessel, name: ' TB ', flag: 'ID' })).toEqual({ name: 'TB', flag: 'ID' })
  })
})
