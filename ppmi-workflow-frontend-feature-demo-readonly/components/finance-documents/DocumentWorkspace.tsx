// FILE: components/finance-documents/DocumentWorkspace.tsx
// Form-left / live-preview-right workspace for the finance create pages.
// Same behaviour as the quotation workspace (components/quotation-templates/
// TemplateWorkspace.tsx): side by side when the workspace itself is wide
// enough (useElementWidth, same 1180 px threshold), otherwise Edit / Document
// tabs. Both panes stay mounted so react-hook-form state and section anchors
// survive a tab switch. Editor focus scrolls the preview to the matching
// section via usePreviewSync (data-sync ↔ data-preview-section).
// It owns layout only: no data fetching, no submission, no business logic.
'use client'

import { useRef, useState, type ReactNode } from 'react'
import { useElementWidth } from '@/components/quotation-templates/shared/useElementWidth'
import { usePreviewSync } from '@/components/quotation-templates/shared/usePreviewSync'

export const SIDE_BY_SIDE_MIN_WIDTH = 1180 // same threshold as TemplateWorkspace

type View = 'edit' | 'document'

export function DocumentWorkspace({ label, editor, preview }: { label: string; editor: ReactNode; preview: ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const editorRef = useRef<HTMLDivElement>(null)
  const previewRef = useRef<HTMLDivElement>(null)
  const width = useElementWidth(rootRef)
  const wide = width >= SIDE_BY_SIDE_MIN_WIDTH
  const [view, setView] = useState<View>('edit')

  usePreviewSync(editorRef, previewRef, wide)

  const tab = (v: View, text: string) => (
    <button type="button" role="tab" aria-selected={view === v} onClick={() => setView(v)}
      className={`px-3 py-1.5 ${view === v ? 'bg-navy-600 text-white' : 'bg-white'}`}>{text}</button>
  )

  return (
    <div ref={rootRef} className="flex flex-col flex-1 min-h-0 min-w-0" data-layout={wide ? 'side-by-side' : 'tabbed'}>
      {!wide && (
        <div className="px-6 pt-3">
          <div role="tablist" aria-label={`${label} workspace`} className="inline-flex rounded border border-gray-300 overflow-hidden text-xs">
            {tab('edit', 'Edit')}{tab('document', 'Document preview')}
          </div>
        </div>
      )}
      <div className="flex flex-1 min-h-0 min-w-0">
        <div ref={editorRef} className={wide || view === 'edit' ? 'flex flex-1 min-h-0 min-w-0' : 'hidden'}>{editor}</div>
        <div
          ref={previewRef}
          className={
            wide ? 'w-[46%] min-w-[400px] max-w-[640px] flex-shrink-0 overflow-y-auto border-l border-[#d5e3ef] bg-[#f0f3f6] p-4'
              : view === 'document' ? 'flex-1 min-w-0 overflow-y-auto bg-[#f0f3f6] p-4' : 'hidden print:block' // stays printable while the Edit tab is open
          }
          aria-label={`${label} preview`}
        >
          {preview}
        </div>
      </div>
    </div>
  )
}
