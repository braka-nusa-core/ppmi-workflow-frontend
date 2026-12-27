// FILE: components/finance-documents/PaymentPapers.tsx
// PROVISIONAL paper layouts for the Payment Voucher (PPMI) and the Payment Receipt (The Insured). They draw ONLY the models of
// lib/finance-documents/papers.ts: no logo, company details or official wording is invented, signature areas stay blank.
// <PaperPreview> shows the paper scaled on screen and also renders an unscaled copy that is the ONLY thing printed.
'use client'

import type { CSSProperties, ReactNode } from 'react'
import { ScaledPaper } from '@/components/quotation-templates/shared/ScaledPaper'
import type { PaymentReceiptPaperModel, PaymentVoucherPaperModel } from '@/lib/finance-documents/papers'

const FONT: CSSProperties = { fontFamily: '"Liberation Sans", Arial, Helvetica, sans-serif', fontSize: 13, lineHeight: '18px', color: '#000' }
const SHEET: CSSProperties = { ...FONT, background: '#fff', padding: '48px 56px', minHeight: 560, width: 794, boxSizing: 'border-box' }
const ROW: CSSProperties = { display: 'grid', gridTemplateColumns: '210px 1fr', gap: 8, padding: '3px 0' }

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div style={ROW}>
      <div style={{ fontStyle: 'italic', fontWeight: 700 }}>{label}</div>
      <div style={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>{value}</div>
    </div>
  )
}

function SignatureBox({ role, name }: { role: string; name?: string }) {
  return (
    <div style={{ flex: 1, textAlign: 'center' }}>
      <div style={{ fontStyle: 'italic' }}>{role}</div>
      <div style={{ height: 72 }} />
      <div style={{ borderTop: '1px solid #000', paddingTop: 3, minHeight: 20 }}>{name ?? ''}</div>
    </div>
  )
}

export function PaymentVoucherPaper({ model }: { model: PaymentVoucherPaperModel }) {
  return (
    <div style={SHEET} data-testid="payment-voucher-paper">
      <div style={{ fontSize: 20, fontWeight: 700, textDecoration: 'underline', marginBottom: 20 }}>{model.title}</div>
      <div data-preview-section="voucher">
        <Row label="Voucher No" value={model.voucherNo} />
        <Row label="Date" value={model.date} />
        {model.bankOfAccount && <Row label="Name Bank Of Account" value={model.bankOfAccount} />}
        <Row label="Amount" value={model.amount} />
        <Row label="Description" value={model.description} />
      </div>
      <div style={{ display: 'flex', gap: 48, marginTop: 48 }} data-preview-section="signatures">
        {model.signatories.map((s) => <SignatureBox key={s.role} role={s.role} name={s.name} />)}
      </div>
    </div>
  )
}

export function PaymentReceiptPaper({ model }: { model: PaymentReceiptPaperModel }) {
  return (
    <div style={SHEET} data-testid="payment-receipt-paper">
      <div style={{ fontSize: 20, fontWeight: 700, textDecoration: 'underline', marginBottom: 20 }}>{model.title}</div>
      <div data-preview-section="receipt">
        {model.rows.map((r) => <Row key={r.label} label={r.label} value={r.value} />)}
      </div>
      <div style={{ display: 'flex', gap: 48, marginTop: 48 }} data-preview-section="signatures">
        {model.signatures.map((s) => <SignatureBox key={s.role} role={s.role} />)}
      </div>
    </div>
  )
}

/** Screen: provisional note + scaled paper. Print: only the unscaled `.print-sheet` copy (see app/globals.css). */
export function PaperPreview({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-2 min-w-0" data-testid="paper-preview">
      <p className="text-[11px] text-[#6b5413] rounded border border-[#e6d3a3] bg-[#fdf8e8] px-2.5 py-1.5 print:hidden" role="note">
        <strong>Provisional preview.</strong> Layout is not an approved PPMI template. It shows only the data entered; empty values print as a dash and signature areas stay blank.
      </p>
      <div className="print:hidden">
        <ScaledPaper><div style={{ boxShadow: '0 1px 6px rgba(7,25,52,0.18)' }}>{children}</div></ScaledPaper>
      </div>
      <div className="print-sheet" data-print-sheet>{children}</div>
    </div>
  )
}
