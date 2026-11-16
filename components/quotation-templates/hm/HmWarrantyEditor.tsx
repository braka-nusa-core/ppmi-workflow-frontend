// FILE: components/quotation-templates/hm/HmWarrantyEditor.tsx
// Warranty list: add / edit / remove / restore official wording / reorder. Plain warranties are single paragraphs;
// the Nominated Adjuster and Surveyor clauses keep editable wording around a firm list that is chosen from the
// Adjuster / Surveyor master data (backend adjusterIds / surveyorIds). The official catalog is never mutated.

'use client'

import { ArrowDown, ArrowUp, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useQuotationAdjusters, useQuotationSurveyors } from '@/hooks/useQuotationReferences'
import type { HmFirmClauseEntry, HmFirmRef, HmTemplate, HmWarrantyItem } from '@/lib/quotation-templates/hm/types'
import type { QuotationReferenceContact } from '@/types/quotation'

interface Props {
  template: HmTemplate
  items: HmWarrantyItem[]
  adjusters: HmFirmRef[]
  surveyors: HmFirmRef[]
  onChange: (next: HmWarrantyItem[]) => void
  onFirms: (kind: 'ADJUSTER' | 'SURVEYOR', next: HmFirmRef[]) => void
  error?: string
}

export const normFirm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/l/g, 'i') // "lnternusa" ≈ "Internusa"

