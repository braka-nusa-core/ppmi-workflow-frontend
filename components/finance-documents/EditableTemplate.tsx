// A template paper whose values are pre-filled from the record and can be corrected before printing
// (the mail-merge behaviour). Edits are for this print only and are NOT saved.
'use client'

import { useState } from 'react'
import { PaperPreview } from './PaymentPapers'
import { PrintButton } from './PrintButton'
import { TemplatePaper, type TemplateModel } from './TemplatePaper'

export function EditableTemplate({ initial }: { initial: TemplateModel }) {
  const [edits, setEdits] = useState<Record<string, string>>({})
  const val = (key: string, fallback = '') => edits[key] ?? fallback
  const model: TemplateModel = {
    ...initial,
    meta: initial.meta.map((f) => ({ ...f, value: val(f.label, f.value) })),
    rows: initial.rows.map((r) => ({ ...r, value: val(r.label, r.value) })),
    signatures: initial.signatures.map((s) => ({ ...s, name: val(s.role, s.name) })),
  }
  const fields = [...initial.meta, ...initial.rows, ...initial.signatures.map((s) => ({ label: s.role, value: s.name ?? '' }))]

  return (
    <div className="flex flex-col gap-4">
      <div className="space-y-2 print:hidden">
        <p className="text-[11px] text-gray-500">Check the values before printing. Changes here are not saved.</p>
        {fields.map((f) => (
          <label key={f.label} className="block text-xs text-gray-700">
            {f.label}
            <textarea rows={1} className="form-input w-full mt-1" value={val(f.label, f.value)}
              onChange={(e) => setEdits((x) => ({ ...x, [f.label]: e.target.value }))} />
          </label>
        ))}
        <PrintButton />
      </div>
      <PaperPreview><TemplatePaper model={model} /></PaperPreview>
    </div>
  )
}
