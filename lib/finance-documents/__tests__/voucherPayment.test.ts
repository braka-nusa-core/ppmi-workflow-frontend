// FILE: lib/finance-documents/__tests__/voucherPayment.test.ts
import { describe, expect, it } from 'vitest'
import { buildVoucherDocument } from '../voucher'
import { buildPaymentDocument } from '../payment'
import type { FinanceDocument } from '../types'

const value = (d: FinanceDocument, label: string) => d.sections.flatMap((s) => s.fields).find((f) => f.label === label)?.value

describe('buildVoucherDocument', () => {
  it('dashes for empty values, generic "Voucher" title, no internal notes', () => {
    const d = buildVoucherDocument({ values: { internalNotes: 'SECRET' } })
    expect(d.title).toBe('Voucher')
    expect(value(d, 'Voucher Number')).toBe('—')
    expect(value(d, 'Payment Amount')).toBe('—')
    expect(JSON.stringify(d)).not.toContain('SECRET')
  })
  it('reflects values and linked RFI', () => {
    const d = buildVoucherDocument({ values: { voucherNumber: 'V-1', paymentType: 'RTGS', currency: 'USD', amount: 25, rfiId: 'x' }, linkedRfiNumber: 'RFI-9', linkedInsuredName: 'PT A' })
    expect(value(d, 'Voucher Number')).toBe('V-1')
    expect(value(d, 'Payment Type')).toBe('RTGS')
    expect(value(d, 'Payment Amount')).toContain('25.00')
    expect(value(d, 'Linked RFI')).toBe('RFI-9')
    expect(value(d, 'Insured')).toBe('PT A')
  })
})

describe('buildPaymentDocument', () => {
  it('dashes for empty values and NaN amount', () => {
    const d = buildPaymentDocument({ values: { paidAmount: Number.NaN } })
    expect(value(d, 'Amount Paid')).toBe('—')
    expect(value(d, 'Reference / Transaction Number')).toBe('—')
  })
  it('uses the linked invoice currency only when loaded', () => {
    const v = { invoiceId: 'i1', paidAmount: 1500, paymentMethod: 'CASH' as const }
    expect(value(buildPaymentDocument({ values: v, linkedInvoice: { docNumber: 'INV-1', currency: 'IDR' } }), 'Amount Paid')).toContain('1.500')
    expect(value(buildPaymentDocument({ values: v }), 'Amount Paid')).toBe('1,500')
    expect(value(buildPaymentDocument({ values: v }), 'Invoice')).toBe('i1')
  })
})