function FirmPicker({ title, master, loading, failed, selected, paperFirms, onChange }: { title: string; master: QuotationReferenceContact[] | undefined; loading: boolean; failed: boolean; selected: HmFirmRef[]; paperFirms: readonly string[]; onChange: (n: HmFirmRef[]) => void }) {
  const [q, setQ] = useState('')
  const shown = (master ?? []).filter((m) => !m.deletedAt && m.name.toLowerCase().includes(q.trim().toLowerCase()))
  const isSel = (id: string) => selected.some((s) => s.id === id)
  const toggle = (m: QuotationReferenceContact) => onChange(isSel(m.id) ? selected.filter((s) => s.id !== m.id) : [...selected, { id: m.id, name: m.name }])
  const missing = master ? paperFirms.filter((p) => !master.some((m) => normFirm(m.name) === normFirm(p))) : []
  return (
    <div className="space-y-1.5" data-testid={`firm-picker-${title.toLowerCase()}`}>
      <div className="text-[11px] font-semibold text-gray-700">{title} printed under this clause <span className="font-normal text-gray-500">— {selected.length} selected</span></div>
      <div className="relative"><Search size={12} aria-hidden className="absolute left-2 top-2.5 text-gray-400" /><input className="form-input w-full pl-7" placeholder={`Search ${title.toLowerCase()}…`} aria-label={`Search ${title.toLowerCase()}`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <ul className="max-h-40 overflow-y-auto rounded border border-gray-200 divide-y divide-gray-100 bg-white">
        {loading && <li className="px-3 py-2 text-xs text-gray-500">Loading…</li>}
        {failed && <li className="px-3 py-2 text-xs text-[#8c1f1f]">The {title.toLowerCase()} list could not be loaded.</li>}
        {!loading && !failed && shown.length === 0 && <li className="px-3 py-2 text-xs text-gray-500">{(master ?? []).length === 0 ? `No ${title.toLowerCase()} exist in the master data yet.` : 'No match.'}</li>}
        {shown.map((m) => (
          <li key={m.id} className="px-2.5 py-1.5 text-xs"><label className="flex items-center gap-2"><input type="checkbox" checked={isSel(m.id)} onChange={() => toggle(m)} /> {m.name}</label></li>
        ))}
      </ul>
      {missing.length > 0 && <p className="text-[11px] text-gray-500">Not in the master data (so they cannot be selected): {missing.join('; ')}.</p>}
    </div>
  )
}

export function HmWarrantyEditor({ template, items, adjusters, surveyors, onChange, onFirms, error }: Props) {
  const adjQ = useQuotationAdjusters(); const surQ = useQuotationSurveyors()
  const [editing, setEditing] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [manual, setManual] = useState('')
  const counter = useRef(0)
  const officialText = useMemo(() => new Map(template.textWarranties.map((w) => [w.id, w.label])), [template])
  const firmEntry = (id: string | null): HmFirmClauseEntry | undefined => template.firmClauses.find((f) => f.id === id)

  const patch = (key: string, p: Partial<HmWarrantyItem>) => onChange(items.map((i) => (i.key === key ? { ...i, ...p } : i)))
  const remove = (key: string) => onChange(items.filter((i) => i.key !== key))
  const move = (idx: number, dir: -1 | 1) => { const j = idx + dir; if (j < 0 || j >= items.length) return; const next = [...items]; [next[idx], next[j]] = [next[j], next[idx]]; onChange(next) }
  const addManual = () => {
    const text = manual.trim(); if (!text) return
    counter.current += 1
    onChange([...items, { key: `custom-w-new-${Date.now().toString(36)}-${counter.current}`, catalogId: null, kind: 'text', text, intro: '', closing: '' }])
    setManual('')
  }
  const missingText = template.textWarranties.filter((w) => !items.some((i) => i.catalogId === w.id))
  const missingFirm = template.firmClauses.filter((f) => !items.some((i) => i.catalogId === f.id))
  const addCatalogText = (w: { id: string; label: string }) => onChange([...items, { key: w.id, catalogId: w.id, kind: 'text', text: w.label, intro: '', closing: '' }])
  const addCatalogFirm = (f: HmFirmClauseEntry) => onChange([...items, { key: f.id, catalogId: f.id, kind: f.kind, text: '', intro: f.intro, closing: f.closing }])

  return (
    <div className="space-y-2" data-testid="hm-warranty-editor">
      <p className="text-[11px] text-gray-500" role="status">{items.length} warrant{items.length === 1 ? 'y' : 'ies'} on the paper, printed in this order.</p>
      {error && <p className="text-[11px] text-[#8c1f1f]">{error}</p>}
      <ul className="space-y-2">
        {items.length === 0 && <li className="rounded border border-gray-200 bg-white px-3 py-3 text-xs text-gray-500">No warranties — add a standard one or a custom warranty below.</li>}
        {items.map((w, idx) => {
          const firm = w.kind !== 'text' ? firmEntry(w.catalogId) : undefined
          const officialOk = w.kind === 'text' ? (w.catalogId ? officialText.get(w.catalogId) : undefined) : firm?.intro
          const edited = w.kind === 'text' ? officialOk !== undefined && officialOk !== w.text : Boolean(firm) && (firm?.intro !== w.intro || firm?.closing !== w.closing)
          const isEditing = editing === w.key
          return (
            <li key={w.key} className="rounded border border-gray-200 bg-white p-2.5 text-xs" data-testid={`warranty-${w.key}`}>
              <div className="flex items-start gap-2">
                <div className="flex-1 min-w-0">
                  {w.kind !== 'text' && <div className="font-semibold text-gray-800">{firm?.title}{' '}<span className="rounded bg-[#e8f4fd] px-1 py-px text-[10px] font-normal text-[#123d6b]">{w.kind === 'ADJUSTER' ? 'Adjuster list' : 'Surveyor list'}</span></div>}
                  {isEditing && w.kind === 'text' ? (
                    <div className="space-y-1">
                      <textarea className="form-input w-full" rows={3} autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="Warranty wording" />
                      <div className="flex gap-2"><button type="button" className="btn-primary btn-sm" disabled={!draft.trim()} onClick={() => { patch(w.key, { text: draft.trim() }); setEditing(null) }}>Apply</button><button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(null)}>Cancel</button></div>
                    </div>
                  ) : w.kind === 'text' ? (
                    <p className="break-words leading-snug">{w.text}{edited && <span className="ml-1 rounded bg-[#fff3cd] px-1 py-px text-[10px] text-[#7a5a00]">Edited</span>}{!w.catalogId && <span className="ml-1 rounded bg-[#e8f4fd] px-1 py-px text-[10px] text-[#123d6b]">Custom</span>}</p>
                  ) : (
                    <div className="mt-1.5 space-y-2">
                      {edited && <span className="rounded bg-[#fff3cd] px-1 py-px text-[10px] text-[#7a5a00]">Edited</span>}
                      <label className="block"><span className="font-medium text-gray-700">Wording before the list</span><textarea className="form-input w-full mt-0.5" rows={3} value={w.intro} aria-label={`${firm?.title} — wording before the list`} onChange={(e) => patch(w.key, { intro: e.target.value })} /></label>
                      <FirmPicker title={w.kind === 'ADJUSTER' ? 'Adjusters' : 'Surveyors'} master={w.kind === 'ADJUSTER' ? adjQ.data : surQ.data} loading={w.kind === 'ADJUSTER' ? adjQ.isLoading : surQ.isLoading} failed={w.kind === 'ADJUSTER' ? adjQ.isError : surQ.isError}
                        selected={w.kind === 'ADJUSTER' ? adjusters : surveyors} paperFirms={firm?.paperFirms ?? []} onChange={(n) => onFirms(w.kind as 'ADJUSTER' | 'SURVEYOR', n)} />
                      <label className="block"><span className="font-medium text-gray-700">Wording after the list</span><textarea className="form-input w-full mt-0.5" rows={2} value={w.closing} aria-label={`${firm?.title} — wording after the list`} onChange={(e) => patch(w.key, { closing: e.target.value })} /></label>
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <button type="button" className="p-1 text-gray-500 hover:text-navy-600 disabled:opacity-30" aria-label="Move up" title="Move up" disabled={idx === 0} onClick={() => move(idx, -1)}><ArrowUp size={13} /></button>
                  <button type="button" className="p-1 text-gray-500 hover:text-navy-600 disabled:opacity-30" aria-label="Move down" title="Move down" disabled={idx === items.length - 1} onClick={() => move(idx, 1)}><ArrowDown size={13} /></button>
                  {w.kind === 'text' && !isEditing && <button type="button" className="p-1 text-gray-500 hover:text-navy-600" aria-label="Edit wording" title="Edit wording" onClick={() => { setEditing(w.key); setDraft(w.text) }}><Pencil size={13} /></button>}
                  {edited && <button type="button" className="p-1 text-gray-500 hover:text-navy-600" aria-label="Restore official wording" title="Restore official wording" onClick={() => patch(w.key, w.kind === 'text' ? { text: officialOk as string } : { intro: firm?.intro ?? w.intro, closing: firm?.closing ?? w.closing })}><RotateCcw size={13} /></button>}
                  <button type="button" className="p-1 text-gray-500 hover:text-[#8c1f1f]" aria-label="Remove warranty" title="Remove warranty" onClick={() => { remove(w.key); if (w.kind !== 'text') onFirms(w.kind, []) }}><Trash2 size={13} /></button>
                </div>
              </div>
            </li>
          )
        })}
      </ul>

      {(missingText.length > 0 || missingFirm.length > 0) && (
        <div className="rounded border border-dashed border-gray-300 p-2 space-y-1" data-testid="hm-warranty-standard">
          <div className="text-[11px] font-semibold text-gray-700">Standard warranties not on the paper</div>
          <div className="flex flex-wrap gap-1.5">
            {missingText.map((w) => <button key={w.id} type="button" className="btn-secondary btn-sm text-left" onClick={() => addCatalogText(w)}><Plus size={11} className="inline -mt-0.5" /> {w.label.length > 60 ? `${w.label.slice(0, 57)}…` : w.label}</button>)}
            {missingFirm.map((f) => <button key={f.id} type="button" className="btn-secondary btn-sm" onClick={() => addCatalogFirm(f)}><Plus size={11} className="inline -mt-0.5" /> {f.title}</button>)}
          </div>
        </div>
      )}

      <div className="space-y-1">
        <label className="text-xs font-medium text-gray-700" htmlFor="hm-manual-warranty">Add a custom warranty</label>
        <div className="flex gap-2">
          <textarea id="hm-manual-warranty" className="form-input flex-1" rows={2} placeholder="Type the warranty wording…" value={manual} onChange={(e) => setManual(e.target.value)} />
          <button type="button" className="btn-secondary btn-sm self-end" disabled={!manual.trim()} onClick={addManual}><Plus size={12} className="inline -mt-0.5" /> Add</button>
        </div>
      </div>
    </div>
  )
}
