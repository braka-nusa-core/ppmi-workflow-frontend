import { describe, expect, it } from 'vitest'
import { EMPTY_VOUCHER_FORM, buildVoucherPayload, voucherFormErrors, voucherToForm, getVoucherActions, buildVoucherQuery, type VoucherFormValues } from '@/lib/adapters/voucher'
import type { VoucherDocument } from '@/types/voucher'

const f = (o: Partial<VoucherFormValues>): VoucherFormValues => ({ ...EMPTY_VOUCHER_FORM, ...o })

describe('voucherFormErrors — rules of vouchers.service.ts', () => {
  it('type is required', () => expect(voucherFormErrors(f({}))).toEqual({ type: 'Voucher type is required' }))
  it('PREMIUM_INSURED needs an invoice; a payment needs the invoice first', () => {
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURED' })).invoiceId).toBeTruthy()
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURED', invoiceId: 'i1' }))).toEqual({})
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURED', incomingPaymentId: 'p1' })).incomingPaymentId).toBeTruthy()
  })
  it('PREMIUM_INSURANCE needs outgoingPaymentId (installment optional)', () => {
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURANCE' })).outgoingPaymentId).toBeTruthy()
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURANCE', outgoingPaymentId: 'o1' }))).toEqual({})
  })
  it('GENERAL needs payee, description, currency and amount; only GENERAL may have a due date', () => {
    expect(Object.keys(voucherFormErrors(f({ type: 'GENERAL' }))).sort()).toEqual(['amount', 'currency', 'description', 'payee'])
    expect(voucherFormErrors(f({ type: 'GENERAL', payee: 'X', description: 'd', currency: 'IDR', amount: '10' }))).toEqual({})
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURED', invoiceId: 'i', dueDate: '2026-12-31' })).dueDate).toBeTruthy()
  })
  it('amount: max 2 decimals, > 0', () => {
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURANCE', outgoingPaymentId: 'o', amount: '1.005' })).amount).toMatch(/2 decimal/)
    expect(voucherFormErrors(f({ type: 'PREMIUM_INSURANCE', outgoingPaymentId: 'o', amount: '0' })).amount).toBeTruthy()
  })
})

describe('buildVoucherPayload', () => {
  it('sends only the links allowed for the type and omits empty fields', () => {
    const p = buildVoucherPayload(f({ type: 'PREMIUM_INSURANCE', outgoingPaymentId: 'o1', outgoingInstallmentId: 'n1', invoiceId: 'STALE', incomingPaymentId: 'STALE', amount: '500', voucherDate: '2026-12-10' }))
    expect(p).toEqual({ type: 'PREMIUM_INSURANCE', voucherDate: '2026-12-10T00:00:00.000Z', amount: '500.00', outgoingPaymentId: 'o1', outgoingInstallmentId: 'n1' })
  })
  it('PREMIUM_INSURED keeps invoice + payment only; GENERAL keeps no link but dueDate', () => {
    expect(buildVoucherPayload(f({ type: 'PREMIUM_INSURED', invoiceId: 'i1', incomingPaymentId: 'p1', outgoingPaymentId: 'STALE' }))).toEqual({ type: 'PREMIUM_INSURED', invoiceId: 'i1', incomingPaymentId: 'p1' })
    const g = buildVoucherPayload(f({ type: 'GENERAL', payee: ' Toko ', description: 'ATK', currency: 'IDR', amount: '1250.5', dueDate: '2026-12-31', bankId: 'b1', signedByName: 'A', acknowledgedByName: 'B', invoiceId: 'STALE' }))
    expect(g).toEqual({ type: 'GENERAL', payee: 'Toko', description: 'ATK', currency: 'IDR', amount: '1250.50', dueDate: '2026-12-31T00:00:00.000Z', bankId: 'b1', signedByName: 'A', acknowledgedByName: 'B' })
  })
  it('refuses invalid forms instead of sending them', () => {
    expect(() => buildVoucherPayload(f({ type: 'GENERAL' }))).toThrow()
    expect(() => buildVoucherPayload(f({}))).toThrow(/type/i)
  })
})

