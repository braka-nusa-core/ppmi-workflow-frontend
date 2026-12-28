// Layout of the official PPMI mail-merge templates (RFI, Payment Voucher, Payment Receipt): crest, centred title,
// meta lines top right, label rows, optional attachment box, two signature names in parentheses.
'use client'

import type { CSSProperties, ReactNode } from 'react'

export interface TemplateModel {
  title: string
  subtitle?: string
  meta: { label: string; value: string }[]
  rows: { label: string; value: string }[]
  attachments?: string[]
  signatures: { role: string; name?: string }[]
}

const SHEET: CSSProperties = { fontFamily: 'Aptos, Calibri, Arial, sans-serif', fontSize: 14, lineHeight: '20px', color: '#000', background: '#fff', width: 794, boxSizing: 'border-box', padding: '48px 40px', minHeight: 760 }

export function TemplatePaper({ model: m, testId, children }: { model: TemplateModel; testId?: string; children?: ReactNode }) {
  return (
    <div style={SHEET} data-testid={testId}>
      <div style={{ display: 'grid', gridTemplateColumns: '170px 1fr 210px', gap: 12 }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- static crest, printed as is */}
        <img src="/pdf-assets/ppmi-crest.jpg" alt="PT Pandi Proteksi Marine Indonesia" style={{ width: 170 }} />
        <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 24, lineHeight: '40px' }}>
          <div>{m.title}</div>
          {m.subtitle && <div>({m.subtitle})</div>}
        </div>
        <div style={{ fontSize: 12, paddingTop: 56 }}>
          {m.meta.map((f) => <div key={f.label} style={{ marginBottom: 14, overflowWrap: 'anywhere' }}>{f.label}: {f.value}</div>)}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 16, marginTop: 24, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }} data-preview-section="rows">
          {m.rows.map((r) => (
            <div key={r.label} style={{ display: 'grid', gridTemplateColumns: '220px 12px 1fr', padding: '8px 0' }}>
              <span>{r.label}</span><span>:</span>
              <span style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{r.value}</span>
            </div>
          ))}
        </div>
        {m.attachments && (
          <div style={{ width: 290, fontSize: 12, fontWeight: 700 }}>
            <div style={{ fontSize: 14 }}>Document Attachment :</div>
            <div style={{ display: 'grid', gridTemplateColumns: '40px 1fr', border: '1px solid #000' }}>
              <div style={{ textAlign: 'center', borderRight: '1px solid #000' }}>V</div>
              <div style={{ padding: '0 8px 8px' }}>{m.attachments.map((a) => <div key={a} style={{ marginBottom: 8 }}>- {a}</div>)}</div>
            </div>
          </div>
        )}
      </div>

      {children}

      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 48, padding: '0 24px' }} data-preview-section="signatures">
        {m.signatures.map((s) => (
          <div key={s.role} style={{ textAlign: 'center', minWidth: 190 }}>
            <div>{s.role}</div>
            <div style={{ height: 96 }} />
            <div>( {s.name && s.name !== '—' ? s.name : '\u00a0'.repeat(30)} )</div>
          </div>
        ))}
      </div>
    </div>
  )
}
