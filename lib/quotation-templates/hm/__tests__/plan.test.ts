import { describe, expect, it } from 'vitest'
import { HM_ADDITIONAL_CLAUSES } from '../clauses'
import { HM_MAIN_GROUP, HM_SRC, joinFirmText, planHmTerms, planHmWarranties, readAdditionalClauses, readMainClause, readWarranties, splitFirmText, type TermLike, type TermOp, type WarrantyLike, type WarrantyOp } from '../plan'
import { defaultWarrantyItems } from '../fixtures'
import type { HmWarrantyItem } from '../types'
import { termRows, warrantyRows } from './fixtures'

let n = 0
const row = (over: Partial<TermLike> & { id?: string }): TermLike => ({ id: over.id ?? `t${++n}`, description: null, sortOrder: 0, isSelected: true, isEditable: true, isRemovable: true, conditionRule: null, ...over })
function applyTerms(rows: TermLike[], ops: TermOp[]): TermLike[] {
  let out = [...rows]
  for (const op of ops) {
    if (op.kind === 'create') out.push(row({ description: op.payload.description ?? null, sortOrder: op.payload.sortOrder ?? 0, isSelected: op.payload.isSelected ?? true, isEditable: op.payload.isEditable, isRemovable: op.payload.isRemovable, conditionRule: op.payload.conditionRule ?? null }))
    else if (op.kind === 'update') out = out.map((r) => (r.id === op.id ? ({ ...r, ...op.payload } as TermLike) : r))
    else out = out.filter((r) => r.id !== op.id)
  }
  return out
}
function applyW(rows: WarrantyLike[], ops: WarrantyOp[]): WarrantyLike[] {
  let out = [...rows]
  for (const op of ops) {
    if (op.kind === 'create') out.push({ id: `w${++n}`, description: op.payload.description ?? null, sortOrder: op.payload.sortOrder ?? 0 })
    else if (op.kind === 'update') out = out.map((r) => (r.id === op.id ? ({ ...r, ...op.payload } as WarrantyLike) : r))
    else out = out.filter((r) => r.id !== op.id)
  }
  return out
}
const input = (mainClause: string, rows: TermLike[] | null, warranties = defaultWarrantyItems()) => ({ mainClause, clauses: readAdditionalClauses(rows), warranties })

describe('main Institute Time Clause — single selection', () => {
  it('creates exactly one row for the chosen clause, in the pick-one group, with the rule', () => {
    const ops = planHmTerms({ ...input('HM_MAIN_280', null), clauses: [] }, [])
    expect(ops.filter((o) => o.kind === 'create' && o.payload.selectionGroup === HM_MAIN_GROUP)).toHaveLength(1)
    const c = ops.find((o) => o.kind === 'create' && o.payload.selectionGroup === HM_MAIN_GROUP) as Extract<TermOp, { kind: 'create' }>
    expect(c.payload).toMatchObject({ section: 'TERMS_CONDITIONS', isSelected: true, isEditable: false, isRemovable: false, conditionRule: { source: HM_SRC.main, catalogId: 'HM_MAIN_280' } })
    expect(c.payload.description).toContain('(Cl. 280)')
  })
  it('switching the choice UPDATES the same row (id preserved); never two selected rows', () => {
    let rows = applyTerms([], planHmTerms({ ...input('HM_MAIN_280', null), clauses: [] }, []))
    expect(readMainClause(rows)).toBe('HM_MAIN_280')
    const ops = planHmTerms({ ...input('HM_MAIN_289', rows), clauses: [] }, rows)
    expect(ops).toHaveLength(1); expect(ops[0]).toMatchObject({ kind: 'update', payload: { conditionRule: { catalogId: 'HM_MAIN_289' } } })
    rows = applyTerms(rows, ops)
    expect(rows.filter((r) => (r.conditionRule as { source: string }).source === HM_SRC.main)).toHaveLength(1)
    expect(readMainClause(rows)).toBe('HM_MAIN_289')
    expect(planHmTerms({ ...input('HM_MAIN_289', rows), clauses: [] }, rows)).toEqual([]) // idempotent
  })
  it('clearing the choice removes the row; reading with no row gives ""', () => {
    const rows = applyTerms([], planHmTerms({ ...input('HM_MAIN_284', null), clauses: [] }, []))
    const ops = planHmTerms({ ...input('', rows), clauses: [] }, rows)
    expect(ops).toEqual([{ kind: 'delete', id: rows[0].id }])
    expect(readMainClause([])).toBe('')
  })
  it('duplicate main rows are cleaned up to one', () => {
    const mk = (id: string) => row({ id, description: 'x', conditionRule: { source: HM_SRC.main, catalogId: 'HM_MAIN_284' } })
    const ops = planHmTerms({ ...input('HM_MAIN_284', null), clauses: [] }, [mk('a'), mk('b')])
    expect(ops.filter((o) => o.kind === 'delete')).toEqual([{ kind: 'delete', id: 'b' }])
  })
})

