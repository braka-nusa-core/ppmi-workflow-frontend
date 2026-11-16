// FILE: lib/quotation-templates/cargo/termSync.ts
// Pure planning for the additional-clause list ⇄ QuotationTerm rows. No network access here (unit-tested).
//
// Verified backend behaviour (quotation-terms.controller/service/validation):
//   GET    /quotations/:id/terms        → live rows (deletedAt = null), ordered by sortOrder
//   POST   /quotations/:id/terms        → { description, section, sortOrder, isSelected, isEditable, isRemovable, conditionRule, … }
//   PATCH  /quotations/:id/terms/:id    → same fields, all optional
//   DELETE /quotations/:id/terms/:id    → SOFT delete (sets deletedAt)
// The backend seeds no clause catalog, so no `termsConditionId` is ever sent (nothing to point at, nothing invented).
//
// Which rows belong to this editor? Those whose `conditionRule` (schema-less JSON) carries
//   { source: 'cargo-additional-clause', catalogId: 'CARGO_ADD_nn' | null }.
// (`selectionGroup` is NOT used: in this codebase it means "mutually exclusive pick-one group".)
// Any other term on the quotation is left completely untouched.
//
// Semantics:
//   • selected official clause      → one row, isSelected = true (created once, then updated in place)
//   • deselected official clause    → its row is KEPT with isSelected = false (id + any edited wording preserved)
//   • removed manual clause         → its row is soft-deleted (DELETE)
//   • edited wording                → stored on that quotation's row only; the catalog is never changed

import { ADDITIONAL_CLAUSES, findAdditionalClause } from './clauses'
import type { CargoClauseItem } from './types'
import type { CreateQuotationTermPayload, QuotationTerm, UpdateQuotationTermPayload } from '@/types/quotation'

export const CARGO_TERM_SOURCE = 'cargo-additional-clause'

export interface CargoTermRule { source: typeof CARGO_TERM_SOURCE; catalogId: string | null }

export function readTermRule(rule: unknown): CargoTermRule | null {
  if (!rule || typeof rule !== 'object') return null
  const r = rule as Record<string, unknown>
  if (r.source !== CARGO_TERM_SOURCE) return null
  return { source: CARGO_TERM_SOURCE, catalogId: typeof r.catalogId === 'string' ? r.catalogId : null }
}

export type TermLike = Pick<QuotationTerm, 'id' | 'description' | 'sortOrder' | 'isSelected' | 'isEditable' | 'isRemovable' | 'conditionRule'>

const bySortThenId = (a: TermLike, b: TermLike) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)

/** Backend rows → the editor's clause list. `terms === null` means a brand-new quotation (official list, all selected). */
export function termsToClauseItems(terms: readonly TermLike[] | null): CargoClauseItem[] {
  if (terms === null) return ADDITIONAL_CLAUSES.map((c) => ({ key: c.id, catalogId: c.id, text: c.label, selected: true }))
  const managed = terms.filter((t) => readTermRule(t.conditionRule)).sort(bySortThenId)
  const byCatalog = new Map<string, TermLike>()
  const customs: TermLike[] = []
  for (const row of managed) {
    const id = readTermRule(row.conditionRule)!.catalogId
    if (id && findAdditionalClause(id)) { if (!byCatalog.has(id)) byCatalog.set(id, row) } else customs.push(row)
  }
  const items: CargoClauseItem[] = ADDITIONAL_CLAUSES.map((c) => {
    const row = byCatalog.get(c.id)
    return row
      ? { key: c.id, catalogId: c.id, text: row.description?.trim() ? row.description : c.label, selected: row.isSelected, termId: row.id }
      : { key: c.id, catalogId: c.id, text: c.label, selected: false }
  })
  for (const row of customs) items.push({ key: `custom-${row.id}`, catalogId: null, text: row.description ?? '', selected: row.isSelected, termId: row.id })
  return items
}

export type TermOp =
  | { kind: 'create'; itemKey: string; payload: CreateQuotationTermPayload }
  | { kind: 'update'; itemKey: string; id: string; payload: UpdateQuotationTermPayload }
  | { kind: 'delete'; id: string; reason: string }

/** Minimal set of operations that makes the backend rows match `items`. Idempotent: planning twice against fresh rows yields no ops. */
export function planTermSync(items: readonly CargoClauseItem[], existing: readonly TermLike[]): TermOp[] {
  const managed = existing.filter((t) => readTermRule(t.conditionRule)).sort(bySortThenId)
  const byId = new Map(managed.map((t) => [t.id, t]))
  const byCatalog = new Map<string, TermLike>()
  for (const row of managed) {
    const id = readTermRule(row.conditionRule)!.catalogId
    if (id && !byCatalog.has(id)) byCatalog.set(id, row)
  }
  const consumed = new Set<string>()
  const ops: TermOp[] = []

  items.forEach((item, index) => {
    let row = item.termId ? byId.get(item.termId) : undefined
    if (!row && item.catalogId) row = byCatalog.get(item.catalogId)
    if (row && consumed.has(row.id)) row = undefined
    if (!row) {
      if (item.selected) {
        ops.push({
          kind: 'create',
          itemKey: item.key,
          payload: {
            description: item.text,
            section: 'TERMS_CONDITIONS',
            sortOrder: index,
            isSelected: true,
            isEditable: true,
            isRemovable: true,
            conditionRule: { source: CARGO_TERM_SOURCE, catalogId: item.catalogId },
          },
        })
      }
      return
    }
    consumed.add(row.id)
    const patch: UpdateQuotationTermPayload = {}
    if ((row.description ?? '') !== item.text) patch.description = item.text
    if (row.sortOrder !== index) patch.sortOrder = index
    if (row.isSelected !== item.selected) patch.isSelected = item.selected
    if (!row.isEditable) patch.isEditable = true
    if (!row.isRemovable) patch.isRemovable = true
    if (Object.keys(patch).length) ops.push({ kind: 'update', itemKey: item.key, id: row.id, payload: patch })
  })

  for (const row of managed) {
    if (!consumed.has(row.id)) ops.push({ kind: 'delete', id: row.id, reason: 'removed from the list or duplicate' })
  }
  return ops
}
