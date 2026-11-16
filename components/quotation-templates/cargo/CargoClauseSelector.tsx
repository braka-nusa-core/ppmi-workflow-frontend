// FILE: components/quotation-templates/cargo/CargoClauseSelector.tsx
// Additional (blue) clause list: search, multi-select, per-clause edit / restore / remove, manual clauses.
// The official catalog (clauses.ts) is never mutated: an edit lives on this quotation's own line and is flagged
// "Edited" with a one-click "Restore official wording".

'use client'

import { Pencil, Plus, RotateCcw, Search, Trash2, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { AdditionalClauseEntry, CargoClauseItem } from '@/lib/quotation-templates/cargo/types'

interface Props {
  catalog: readonly AdditionalClauseEntry[]
  items: CargoClauseItem[]
  onChange: (next: CargoClauseItem[]) => void
  error?: string
}

export function CargoClauseSelector({ catalog, items, onChange, error }: Props) {
  const [query, setQuery] = useState('')
  const [editingKey, setEditingKey] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [manual, setManual] = useState('')
  const counter = useRef(0)
  const official = useMemo(() => new Map(catalog.map((c) => [c.id, c.label])), [catalog])

  const q = query.trim().toLowerCase()
  const shown = items.filter((i) => !q || i.text.toLowerCase().includes(q))
  const selectedCount = items.filter((i) => i.selected).length
  const patch = (key: string, p: Partial<CargoClauseItem>) => onChange(items.map((i) => (i.key === key ? { ...i, ...p } : i)))
  const setShown = (selected: boolean) => { const keys = new Set(shown.map((i) => i.key)); onChange(items.map((i) => (keys.has(i.key) ? { ...i, selected } : i))) }
  const remove = (item: CargoClauseItem) => (item.catalogId ? patch(item.key, { selected: false }) : onChange(items.filter((i) => i.key !== item.key)))
  const addManual = () => {
    const text = manual.trim()
    if (!text) return
    counter.current += 1
    onChange([...items, { key: `custom-new-${Date.now().toString(36)}-${counter.current}`, catalogId: null, text, selected: true }])
    setManual('')
  }
  const commitEdit = () => {
    if (editingKey && draft.trim()) patch(editingKey, { text: draft.trim() })
    setEditingKey(null)
  }

  return (
    <div className="space-y-2" data-testid="cargo-clause-selector">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[180px]">
          <Search size={13} aria-hidden className="absolute left-2 top-2.5 text-gray-400" />
          <input className="form-input w-full pl-7" placeholder="Search clauses…" aria-label="Search additional clauses" value={query} onChange={(e) => setQuery(e.target.value)} />
          {query && <button type="button" aria-label="Clear search" className="absolute right-2 top-2 text-gray-400 hover:text-gray-700" onClick={() => setQuery('')}><X size={14} /></button>}
        </div>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setShown(true)} disabled={!shown.length}>Select {q ? 'shown' : 'all'}</button>
        <button type="button" className="btn-secondary btn-sm" onClick={() => setShown(false)} disabled={!shown.length}>Clear {q ? 'shown' : 'all'}</button>
      </div>
      <p className="text-[11px] text-gray-500" role="status">{selectedCount} of {items.length} clauses selected{q ? ` · ${shown.length} match “${query.trim()}”` : ''}. Selected clauses print on the quotation in this order.</p>
      {error && <p className="text-[11px] text-[#8c1f1f]">{error}</p>}

      <ul className="max-h-[26rem] overflow-y-auto rounded border border-gray-200 divide-y divide-gray-100 bg-white">
        {shown.length === 0 && <li className="px-3 py-4 text-xs text-gray-500">{items.length === 0 ? 'No clauses yet — add a manual clause below.' : `No clause matches “${query.trim()}”.`}</li>}
        {shown.map((item) => {
          const original = item.catalogId ? official.get(item.catalogId) : undefined
          const edited = original !== undefined && original !== item.text
          const editing = editingKey === item.key
          return (
            <li key={item.key} className={`flex items-start gap-2 px-2.5 py-2 text-xs ${item.selected ? '' : 'bg-gray-50 text-gray-500'}`}>
              <input type="checkbox" className="mt-0.5" checked={item.selected} aria-label={`Include: ${item.text}`} onChange={(e) => patch(item.key, { selected: e.target.checked })} />
              <div className="flex-1 min-w-0">
                {editing ? (
                  <div className="space-y-1">
                    <textarea className="form-input w-full" rows={3} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Clause wording" />
                    <div className="flex gap-2">
                      <button type="button" className="btn-primary btn-sm" onClick={commitEdit} disabled={!draft.trim()}>Apply</button>
                      <button type="button" className="btn-secondary btn-sm" onClick={() => setEditingKey(null)}>Cancel</button>
                    </div>
                  </div>
                ) : (
                  <p className="break-words leading-snug">{item.text}{' '}
                    {edited && <span className="ml-1 rounded bg-[#fff3cd] px-1 py-px text-[10px] text-[#7a5a00]">Edited</span>}
                    {!item.catalogId && <span className="ml-1 rounded bg-[#e8f4fd] px-1 py-px text-[10px] text-[#123d6b]">Manual</span>}
                  </p>
                )}
              </div>
              {!editing && (
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" className="p-1 text-gray-500 hover:text-navy-600" aria-label="Edit wording" title="Edit wording" onClick={() => { setEditingKey(item.key); setDraft(item.text) }}><Pencil size={13} /></button>
                  {edited && <button type="button" className="p-1 text-gray-500 hover:text-navy-600" aria-label="Restore official wording" title="Restore official wording" onClick={() => patch(item.key, { text: original as string })}><RotateCcw size={13} /></button>}
                  {(item.selected || !item.catalogId) && <button type="button" className="p-1 text-gray-500 hover:text-[#8c1f1f]" aria-label={item.catalogId ? 'Remove from quotation' : 'Delete manual clause'} title={item.catalogId ? 'Remove from quotation' : 'Delete manual clause'} onClick={() => remove(item)}><Trash2 size={13} /></button>}
                </div>
              )}
            </li>
          )
        })}
      </ul>

      <div className="space-y-1">
        <label className="text-xs font-medium text-gray-700" htmlFor="cargo-manual-clause">Add a manual clause</label>
        <div className="flex gap-2">
          <textarea id="cargo-manual-clause" className="form-input flex-1" rows={2} placeholder="Type the clause wording…" value={manual} onChange={(e) => setManual(e.target.value)} />
          <button type="button" className="btn-secondary btn-sm self-end" onClick={addManual} disabled={!manual.trim()}><Plus size={12} className="inline -mt-0.5" /> Add</button>
        </div>
      </div>
    </div>
  )
}
