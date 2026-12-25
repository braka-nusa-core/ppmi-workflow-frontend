// FILE: lib/finance-documents/__tests__/invoice.test.tsx
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { InvoicePaperPreview } from '@/components/finance-documents/InvoicePaperPreview'
import { buildInvoicePaper } from '../invoice'

// Test inputs are deliberately loose (ISO strings, numbers, legacy keys the builder must ignore), so they are passed through a cast.
const build = (i: { values: Record<string, unknown>; linkedVoucherNumber?: string }) => buildInvoicePaper(i as unknown as Parameters<typeof buildInvoicePaper>[0])
const amt = (p: ReturnType<typeof buildInvoicePaper>, label: string) => p.amounts.find((a) => a.label === label)?.value

describe('buildInvoicePaper', () => {
  it('prints a dash for everything the form does not hold or the user has not entered', () => {
    const p = build({ values: {} })
    expect(p.header.map((f) => f.value)).toEqual(['—', '—', '—'])
    expect(p.notPrinted.map((f) => f.value)).toEqual(['—', '—'])
    expect(p.warnings).toEqual([])
    expect(p.billTo).toEqual({ name: '—', address: '—', contact: '—' })
    expect(p.line).toMatchObject({ vesselName: '—', policyNo: '—', voyageFrom: '—', voyageTo: '—', sailing: '—', tsi: '—', rate: '—', total: '—' })
    expect(p.sumOf).toBe('—')
    expect(amt(p, 'Balance Due')).toBe('—')
    expect(amt(p, 'Stamp Duty + Policy Cost')).toBe('—')
  })

  it('reflects form values in the paper style and updates when they change', () => {
    const a = build({ values: { insuredName: 'PT A', division: 'CARGO', currency: 'IDR', subtotal: 42950195.25, issueDate: '2026-07-20', bankInfo: { bankName: 'Bank X', accountNumber: '123', accountName: 'PT PPMI' } } })
    expect(a.divisionBadge).toBe('Cargo')
    expect(a.header[1].value).toBe('July 20, 2026')
    expect(amt(a, 'Gross Premium')).toBe('IDR 42,950,195.25')
    expect(amt(a, 'Balance Due')).toBe('IDR 42,950,195.25')
    expect(a.payment.accountNo).toBe('123 (IDR)')
    const b = build({ values: { insuredName: 'PT B', currency: 'USD', subtotal: 100, taxRate: 10, discount: 20 } })
    expect(b.billTo.name).toBe('PT B')
    expect(amt(b, 'Tax (10%)')).toBe('USD 10.00')
    expect(amt(b, 'Balance Due')).toBe('USD 90.00') // gross + tax − discount, same as the form's Total
  })

  it('is safe for NaN from empty number inputs', () => {
    const p = build({ values: { currency: 'IDR', subtotal: 500, taxRate: Number.NaN, discount: Number.NaN } })
    expect(amt(p, 'Balance Due')).toBe('IDR 500.00')
  })

  it('never prints a status (expired) or the internal notes', () => {
    const html = renderToStaticMarkup(<InvoicePaperPreview paper={build({ values: { internalNotes: 'SECRET NOTE', insuredName: 'PT A' } })} />)
    expect(html.toLowerCase()).not.toContain('expired')
    expect(html.toLowerCase()).not.toContain('status')
    expect(html).not.toContain('SECRET NOTE')
    expect(html).toContain('PT A')
  })

  it('keeps Voucher reference and Due Date off the printed paper; prefers the voucher number over the raw id', () => {
    const p = build({ values: { voucherInvoiceId: 'uuid-1', dueDate: '2026-08-03' }, linkedVoucherNumber: 'VCH-1' })
    expect(p.notPrinted).toEqual([{ label: 'Linked Voucher Invoice', value: 'VCH-1' }, { label: 'Due Date', value: 'August 3, 2026' }])
    expect(build({ values: { voucherInvoiceId: 'uuid-1' } }).notPrinted[0].value).toBe('uuid-1')
    const html = renderToStaticMarkup(<InvoicePaperPreview paper={p} />)
    const paper = html.slice(html.indexOf('INVOICE</div>'))
    expect(paper).not.toContain('VCH-1')
    expect(paper).not.toContain('August 3, 2026')
  })

  it('warns (never blocks) when Due Date is more than 14 days after Issue Date', () => {
    expect(build({ values: { issueDate: '2026-07-20', dueDate: '2026-08-03' } }).warnings).toEqual([])
    expect(build({ values: { issueDate: '2026-07-20', dueDate: '2026-08-04' } }).warnings).toHaveLength(1)
    expect(build({ values: { issueDate: '2026-07-20', dueDate: '' } }).warnings).toEqual([])
  })
})
