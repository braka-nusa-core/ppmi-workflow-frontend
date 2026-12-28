// FILE: components/finance-documents/PaymentPapers.tsx
// Payment Voucher and Payment Receipt, drawn with the PPMI template layout (TemplatePaper).
// <PaperPreview> shows the paper scaled on screen and also renders an unscaled copy that is the ONLY thing printed.
'use client'

import type { ReactNode } from 'react'
import { TemplatePaper } from './TemplatePaper'
import { ScaledPaper } from '@/components/quotation-templates/shared/ScaledPaper'
import type { PaymentReceiptPaperModel, PaymentVoucherPaperModel } from '@/lib/finance-documents/papers'

export function PaymentVoucherPaper({ model: m }: { model: PaymentVoucherPaperModel }) {
  return (
    <TemplatePaper testId="payment-voucher-paper" model={{
      title: m.title.toUpperCase(),
      meta: [{ label: 'Voucher No.', value: m.voucherNo }],
      rows: [
        { label: 'Date', value: m.date },
        ...(m.bankOfAccount ? [{ label: 'Name Bank Of Account', value: m.bankOfAccount }] : []),
        { label: 'Amount', value: m.amount },
        { label: 'Description', value: m.description },
      ],
      signatures: m.signatories,
    }} />
  )
}

export function PaymentReceiptPaper({ model: m }: { model: PaymentReceiptPaperModel }) {
  return <TemplatePaper testId="payment-receipt-paper" model={m} />
}

/** Screen: provisional note + scaled paper. Print: only the unscaled `.print-sheet` copy (see app/globals.css). */
export function PaperPreview({ children }: { children: ReactNode }) {
  return (
    <div className="space-y-2 min-w-0" data-testid="paper-preview">
      <p className="text-[11px] text-[#6b5413] rounded border border-[#e6d3a3] bg-[#fdf8e8] px-2.5 py-1.5 print:hidden" role="note">
        Layout follows the PPMI template. Empty values print as a dash.
      </p>
      <div className="print:hidden">
        <ScaledPaper><div style={{ boxShadow: '0 1px 6px rgba(7,25,52,0.18)' }}>{children}</div></ScaledPaper>
      </div>
      <div className="print-sheet" data-print-sheet>{children}</div>
    </div>
  )
}
