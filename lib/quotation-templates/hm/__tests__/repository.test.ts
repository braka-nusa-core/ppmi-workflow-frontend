import { beforeEach, describe, expect, it, vi } from 'vitest'

// ── in-memory fake of the verified backend endpoints ──
interface TermRow { id: string; quotationId: string; description: string | null; section: string; sortOrder: number; isSelected: boolean; isEditable: boolean; isRemovable: boolean; selectionGroup?: string | null; conditionRule: unknown }
interface WRow { id: string; quotationId: string; description: string | null; sortOrder: number }
interface ORow { id: string; quotationId: string; objectType: string; data: Record<string, unknown>; deletedAt: null }
const db = {
  quotations: new Map<string, Record<string, unknown>>(), hm: new Map<string, Record<string, unknown>>(), terms: [] as TermRow[], warranties: [] as WRow[], objects: [] as ORow[],
  seq: 0, calls: [] as string[], fail: new Set<string>(), failTermCreatesAfter: Infinity, termCreates: 0,
}
const reset = () => { db.quotations.clear(); db.hm.clear(); db.terms = []; db.warranties = []; db.objects = []; db.seq = 0; db.calls = []; db.fail.clear(); db.failTermCreatesAfter = Infinity; db.termCreates = 0 }
const hit = (name: string) => { db.calls.push(name); if (db.fail.has(name)) { db.fail.delete(name); throw Object.assign(new Error(`${name} failed`), { status: 500 }) } }
const notFound = () => Object.assign(new Error('not found'), { status: 404 })
const dec = (n: unknown, d: number) => (n === undefined || n === null ? null : Number(n).toFixed(d))
const names: Record<string, string> = { a1: 'PT Global Internusa Adjusting', a2: 'PT Radita Hutama lnternusa', s1: 'PT Garv Marine Indonesia' }

