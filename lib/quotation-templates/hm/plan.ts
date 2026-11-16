// FILE: lib/quotation-templates/hm/plan.ts
// Pure read/plan logic for everything H&M keeps in QuotationTerm and QuotationWarranty rows (no network; unit-tested).
//
// Verified backend behaviour (quotation-terms / quotation-warranties controllers + services):
//   terms:      GET/POST/PATCH/DELETE /quotations/:id/terms[/:id]      — DELETE is a soft delete; fields description,
//               section ('TERMS_CONDITIONS' | 'ADJUSTER_SURVEYOR'), sortOrder, isSelected, isEditable, isRemovable,
//               selectionGroup, conditionRule (schema-less JSON), termsConditionId
//   warranties: GET/POST/PATCH/DELETE /quotations/:id/warranties[/:id] — only description, sortOrder, warrantyId
// The backend seeds no clause / warranty catalog, so no termsConditionId / warrantyId is ever sent.
//
// What lives where:
//   • Institute Time Clause (pick one)  → ONE term row, selectionGroup HM_INSTITUTE_TIME_CLAUSE   (rule source hm-main-clause)
//   • Additional perils clauses         → one term row per official/custom clause                 (rule source hm-additional-clause)
//   • Nominated Adjuster / Surveyor     → one term row each, section ADJUSTER_SURVEYOR, wording   (rule source hm-firm-clause)
//                                          firm list = HmQuotation.adjusterIds / surveyorIds
//   • Plain warranties                  → QuotationWarranty rows
// Warranty order is the shared index stored as sortOrder on BOTH the warranty rows and the firm-clause term rows.
// Rows without our rule (e.g. created elsewhere) are never touched.

import { findAdditionalClause, findFirmClause, findMainClause } from './clauseLookup'
import { HM_ADDITIONAL_CLAUSES, HM_FIRM_CLAUSES, HM_MAIN_CLAUSES, HM_TEXT_WARRANTIES } from './clauses'
import type { HmClauseItem, HmFirmKind, HmWarrantyItem } from './types'
import type { CreateQuotationTermPayload, CreateQuotationWarrantyPayload, QuotationTerm, QuotationWarranty, UpdateQuotationTermPayload, UpdateQuotationWarrantyPayload } from '@/types/quotation'

export const HM_MAIN_GROUP = 'HM_INSTITUTE_TIME_CLAUSE'
export const HM_SRC = { main: 'hm-main-clause', add: 'hm-additional-clause', firm: 'hm-firm-clause' } as const
type Src = (typeof HM_SRC)[keyof typeof HM_SRC]

export interface HmRule { source: Src; catalogId?: string | null; kind?: HmFirmKind }
export function readRule(rule: unknown): HmRule | null {
  if (!rule || typeof rule !== 'object') return null
  const r = rule as Record<string, unknown>
  if (r.source !== HM_SRC.main && r.source !== HM_SRC.add && r.source !== HM_SRC.firm) return null
  return { source: r.source, catalogId: typeof r.catalogId === 'string' ? r.catalogId : null, kind: r.kind === 'ADJUSTER' || r.kind === 'SURVEYOR' ? r.kind : undefined }
}

export type TermLike = Pick<QuotationTerm, 'id' | 'description' | 'sortOrder' | 'isSelected' | 'isEditable' | 'isRemovable' | 'conditionRule'>
export type WarrantyLike = Pick<QuotationWarranty, 'id' | 'description' | 'sortOrder'>

const bySort = <T extends { id: string; sortOrder: number }>(a: T, b: T) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)
const managed = (terms: readonly TermLike[], src: Src) => terms.filter((t) => readRule(t.conditionRule)?.source === src).sort(bySort)

// ───────────────────────── read (backend rows → editor state) ─────────────────────────

export function readMainClause(terms: readonly TermLike[]): string {
  for (const row of managed(terms, HM_SRC.main)) {
    const id = readRule(row.conditionRule)?.catalogId
    if (row.isSelected && findMainClause(id)) return id as string
  }
  return ''
}

