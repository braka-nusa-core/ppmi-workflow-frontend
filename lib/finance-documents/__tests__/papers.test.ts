// Paper models + provisional paper components (server-rendered, no DOM needed). Source-level tests — not a print test in a browser.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { exactAmount, buildPaymentVoucherPaper, buildPaymentReceiptPaper } from '../papers'
import { PaperPreview, PaymentVoucherPaper, PaymentReceiptPaper } from '@/components/finance-documents/PaymentPapers'

describe('exactAmount', () => {
  it('groups digits and keeps exactly 2 decimals without float math', () => {
    expect(exactAmount('1250000.5', 'IDR')).toBe('IDR 1,250,000.50')
    expect(exactAmount(1000, 'USD')).toBe('USD 1,000.00')
    expect(exactAmount('0.07', undefined)).toBe('0.07')
    expect(exactAmount('99999999999999.99', 'IDR')).toBe('IDR 99,999,999,999,999.99')
  })
  it('dash for empty, zero, negative or non-numeric', () => {
    for (const v of ['', null, undefined, '0', '0.00', '-5', 'abc']) expect(exactAmount(v as never, 'IDR')).toBe('—')
  })
})

describe('buildPaymentVoucherPaper (Payment Voucher PPMI)', () => {
  it('dashes everything that is not provided — nothing is invented', () => {
    const p = buildPaymentVoucherPaper({})
    expect([p.voucherNo, p.date, p.bankOfAccount, p.amount, p.description]).toEqual(['—', '—', '—', '—', '—'])
    expect(p.signatories).toEqual([{ role: 'Sign For and on be Approved By half for :', name: '—' }, { role: 'Approver By :', name: '—' }])
  })
  it('reflects the real values', () => {
    const p = buildPaymentVoucherPaper({
      voucherNumber: '012/PV-PPMI/12/2026', voucherDate: '2026-12-10', bankName: 'BCA', bankAccountName: 'PPMI', bankAccountNumber: '123',
      currency: 'IDR', amount: '2500000', description: 'Premium MV A', signedByName: 'Ayu', acknowledgedByName: 'Budi',
    })
    expect(p).toMatchObject({ voucherNo: '012/PV-PPMI/12/2026', bankOfAccount: 'BCA — PPMI — 123', amount: 'Rp. 2.500.000,-', description: 'Premium MV A' })
    expect(p.date).toContain('2026')
    expect(p.signatories.map((s) => s.name)).toEqual(['Ayu', 'Budi'])
  })
})

describe('buildPaymentReceiptPaper (Payment Receipt — The Insured)', () => {
  it('has the agreed rows in order, dashes when unknown, and blank signature areas', () => {
    const p = buildPaymentReceiptPaper({})
    expect(p.rows.map((r) => r.label)).toEqual(['The Insured', 'Invoice No', 'Name of Vessel',
      'Period of Date', 'Currency/Amount/Premium Payment', 'Date of Payment'])
    expect(p.rows.every((r) => r.value === '—')).toBe(true)
    expect(p.signatures).toEqual([{ role: 'Signed for and on Behalf of:' }, { role: 'Approved By:' }])
  })
  it('uses the invoice and payment data; "/installment N" only when N is known', () => {
    const base = { voucherNumber: '048/HM-PPMI/X/2026', dateOfInception: '2026-12-01', typeOfInsurance: 'Hull & Machinery', theInsured: 'PT A',
      invoiceNumber: 'INV-1', vesselName: 'MV A', periodStart: '2026-12-01', periodEnd: '2027-12-01', currency: 'USD', amount: '1250.5', paymentDate: '2026-12-10' }
    const paper = buildPaymentReceiptPaper(base)
    const v = Object.fromEntries([...paper.meta, ...paper.rows].map((r) => [r.label, r.value]))
    expect(v).toMatchObject({ 'Voucher No': '048/HM-PPMI/X/2026', 'The Insured': 'PT A', 'Invoice No': 'INV-1', 'Name of Vessel': 'MV A', 'Currency/Amount/Premium Payment': '$ 1.250,50' })
    expect(v['Period of Date']).toContain('2026')
    expect(v['Period of Date']).toContain('2027')
    const n = Object.fromEntries(buildPaymentReceiptPaper({ ...base, installmentNo: 2 }).rows.map((r) => [r.label, r.value]))
    expect(n['Currency/Amount/Premium Payment']).toBe('$ 1.250,50 /installment 2')
  })
  it('period needs both ends', () => {
    expect(buildPaymentReceiptPaper({ periodStart: '2026-12-01' }).rows.find((r) => r.label === 'Period of Date')?.value).toBe('—')
  })
})

describe('paper components', () => {
  it('render the model values and nothing from the app chrome', () => {
    const html = renderToStaticMarkup(createElement(PaymentVoucherPaper, { model: buildPaymentVoucherPaper({ voucherNumber: 'V-1', description: 'Taxi' }) }))
    expect(html).toContain('PAYMENT VOUCHER')
    expect(html).toContain('V-1')
    expect(html).toContain('Taxi')
    expect(html).toContain('Sign For and on be Approved By half for :')
    expect(html).not.toMatch(/Dashboard|Sidebar|logout/i)
  })
  it('receipt shows the signature roles empty (no signer invented)', () => {
    const html = renderToStaticMarkup(createElement(PaymentReceiptPaper, { model: buildPaymentReceiptPaper({ theInsured: 'PT A' }) }))
    expect(html).toContain('PT A')
    expect(html).toContain('Signed for')
    expect(html).toContain('Approved By')
  })
  it('PaperPreview carries the provisional note, a screen copy hidden in print and exactly one print sheet', () => {
    const html = renderToStaticMarkup(createElement(PaperPreview, null, createElement(PaymentVoucherPaper, { model: buildPaymentVoucherPaper({}) })))
    expect(html).toContain('follows the PPMI template')
    expect(html.match(/data-print-sheet/g)).toHaveLength(1)
    expect(html.match(/payment-voucher-paper/g)).toHaveLength(2) // scaled screen copy + print sheet copy
    expect(html).toContain('print:hidden')
  })
})

describe('print stylesheet (app/globals.css)', () => {
  const css = readFileSync(join(process.cwd(), 'app/globals.css'), 'utf8')
  it('hides everything except .print-sheet when printing, and hides the sheet on screen', () => {
    expect(css).toMatch(/\.print-sheet\s*\{\s*display:\s*none;?\s*\}/)
    expect(css).toMatch(/@media print[\s\S]*body \*\s*\{\s*visibility:\s*hidden/)
    expect(css).toMatch(/\.print-sheet,\s*\.print-sheet \*\s*\{\s*visibility:\s*visible/)
    expect(css).toMatch(/size:\s*A4/)
  })
})

describe('printing while the preview pane is hidden (narrow layout, Edit tab)', () => {
  it('the hidden preview pane is still displayed for print', () => {
    const src = readFileSync(join(process.cwd(), 'components/finance-documents/DocumentWorkspace.tsx'), 'utf8')
    expect(src).toContain("'hidden print:block'")
  })
})