vi.mock('@/lib/api/quotations', () => ({
  createQuotation: async (p: Record<string, unknown>) => {
    hit('createQuotation'); const id = `q${++db.seq}`
    const q = { id, quotationNumber: `00${db.seq}/PPMI/HM/XI/2026`, clientId: p.clientId ?? 'newclient', insuranceTypeId: p.insuranceTypeId, status: 'DRAFT', insured: p.insured ?? null, address: p.address ?? null, recipient: p.recipient ?? null, attentionTo: p.attentionTo ?? null, quotationDate: p.quotationDate ? `${p.quotationDate}T00:00:00.000Z` : null, periodText: p.periodText ?? null, sumInsured: dec(p.sumInsured, 2), sumInsuredCurrency: p.sumInsuredCurrency ?? null, rate: dec(p.rate, 4), brokerage: dec(p.brokerage, 4), deductibleText: p.deductibleText ?? null, insuranceLabelValue: null, confirmedAcceptedBy: p.confirmedAcceptedBy ?? null, templateVersion: p.templateVersion ?? null, createdAt: '', updatedAt: '' }
    db.quotations.set(id, q); return q
  },
  updateQuotation: async (id: string, p: Record<string, unknown>) => {
    hit('updateQuotation'); const q = db.quotations.get(id)!
    for (const [k, v] of Object.entries(p)) q[k] = k === 'rate' || k === 'brokerage' ? dec(v, 4) : k === 'sumInsured' ? dec(v, 2) : k === 'quotationDate' ? `${v}T00:00:00.000Z` : v
    return q
  },
  fetchQuotation: async (id: string) => { const q = db.quotations.get(id); if (!q) throw notFound(); return { ...q } },
  fetchQuotations: async () => [...db.quotations.values()].map((q) => ({ ...q, hmQuotation: db.hm.has(q.id as string) ? { id: 'h' } : null })),
  quotationTermsApi: {
    list: async (qid: string) => { hit('termsList'); return db.terms.filter((t) => t.quotationId === qid).map((t) => ({ ...t })) },
    create: async (qid: string, p: Record<string, unknown>) => {
      db.termCreates += 1; if (db.termCreates > db.failTermCreatesAfter) { db.calls.push('termCreate:FAIL'); throw new Error('terms create failed') }
      hit('termCreate'); const row: TermRow = { id: `t${++db.seq}`, quotationId: qid, description: (p.description as string) ?? null, section: p.section as string, sortOrder: (p.sortOrder as number) ?? 0, isSelected: (p.isSelected as boolean) ?? true, isEditable: (p.isEditable as boolean) ?? false, isRemovable: (p.isRemovable as boolean) ?? false, selectionGroup: (p.selectionGroup as string) ?? null, conditionRule: p.conditionRule ?? null }
      db.terms.push(row); return row
    },
    update: async (_q: string, id: string, p: Record<string, unknown>) => { hit('termUpdate'); Object.assign(db.terms.find((t) => t.id === id)!, p); return {} },
    remove: async (_q: string, id: string) => { hit('termDelete'); db.terms = db.terms.filter((t) => t.id !== id) },
  },
  quotationWarrantiesApi: {
    list: async (qid: string) => { hit('warrantiesList'); return db.warranties.filter((w) => w.quotationId === qid).map((w) => ({ ...w })) },
    create: async (qid: string, p: Record<string, unknown>) => { hit('warrantyCreate'); const r: WRow = { id: `w${++db.seq}`, quotationId: qid, description: (p.description as string) ?? null, sortOrder: (p.sortOrder as number) ?? 0 }; db.warranties.push(r); return r },
    update: async (_q: string, id: string, p: Record<string, unknown>) => { hit('warrantyUpdate'); Object.assign(db.warranties.find((w) => w.id === id)!, p); return {} },
    remove: async (_q: string, id: string) => { hit('warrantyDelete'); db.warranties = db.warranties.filter((w) => w.id !== id) },
  },
  quotationObjectsApi: {
    list: async (qid: string) => { hit('objectsList'); return db.objects.filter((o) => o.quotationId === qid).map((o) => ({ ...o })) },
    create: async (qid: string, p: { objectType: string; data: Record<string, unknown> }) => { hit('objectCreate'); const r: ORow = { id: `o${++db.seq}`, quotationId: qid, objectType: p.objectType, data: p.data, deletedAt: null }; db.objects.push(r); return r },
    update: async (_q: string, id: string, p: { data: Record<string, unknown> }) => { hit('objectUpdate'); db.objects.find((o) => o.id === id)!.data = p.data; return {} },
    remove: async (_q: string, id: string) => { hit('objectDelete'); db.objects = db.objects.filter((o) => o.id !== id) },
  },
}))
vi.mock('@/lib/api/hm', () => ({
  fetchHmQuotation: async (qid: string) => { hit('hmGet'); const h = db.hm.get(qid); if (!h) throw notFound(); return JSON.parse(JSON.stringify(h)) },
  createHmQuotation: async (qid: string, p: Record<string, unknown>) => {
    hit('hmCreate'); if (db.hm.has(qid)) throw new Error('H&M quotation detail already exists')
    db.hm.set(qid, buildHm(qid, p, null)); return {}
  },
  updateHmQuotation: async (qid: string, p: Record<string, unknown>) => { hit('hmUpdate'); db.hm.set(qid, buildHm(qid, p, db.hm.get(qid)!)); return {} },
}))
function buildHm(qid: string, p: Record<string, unknown>, prev: Record<string, unknown> | null) {
  const ids = (xs: unknown) => (xs as string[]).map((id, i) => ({ sortOrder: i, id, name: names[id] ?? id }))
  const pq = (prev?.quotation ?? { adjusters: [], surveyors: [] }) as { adjusters: unknown[]; surveyors: unknown[] }
  return {
    id: 'h', quotationId: qid, vesselType: (p.vesselType ?? prev?.vesselType ?? null), tradingWarranty: (p.tradingWarranty ?? prev?.tradingWarranty ?? null),
    premiumPaymentEnabled: (p.premiumPaymentEnabled ?? prev?.premiumPaymentEnabled ?? true), brokerageEnabled: (p.brokerageEnabled ?? prev?.brokerageEnabled ?? true),
    installments: p.installments ? (p.installments as { installmentNo: number; percentage: number; dueAfterDays: number }[]).map((i) => ({ id: `i${i.installmentNo}`, installmentNo: i.installmentNo, percentage: dec(i.percentage, 2), dueAfterDays: i.dueAfterDays, deletedAt: null })) : (prev?.installments ?? []),
    quotation: {
      adjusters: p.adjusterIds ? ids(p.adjusterIds).map((x) => ({ adjusterId: x.id, sortOrder: x.sortOrder, adjuster: { id: x.id, name: x.name } })) : pq.adjusters,
      surveyors: p.surveyorIds ? ids(p.surveyorIds).map((x) => ({ surveyorId: x.id, sortOrder: x.sortOrder, surveyor: { id: x.id, name: x.name } })) : pq.surveyors,
    },
  }
}