describe('getVoucherActions — permission × status × maker', () => {
  const base = { type: 'PREMIUM_INSURANCE' as const, paidAt: null, createdById: 'maker' }
  const maker = { canUpdate: true, canDelete: true, canApprove: false, userId: 'maker' }
  const head = { canUpdate: true, canDelete: true, canApprove: true, userId: 'head' }
  it('edit / submit / delete only while DRAFT or REJECTED', () => {
    expect(getVoucherActions({ ...base, status: 'DRAFT' }, maker)).toMatchObject({ canEdit: true, canSubmit: true, canDelete: true, canDecide: false })
    expect(getVoucherActions({ ...base, status: 'REJECTED' }, maker)).toMatchObject({ canEdit: true, canSubmit: true })
    expect(getVoucherActions({ ...base, status: 'WAITING_APPROVAL' }, maker)).toMatchObject({ canEdit: false, canSubmit: false, canDelete: false })
    expect(getVoucherActions({ ...base, status: 'APPROVED' }, maker)).toMatchObject({ canEdit: false, canDelete: false })
  })
  it('approve/reject: voucher:approve, WAITING_APPROVAL, never the maker', () => {
    expect(getVoucherActions({ ...base, status: 'WAITING_APPROVAL' }, head).canDecide).toBe(true)
    expect(getVoucherActions({ ...base, status: 'WAITING_APPROVAL' }, { ...head, userId: 'maker' })).toMatchObject({ canDecide: false, isMaker: true })
    expect(getVoucherActions({ ...base, status: 'DRAFT' }, head).canDecide).toBe(false)
  })
  it('mark-paid: GENERAL + APPROVED + not yet paid', () => {
    expect(getVoucherActions({ ...base, type: 'GENERAL', status: 'APPROVED' }, maker).canMarkPaid).toBe(true)
    expect(getVoucherActions({ ...base, type: 'GENERAL', status: 'APPROVED', paidAt: 'x' }, maker).canMarkPaid).toBe(false)
    expect(getVoucherActions({ ...base, type: 'PREMIUM_INSURED', status: 'APPROVED' }, maker).canMarkPaid).toBe(false)
    expect(getVoucherActions({ ...base, type: 'GENERAL', status: 'WAITING_APPROVAL' }, maker).canMarkPaid).toBe(false)
  })
  it('without permissions nothing is offered', () => {
    expect(getVoucherActions({ ...base, status: 'DRAFT' }, { canUpdate: false, canDelete: false, canApprove: false, userId: 'x' })).toMatchObject({ canEdit: false, canSubmit: false, canDelete: false })
  })
})

describe('helpers', () => {
  it('voucherToForm maps a row back to form values (dates as yyyy-mm-dd)', () => {
    const d = { type: 'GENERAL', voucherNumber: 'V', voucherDate: '2026-12-10T00:00:00.000Z', dueDate: null, currency: 'IDR', amount: '10.00', description: null, payee: 'P',
      bankId: null, invoiceId: null, incomingPaymentId: null, outgoingPaymentId: null, outgoingInstallmentId: null, signedByName: null, acknowledgedByName: null } as unknown as VoucherDocument
    expect(voucherToForm(d)).toMatchObject({ type: 'GENERAL', voucherDate: '2026-12-10', dueDate: '', amount: '10.00', payee: 'P', description: '' })
  })
  it('buildVoucherQuery keeps only set filters', () => {
    expect(buildVoucherQuery({ type: 'GENERAL', q: ' x ', page: 2, limit: 10 })).toEqual({ type: 'GENERAL', q: 'x', page: 2, limit: 10 })
    expect(buildVoucherQuery({})).toEqual({})
  })
})