/** `terms === null` → a brand-new quotation (official list, all selected). */
export function readAdditionalClauses(terms: readonly TermLike[] | null): HmClauseItem[] {
  if (terms === null) return HM_ADDITIONAL_CLAUSES.map((c) => ({ key: c.id, catalogId: c.id, text: c.label, selected: true }))
  const rows = managed(terms, HM_SRC.add)
  const byCatalog = new Map<string, TermLike>(); const customs: TermLike[] = []
  for (const row of rows) {
    const id = readRule(row.conditionRule)?.catalogId
    if (id && findAdditionalClause(id)) { if (!byCatalog.has(id)) byCatalog.set(id, row) } else customs.push(row)
  }
  const items: HmClauseItem[] = HM_ADDITIONAL_CLAUSES.map((c) => {
    const row = byCatalog.get(c.id)
    return row ? { key: c.id, catalogId: c.id, text: row.description?.trim() ? row.description : c.label, selected: row.isSelected, termId: row.id } : { key: c.id, catalogId: c.id, text: c.label, selected: false }
  })
  for (const row of customs) items.push({ key: `custom-${row.id}`, catalogId: null, text: row.description ?? '', selected: row.isSelected, termId: row.id })
  return items
}

export const splitFirmText = (d: string | null): { intro: string; closing: string } => {
  const s = d ?? ''; const i = s.indexOf('\n')
  return i < 0 ? { intro: s, closing: '' } : { intro: s.slice(0, i), closing: s.slice(i + 1) }
}
export const joinFirmText = (intro: string, closing: string) => `${intro.replace(/\s*\n+\s*/g, ' ').trim()}\n${closing.replace(/\s*\n+\s*/g, ' ').trim()}`

export function readWarranties(rows: readonly WarrantyLike[], terms: readonly TermLike[]): HmWarrantyItem[] {
  const used = new Set<string>()
  const merged: Array<{ sortOrder: number; order: number; item: HmWarrantyItem }> = []
  for (const w of [...rows].sort(bySort)) {
    const text = w.description ?? ''
    const cat = HM_TEXT_WARRANTIES.find((c) => c.label === text.trim() && !used.has(c.id))
    if (cat) used.add(cat.id)
    merged.push({ sortOrder: w.sortOrder, order: 0, item: { key: cat?.id ?? `custom-w-${w.id}`, catalogId: cat?.id ?? null, kind: 'text', text, intro: '', closing: '', rowId: w.id } })
  }
  for (const t of managed(terms, HM_SRC.firm)) {
    const kind = readRule(t.conditionRule)?.kind; const cat = HM_FIRM_CLAUSES.find((f) => f.kind === kind)
    if (!kind || !cat || used.has(cat.id)) continue
    used.add(cat.id)
    const { intro, closing } = splitFirmText(t.description)
    merged.push({ sortOrder: t.sortOrder, order: 1, item: { key: cat.id, catalogId: cat.id, kind, text: '', intro: intro || cat.intro, closing: t.description === null ? cat.closing : closing, rowId: t.id } })
  }
  return merged.sort((a, b) => a.sortOrder - b.sortOrder || a.order - b.order).map((m) => m.item)
}

// ───────────────────────── plan (editor state → minimal backend operations) ─────────────────────────

export type TermOp =
  | { kind: 'create'; key: string; payload: CreateQuotationTermPayload }
  | { kind: 'update'; key: string; id: string; payload: UpdateQuotationTermPayload }
  | { kind: 'delete'; id: string }
export type WarrantyOp =
  | { kind: 'create'; key: string; payload: CreateQuotationWarrantyPayload }
  | { kind: 'update'; key: string; id: string; payload: UpdateQuotationWarrantyPayload }
  | { kind: 'delete'; id: string }

export interface HmTermsInput { mainClause: string; clauses: readonly HmClauseItem[]; warranties: readonly HmWarrantyItem[] }

export function planHmTerms(input: HmTermsInput, existing: readonly TermLike[]): TermOp[] {
  return [...planMain(input.mainClause, existing), ...planAdditional(input.clauses, existing), ...planFirm(input.warranties, existing)]
}

function planMain(chosen: string, existing: readonly TermLike[]): TermOp[] {
  const rows = managed(existing, HM_SRC.main)
  const entry = findMainClause(chosen)
  if (!entry) return rows.map((r) => ({ kind: 'delete', id: r.id }))
  const rule = { source: HM_SRC.main, catalogId: entry.id }
  const [keep, ...extra] = rows
  const ops: TermOp[] = []
  if (!keep) ops.push({ kind: 'create', key: entry.id, payload: { description: entry.label, section: 'TERMS_CONDITIONS', sortOrder: 0, isSelected: true, isEditable: false, isRemovable: false, selectionGroup: HM_MAIN_GROUP, conditionRule: rule } })
  else {
    const patch: UpdateQuotationTermPayload = {}
    // the wording is rewritten only when the CHOICE changes (or is missing) — an unchanged choice is never touched
    if (readRule(keep.conditionRule)?.catalogId !== entry.id) { patch.conditionRule = rule; patch.description = entry.label }
    else if (!(keep.description ?? '').trim()) patch.description = entry.label
    if (!keep.isSelected) patch.isSelected = true
    if (Object.keys(patch).length) ops.push({ kind: 'update', key: entry.id, id: keep.id, payload: patch })
  }
  for (const r of extra) ops.push({ kind: 'delete', id: r.id })
  return ops
}