import { emptyHmContext, type HmContextBridge } from '../context'
import { createBlankHmData } from '../fixtures'
import { HmPartialSaveError, HmTemplateRepository } from '../repository'
import type { HmFormData } from '../types'

const loadedEvents: unknown[] = []
const bridge: HmContextBridge = { get: () => ({ ...emptyHmContext(), clientId: 'cl1', insuranceTypeId: 'it-hm' }), loaded: (i) => { loadedEvents.push(i) } }
const data = (): HmFormData => ({
  ...createBlankHmData(), insured: 'PT Alpha', sumInsured: '1000000', rate: '0.35', mainClause: 'HM_MAIN_289', periodText: '12 months', tradingWarranty: 'Indonesian waters',
  vessel: { vesselId: 'v1', name: 'TB. A', type: 'Tug Boat', vesselClass: 'BKI', grossTonnage: '245', flag: 'ID', yearOfBuild: '2014', construction: 'Steel' },
  adjusters: [{ id: 'a1', name: names.a1 }, { id: 'a2', name: names.a2 }], surveyors: [{ id: 's1', name: names.s1 }],
})
const save = (repo: HmTemplateRepository, d = data(), id?: string) => repo.saveQuotation({ id, templateId: 'hm-qs-280', templateVersion: '1.0.0', data: d })

beforeEach(() => { reset(); loadedEvents.length = 0 })

describe('create', () => {
  it('base → H&M detail → clauses → warranties → vessel, then returns what is really stored', async () => {
    const repo = new HmTemplateRepository(bridge)
    const rec = await save(repo)
    const order = ['createQuotation', 'hmCreate', 'termCreate', 'warrantyCreate', 'objectCreate'].map((c) => db.calls.indexOf(c))
    expect(order.every((i) => i >= 0)).toBe(true); expect([...order].sort((a, b) => a - b)).toEqual(order)
    expect(db.quotations.get(rec.id)).toMatchObject({ insuranceTypeId: 'it-hm', clientId: 'cl1', rate: '0.0035', sumInsured: '1000000.00', brokerage: '0.1500' })
    expect(db.hm.get(rec.id)).toMatchObject({ vesselType: 'Tug Boat', tradingWarranty: 'Indonesian waters', premiumPaymentEnabled: true, brokerageEnabled: true })
    expect(db.terms.filter((t) => t.section === 'TERMS_CONDITIONS' && t.selectionGroup === 'HM_INSTITUTE_TIME_CLAUSE')).toHaveLength(1)
    expect(db.terms.filter((t) => t.section === 'ADJUSTER_SURVEYOR')).toHaveLength(2)
    expect(db.terms).toHaveLength(1 + 16 + 2); expect(db.warranties).toHaveLength(2); expect(db.objects).toHaveLength(1)
    expect(rec.data).toMatchObject({ rate: '0.35', mainClause: 'HM_MAIN_289', sumInsured: '1000000', brokerage: '15.00', premiumPaymentEnabled: true })
    expect(rec.data.vessel).toMatchObject({ name: 'TB. A', grossTonnage: '245' }); expect(rec.data.adjusters.map((a) => a.id)).toEqual(['a1', 'a2'])
    expect(rec.data.clauses.every((c) => c.termId)).toBe(true); expect(rec.data.warranties.every((w) => w.rowId)).toBe(true)
    expect(repo.persistence).toBe('backend')
  })
  it('validates BEFORE any request; refuses without the HM insurance type or a client', async () => {
    const repo = new HmTemplateRepository(bridge)
    await expect(save(repo, { ...data(), rate: '150' })).rejects.toThrow(/100%/)
    await expect(save(repo, { ...data(), installments: data().installments.slice(0, 3) })).rejects.toThrow(/exactly 4/)
    expect(db.calls).toEqual([])
    await expect(save(new HmTemplateRepository({ ...bridge, get: () => ({ ...emptyHmContext(), clientId: 'cl1', insuranceTypeId: null }) }))).rejects.toThrow(/HM/)
    await expect(save(new HmTemplateRepository({ ...bridge, get: () => ({ ...emptyHmContext(), insuranceTypeId: 'x' }) }))).rejects.toThrow(/client/i)
    expect(db.calls).toEqual([])
  })
  it('double submit while saving shares ONE request', async () => {
    const repo = new HmTemplateRepository(bridge)
    const [a, b] = await Promise.all([save(repo), save(repo)])
    expect(a.id).toBe(b.id); expect(db.quotations.size).toBe(1); expect(db.calls.filter((c) => c === 'createQuotation')).toHaveLength(1)
  })
})