describe('additional perils clauses synchronisation', () => {
  const warrantiesNone: HmWarrantyItem[] = []
  it('new quotation: each selected clause created exactly once; re-planning against the result yields nothing', () => {
    const ops = planHmTerms({ mainClause: '', clauses: readAdditionalClauses(null), warranties: warrantiesNone }, [])
    expect(ops).toHaveLength(16)
    const rows = applyTerms([], ops)
    expect(planHmTerms({ mainClause: '', clauses: readAdditionalClauses(rows), warranties: warrantiesNone }, rows)).toEqual([])
    expect(planHmTerms({ mainClause: '', clauses: readAdditionalClauses(null), warranties: warrantiesNone }, rows)).toEqual([]) // stale form (no term ids) after a retry
  })
  it('deselect keeps the row with isSelected false; reselect flips it back; edited wording lives on the row only', () => {
    let rows = applyTerms([], planHmTerms({ mainClause: '', clauses: readAdditionalClauses(null), warranties: warrantiesNone }, []))
    let clauses = readAdditionalClauses(rows).map((c, i) => (i === 3 ? { ...c, selected: false } : i === 1 ? { ...c, text: 'Payment On Account Clause (edited).' } : c))
    const ops = planHmTerms({ mainClause: '', clauses, warranties: warrantiesNone }, rows)
    expect(ops).toHaveLength(2)
    rows = applyTerms(rows, ops)
    clauses = readAdditionalClauses(rows)
    expect(clauses[3]).toMatchObject({ selected: false, termId: expect.any(String) }); expect(clauses[1].text).toBe('Payment On Account Clause (edited).')
    expect(HM_ADDITIONAL_CLAUSES[1].label).toBe('Payment On Account Clause (Must be recommended by adjuster).') // catalog untouched
  })
  it('custom clauses are created once and soft-deleted when removed; foreign rows are never touched', () => {
    let rows = applyTerms([row({ id: 'foreign', conditionRule: null, description: 'other UI' })], planHmTerms({ mainClause: '', clauses: readAdditionalClauses(null), warranties: warrantiesNone }, []))
    const withCustom = [...readAdditionalClauses(rows), { key: 'custom-new-1', catalogId: null, text: 'Special clause', selected: true }]
    let ops = planHmTerms({ mainClause: '', clauses: withCustom, warranties: warrantiesNone }, rows)
    expect(ops).toHaveLength(1); expect(ops[0]).toMatchObject({ kind: 'create', payload: { description: 'Special clause', conditionRule: { source: HM_SRC.add, catalogId: null } } })
    rows = applyTerms(rows, ops)
    ops = planHmTerms({ mainClause: '', clauses: readAdditionalClauses(rows).slice(0, 16), warranties: warrantiesNone }, rows)
    expect(ops).toHaveLength(1); expect(ops[0].kind).toBe('delete')
    expect(JSON.stringify(ops)).not.toContain('foreign')
  })
  it('unselected-and-never-saved catalog clauses create nothing; stale term id recreates', () => {
    expect(planHmTerms({ mainClause: '', clauses: readAdditionalClauses(null).map((c) => ({ ...c, selected: false })), warranties: warrantiesNone }, [])).toEqual([])
    expect(planHmTerms({ mainClause: '', clauses: [{ ...readAdditionalClauses(null)[0], termId: 'gone' }], warranties: warrantiesNone }, [])[0].kind).toBe('create')
  })
  it('reads saved rows: catalog order, selection, edited wording, custom clauses last', () => {
    const items = readAdditionalClauses(termRows())
    expect(items).toHaveLength(17)
    expect(items[1].text).toBe('Payment On Account Clause (amended for this vessel).')
    expect(items[2]).toMatchObject({ selected: false, catalogId: 'HM_ADD_03' })
    expect(items[16]).toMatchObject({ catalogId: null, text: 'Special towage clause.', selected: true })
    expect(items.map((i) => i.text)).not.toContain('Unrelated term created elsewhere')
  })
})