function planAdditional(items: readonly HmClauseItem[], existing: readonly TermLike[]): TermOp[] {
  const rows = managed(existing, HM_SRC.add)
  const byId = new Map(rows.map((t) => [t.id, t]))
  const byCatalog = new Map<string, TermLike>()
  for (const row of rows) { const id = readRule(row.conditionRule)?.catalogId; if (id && !byCatalog.has(id)) byCatalog.set(id, row) }
  const consumed = new Set<string>(); const ops: TermOp[] = []
  items.forEach((item, index) => {
    let row = item.termId ? byId.get(item.termId) : undefined
    if (!row && item.catalogId) row = byCatalog.get(item.catalogId)
    if (row && consumed.has(row.id)) row = undefined
    if (!row) {
      if (item.selected) ops.push({ kind: 'create', key: item.key, payload: { description: item.text, section: 'TERMS_CONDITIONS', sortOrder: index, isSelected: true, isEditable: true, isRemovable: true, conditionRule: { source: HM_SRC.add, catalogId: item.catalogId } } })
      return
    }
    consumed.add(row.id)
    const patch: UpdateQuotationTermPayload = {}
    if ((row.description ?? '') !== item.text) patch.description = item.text
    if (row.sortOrder !== index) patch.sortOrder = index
    if (row.isSelected !== item.selected) patch.isSelected = item.selected
    if (!row.isEditable) patch.isEditable = true
    if (!row.isRemovable) patch.isRemovable = true
    if (Object.keys(patch).length) ops.push({ kind: 'update', key: item.key, id: row.id, payload: patch })
  })
  for (const row of rows) if (!consumed.has(row.id)) ops.push({ kind: 'delete', id: row.id })
  return ops
}

function planFirm(warranties: readonly HmWarrantyItem[], existing: readonly TermLike[]): TermOp[] {
  const rows = managed(existing, HM_SRC.firm)
  const consumed = new Set<string>(); const ops: TermOp[] = []
  warranties.forEach((w, index) => {
    if (w.kind === 'text') return
    const description = joinFirmText(w.intro, w.closing)
    const row = (w.rowId ? rows.find((r) => r.id === w.rowId) : undefined) ?? rows.find((r) => readRule(r.conditionRule)?.kind === w.kind && !consumed.has(r.id))
    if (!row || consumed.has(row.id)) {
      ops.push({ kind: 'create', key: w.key, payload: { description, section: 'ADJUSTER_SURVEYOR', sortOrder: index, isSelected: true, isEditable: true, isRemovable: true, conditionRule: { source: HM_SRC.firm, kind: w.kind } } })
      return
    }
    consumed.add(row.id)
    const patch: UpdateQuotationTermPayload = {}
    if ((row.description ?? '') !== description) patch.description = description
    if (row.sortOrder !== index) patch.sortOrder = index
    if (!row.isSelected) patch.isSelected = true
    if (Object.keys(patch).length) ops.push({ kind: 'update', key: w.key, id: row.id, payload: patch })
  })
  for (const row of rows) if (!consumed.has(row.id)) ops.push({ kind: 'delete', id: row.id })
  return ops
}

export function planHmWarranties(items: readonly HmWarrantyItem[], existing: readonly WarrantyLike[]): WarrantyOp[] {
  const rows = [...existing].sort(bySort)
  const consumed = new Set<string>(); const ops: WarrantyOp[] = []
  items.forEach((w, index) => {
    if (w.kind !== 'text') return
    let row = w.rowId ? rows.find((r) => r.id === w.rowId) : undefined
    // a retry after a half-finished save: the row exists but the form never learned its id → pair by identical wording
    if (!row) row = rows.find((r) => !consumed.has(r.id) && (r.description ?? '') === w.text)
    if (!row || consumed.has(row.id)) { ops.push({ kind: 'create', key: w.key, payload: { description: w.text, sortOrder: index } }); return }
    consumed.add(row.id)
    const patch: UpdateQuotationWarrantyPayload = {}
    if ((row.description ?? '') !== w.text) patch.description = w.text
    if (row.sortOrder !== index) patch.sortOrder = index
    if (Object.keys(patch).length) ops.push({ kind: 'update', key: w.key, id: row.id, payload: patch })
  })
  for (const row of rows) if (!consumed.has(row.id)) ops.push({ kind: 'delete', id: row.id })
  return ops
}

export { HM_MAIN_CLAUSES, findFirmClause }