describe('partial failure and retry', () => {
  it('H&M step fails → id kept → retry resumes the SAME quotation (no second base)', async () => {
    const repo = new HmTemplateRepository(bridge)
    db.fail.add('hmCreate')
    const err = await save(repo).catch((e) => e)
    expect(err).toBeInstanceOf(HmPartialSaveError); expect(err.message).toMatch(/was saved, but the H&M details could not be saved/); expect(err.message).toMatch(/not create another/)
    const rec = await save(repo)
    expect(db.quotations.size).toBe(1); expect(rec.id).toBe(err.quotationId); expect(db.hm.size).toBe(1); expect(db.terms.length).toBe(19)
  })
  it('clause sync fails half-way → warranties and vessel still saved → retry completes with every row exactly once', async () => {
    const repo = new HmTemplateRepository(bridge)
    db.failTermCreatesAfter = 5
    const err = await save(repo).catch((e) => e)
    expect(err).toBeInstanceOf(HmPartialSaveError); expect(err.message).toMatch(/clauses:/)
    expect(db.warranties).toHaveLength(2); expect(db.objects).toHaveLength(1)
    db.failTermCreatesAfter = Infinity
    await save(repo)
    expect(db.terms).toHaveLength(19); expect(db.warranties).toHaveLength(2); expect(db.objects).toHaveLength(1); expect(db.quotations.size).toBe(1)
    const ids = db.terms.map((t) => JSON.stringify(t.conditionRule)); expect(new Set(ids).size).toBe(ids.length)
  })
  it('warranty step failure is reported and retry creates nothing twice', async () => {
    const repo = new HmTemplateRepository(bridge)
    db.fail.add('warrantyCreate')
    await expect(save(repo)).rejects.toThrow(/warranties:/)
    await save(repo)
    expect(db.warranties).toHaveLength(2)
  })
  it('“New blank” (discardProgress) starts a genuinely new quotation; a failed update of a saved one is a plain error', async () => {
    const repo = new HmTemplateRepository(bridge)
    db.fail.add('hmCreate'); await save(repo).catch(() => {})
    repo.discardProgress(); const rec = await save(repo)
    expect(db.quotations.size).toBe(2)
    db.fail.add('updateQuotation')
    await expect(save(repo, { ...rec.data, insured: 'Changed' }, rec.id)).rejects.toThrow('updateQuotation failed')
  })
})