describe('warranties synchronisation', () => {
  it('new quotation: plain warranties → warranty rows, firm clauses → ADJUSTER_SURVEYOR term rows, sharing one order index', () => {
    const w = defaultWarrantyItems()
    const wOps = planHmWarranties(w, []); const tOps = planHmTerms({ mainClause: '', clauses: [], warranties: w }, [])
    expect(wOps.map((o) => o.kind === 'create' && [o.payload.description, o.payload.sortOrder])).toEqual([['Warranted vessel classed and class maintained.', 0], ['Warranted availability of valid documents/certificates at the time of accident.', 1]])
    expect(tOps).toHaveLength(2)
    expect(tOps[0]).toMatchObject({ kind: 'create', payload: { section: 'ADJUSTER_SURVEYOR', sortOrder: 2, conditionRule: { source: HM_SRC.firm, kind: 'ADJUSTER' } } })
    expect(tOps[1]).toMatchObject({ kind: 'create', payload: { section: 'ADJUSTER_SURVEYOR', sortOrder: 3, conditionRule: { source: HM_SRC.firm, kind: 'SURVEYOR' } } })
  })
  it('is idempotent and retry-safe: a form that never learned the new row ids creates no duplicates', () => {
    const w = defaultWarrantyItems()
    const rows = applyW([], planHmWarranties(w, []))
    expect(planHmWarranties(w, rows)).toEqual([])                       // same text → paired, no duplicate
    const terms = applyTerms([], planHmTerms({ mainClause: '', clauses: [], warranties: w }, []))
    expect(planHmTerms({ mainClause: '', clauses: [], warranties: w }, terms)).toEqual([])
  })
  it('edit → update; remove → delete; add custom → create; reorder → sortOrder updates only', () => {
    const rows = warrantyRows(); const read = readWarranties(rows, termRows())
    const edited = read.map((w) => (w.rowId === 'w1' ? { ...w, text: 'Warranted vessel classed with BKI.' } : w))
    expect(planHmWarranties(edited, rows)).toEqual([{ kind: 'update', key: expect.any(String), id: 'w1', payload: { description: 'Warranted vessel classed with BKI.' } }])
    const removed = read.filter((w) => w.rowId !== 'w2')
    expect(planHmWarranties(removed, rows).filter((o) => o.kind === 'delete')).toEqual([{ kind: 'delete', id: 'w2' }])
    const added = [...read, { key: 'custom-w-new-1', catalogId: null, kind: 'text' as const, text: 'Warranted trading limits.', intro: '', closing: '' }]
    expect(planHmWarranties(added, rows).filter((o) => o.kind === 'create')).toHaveLength(1)
    const swapped = [read[1], read[0], ...read.slice(2)]
    const ops = planHmWarranties(swapped, rows)
    expect(ops.every((o) => o.kind === 'update' && Object.keys(o.payload).join() === 'sortOrder')).toBe(true)
  })
  it('removing a firm clause soft-deletes its term row; editing its wording updates the same row', () => {
    const terms = termRows(); const read = readWarranties(warrantyRows(), terms)
    const adj = read.find((w) => w.kind === 'ADJUSTER') as HmWarrantyItem
    expect(adj).toMatchObject({ rowId: 'tadj', intro: 'Edited adjuster intro.', closing: 'Edited closing.' })
    expect(planHmTerms({ mainClause: readMainClause(terms), clauses: readAdditionalClauses(terms), warranties: read.filter((w) => w.kind !== 'ADJUSTER') }, terms).filter((o) => o.kind === 'delete')).toEqual([{ kind: 'delete', id: 'tadj' }])
    const ops = planHmTerms({ mainClause: readMainClause(terms), clauses: readAdditionalClauses(terms), warranties: read.map((w) => (w.kind === 'ADJUSTER' ? { ...w, intro: 'New intro' } : w)) }, terms)
    expect(ops).toEqual([{ kind: 'update', key: 'HM_WAR_ADJ', id: 'tadj', payload: { description: 'New intro\nEdited closing.' } }])
  })
  it('reads saved rows in saved order (plain + firm merged), matching catalog entries by exact wording', () => {
    const read = readWarranties(warrantyRows(), termRows())
    expect(read.map((w) => [w.kind, w.catalogId])).toEqual([['text', 'HM_WAR_01'], ['text', null], ['text', 'HM_WAR_02'], ['ADJUSTER', 'HM_WAR_ADJ']])
    expect(read[1].text).toBe('Warranted crew certified for the trade.')
  })
  it('firm wording never contains a newline that would corrupt the stored "intro\\nclosing"', () => {
    expect(joinFirmText('a\nb', ' c\n\nd ')).toBe('a b\nc d')
    expect(splitFirmText('intro\nclosing')).toEqual({ intro: 'intro', closing: 'closing' })
  })
})
