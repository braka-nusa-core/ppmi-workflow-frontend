// FILE: components/finance-documents/FinanceDocumentPreview.tsx
// HTML preview of a FinanceDocument (Invoice / Voucher / Payment). Reads ONLY
// the document model built by lib/finance-documents/*. PROVISIONAL layout —
// not an approved PPMI template; no company details, signatures or official
// wording are drawn. Reuses ScaledPaper so the A4-width sheet scales to fit.
'use client'

import type { CSSProperties } from 'react'
import { ScaledPaper } from '@/components/quotation-templates/shared/ScaledPaper'
import type { FinanceDocument } from '@/lib/finance-documents/types'

const FONT: CSSProperties = { fontFamily: '"Liberation Sans", Arial, Helvetica, sans-serif', fontSize: 13, lineHeight: '18px', color: '#000' }

export function FinanceDocumentPreview({ document: doc }: { document: FinanceDocument }) {
  return (
    <div className="space-y-2 min-w-0" data-testid="finance-document-preview">
      <p className="text-[11px] text-[#6b5413] rounded border border-[#e6d3a3] bg-[#fdf8e8] px-2.5 py-1.5" role="note">
        <strong>Provisional preview.</strong> Layout is not an approved PPMI template. Shows only what the form holds; empty values print as a dash.
      </p>
      <ScaledPaper>
        <div style={{ ...FONT, background: '#fff', padding: '48px 56px', minHeight: 560, boxShadow: '0 1px 6px rgba(7,25,52,0.18)' }}>
          <div style={{ fontSize: 20, fontWeight: 700, textDecoration: 'underline', marginBottom: 20 }}>{doc.title}</div>
          {doc.sections.map((s) => (
            <div key={s.id} data-preview-section={s.id} style={{ marginBottom: 18 }}>
              <div style={{ fontWeight: 700, borderBottom: '1px solid #000', paddingBottom: 2, marginBottom: 6 }}>{s.title}</div>
              {s.fields.map((f) => (
                <div key={f.label} style={{ display: 'grid', gridTemplateColumns: '210px 1fr', gap: 8, padding: '1.5px 0' }}>
                  <div style={{ fontStyle: 'italic', fontWeight: 700 }}>{f.label}</div>
                  <div style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{f.value}</div>
                </div>
              ))}
              {s.note && <div style={{ fontSize: 11, color: '#555', marginTop: 4 }}>{s.note}</div>}
            </div>
          ))}
          {doc.totals && doc.totals.length > 0 && (
            <div data-preview-section="totals" style={{ marginLeft: 'auto', width: 320, marginTop: 8 }}>
              {doc.totals.map((t, i) => (
                <div key={t.label} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '2px 0', fontWeight: i === doc.totals!.length - 1 ? 700 : 400, borderTop: i === doc.totals!.length - 1 ? '1px solid #000' : undefined }}>
                  <span>{t.label}</span><span>{t.value}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </ScaledPaper>
    </div>
  )
}