describe('reopen and update', () => {
  it('reopen restores everything that was saved; reopen → save without changes issues no writes', async () => {
    const created = await save(new HmTemplateRepository(bridge))
    const repo = new HmTemplateRepository(bridge)
    const opened = await repo.getQuotation(created.id)
    expect(opened?.data).toEqual(created.data)
    expect(loadedEvents.at(-1)).toMatchObject({ quotationId: created.id, clientId: 'cl1' })
    db.calls.length = 0
    await save(repo, opened!.data, created.id)
    expect(db.calls.filter((c) => /Create$|Update$|Delete$|createQuotation|updateQuotation/.test(c))).toEqual([])
  })
  it('update keeps ids: clauses deselected/edited/added, warranties edited/reordered/removed/added, vessel updated, installments & flags changed', async () => {
    const repo = new HmTemplateRepository(bridge)
    const created = await save(repo)
    const termIds = db.terms.map((t) => t.id); const surveyorTermId = db.terms.find((t) => (t.conditionRule as { kind?: string }).kind === 'SURVEYOR')!.id; const warrantyIds = db.warranties.map((w) => w.id)
    const edited: HmFormData = {
      ...created.data, rate: '0.40', mainClause: 'HM_MAIN_280', brokerageEnabled: false,
      clauses: [...created.data.clauses.map((c, i) => (i === 2 ? { ...c, selected: false } : i === 1 ? { ...c, text: 'Payment On Account Clause (edited).' } : c)), { key: 'custom-new-1', catalogId: null, text: 'Special clause', selected: true }],
      warranties: [created.data.warranties[1], created.data.warranties[0], ...created.data.warranties.slice(2).filter((w) => w.kind !== 'SURVEYOR'), { key: 'custom-w-new-1', catalogId: null, kind: 'text', text: 'Warranted trading limits.', intro: '', closing: '' }],
      surveyors: [], vessel: { ...created.data.vessel, flag: 'Singapore' },
      installments: created.data.installments.map((r, i) => (i < 2 ? { ...r, percentage: '30' } : { ...r, percentage: '20' })),
    }
    const rec = await save(repo, edited, created.id)
    expect(db.quotations.get(created.id)).toMatchObject({ rate: '0.0040', brokerage: '0.1500' }) // hiding brokerage never touches the stored %
    expect(db.hm.get(created.id)).toMatchObject({ brokerageEnabled: false }); expect((db.hm.get(created.id)!.installments as { percentage: string }[]).map((i) => i.percentage)).toEqual(['30.00', '30.00', '20.00', '20.00'])
    expect(termIds.filter((id) => id !== surveyorTermId).every((id) => db.terms.some((t) => t.id === id))).toBe(true) // every other row keeps its id
    expect(db.terms.some((t) => t.id === surveyorTermId)).toBe(false)
    expect(db.terms.filter((t) => t.selectionGroup === 'HM_INSTITUTE_TIME_CLAUSE')).toHaveLength(1)
    expect(db.terms.find((t) => t.selectionGroup === 'HM_INSTITUTE_TIME_CLAUSE')?.conditionRule).toMatchObject({ catalogId: 'HM_MAIN_280' })
    expect(db.terms.find((t) => t.id === termIds[3])?.isSelected).toBe(false)                  // clause index 2 → row index 3 (main row first)
    expect(db.terms.filter((t) => t.section === 'ADJUSTER_SURVEYOR')).toHaveLength(1)           // surveyor clause removed
    expect((db.hm.get(created.id)!.quotation as { surveyors: unknown[] }).surveyors).toHaveLength(0) // removing the clause clears its firm list
    expect([...db.warranties].sort((a, b) => a.sortOrder - b.sortOrder).map((w) => w.description)).toEqual(['Warranted availability of valid documents/certificates at the time of accident.', 'Warranted vessel classed and class maintained.', 'Warranted trading limits.'])
    expect(warrantyIds.every((id) => db.warranties.some((w) => w.id === id))).toBe(true)
    expect(db.objects[0].data).toMatchObject({ flag: 'Singapore' }); expect(db.objects).toHaveLength(1)
    expect(rec.data.clauses[16]).toMatchObject({ text: 'Special clause', catalogId: null }); expect(db.calls.filter((c) => c === 'createQuotation')).toHaveLength(1)
  })
  it('clearing the vessel soft-deletes the vessel object', async () => {
    const repo = new HmTemplateRepository(bridge); const created = await save(repo)
    await save(repo, { ...created.data, vessel: createBlankHmData().vessel }, created.id)
    expect(db.objects).toHaveLength(0)
  })
  it('unknown quotation, or one without H&M detail, → null; template version pinning; only H&M quotations are listed', async () => {
    const repo = new HmTemplateRepository(bridge)
    expect(await repo.getQuotation('nope')).toBeNull()
    db.quotations.set('qx', { id: 'qx', quotationNumber: 'X', clientId: 'c', insuranceTypeId: 'i', status: 'DRAFT' }); expect(await repo.getQuotation('qx')).toBeNull()
    expect(await repo.getTemplate('hm-qs-280', '1.0.0')).toBeTruthy(); expect(await repo.getTemplate('hm-qs-280', '0.0.1')).toBeNull()
    await save(repo); db.quotations.set('other', { id: 'other', quotationNumber: 'O', status: 'DRAFT', createdAt: '', updatedAt: '' })
    expect((await repo.listQuotations()).map((q) => q.id)).toEqual(['q1'])
  })
})
