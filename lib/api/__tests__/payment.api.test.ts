// Incoming Payment (AR) + Payment Approval clients with the real backend wire shape (mock tests, not live).
import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api/client', () => h)

import {
  fetchPaymentList, fetchPaymentDetail, createPayment, updatePayment, uploadPaymentProof,
  verifyPayment, requestPaymentRefund, requestPaymentDelete,
} from '@/lib/api/payment'
import {
  fetchPaymentApprovals, approvePaymentRequest, rejectPaymentRequest, cancelPaymentRequest,
} from '@/lib/api/paymentApproval'

const pay = {
  _id: 'p1', invoiceId: 'i1', paymentDate: '2026-12-10T00:00:00.000Z', amount: '1250.50', currency: 'USD', paymentMethod: 'BANK_TRANSFER',
  receiptNumber: '048/HM-PPMI/X/2026', status: 'PAID', verificationStatus: 'PENDING', recordedById: 'u1', notes: null,
  bank: { _id: 'b1', name: 'BCA' }, pendingApproval: null, createdAt: '2026-12-10T00:00:00.000Z', updatedAt: '2026-12-10T00:00:00.000Z',
  invoice: { _id: 'i1', invoiceNumber: 'INV-1', currency: 'USD', status: 'PARTIALLY_PAID' },
}
const request = {
  _id: 'a1', action: 'INCOMING_REFUND', status: 'PENDING', reason: 'wrong amount', requestedById: 'u1', decidedById: null, decidedAt: null,
  decisionNotes: null, requestedBy: { _id: 'u1', fullname: 'Ayu' }, decidedBy: null, createdAt: 'x', updatedAt: 'y',
  target: { type: 'INCOMING_PAYMENT', incomingPaymentId: 'p1', invoiceId: 'i1', invoiceNumber: 'INV-1', receiptNumber: '048/HM-PPMI/X/2026',
    amount: '1250.50', currency: 'USD', paymentStatus: 'PAID', isDeleted: false },
}

describe('Incoming payments (AR)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('list: GET /invoices/:id/incoming-payments → { summary, payments }, no rounding of amounts', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { summary: { balanceDue: '3000.75', paid: '1250.50', remaining: '1750.25', status: 'PARTIALLY_PAID' }, payments: [pay] } })
    const res = await fetchPaymentList('i1', { invoiceNumber: 'INV-1', currency: 'USD' })
    expect(h.get).toHaveBeenCalledWith('/invoices/i1/incoming-payments')
    expect(res.summary).toEqual({ balanceDue: 3000.75, paid: 1250.5, remaining: 1750.25, status: 'PARTIAL' })
    expect(res.data[0]).toMatchObject({ id: 'p1', docNumber: '048/HM-PPMI/X/2026', paidAmount: 1250.5, paymentStatus: 'PAID', verificationStatus: 'PENDING', currency: 'USD' })
  })

  it('list: exposes a pending refund/delete request on the row', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { summary: { balanceDue: '1', paid: '1', remaining: '0', status: 'PAID' },
      payments: [{ ...pay, pendingApproval: { _id: 'a1', action: 'INCOMING_DELETE', reason: 'dup', requestedById: 'u1', createdAt: 'x', requestedBy: { _id: 'u1', fullname: 'Ayu' } } }] } })
    const res = await fetchPaymentList('i1')
    expect(res.data[0].pendingApproval).toMatchObject({ id: 'a1', action: 'INCOMING_DELETE', reason: 'dup', requestedByName: 'Ayu' })
  })

  it('list: tolerates an envelope without data', async () => {
    h.get.mockResolvedValueOnce({ success: true })
    const res = await fetchPaymentList('i1')
    expect(res.data).toEqual([])
  })

  it('detail: GET /incoming-payments/:id maps verification, bank and receipt', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { ...pay, verificationStatus: 'VERIFIED', verifiedBy: { _id: 'u2', fullname: 'Budi' }, verifiedAt: 'v' } })
    const d = await fetchPaymentDetail('p1')
    expect(h.get).toHaveBeenCalledWith('/incoming-payments/p1')
    expect(d).toMatchObject({ id: 'p1', receiptNumber: '048/HM-PPMI/X/2026', bankName: 'BCA', verificationStatus: 'VERIFIED', verifiedByName: 'Budi', createdBy: 'u1', paidAmount: 1250.5 })
  })

  it('create: POST /invoices/:id/incoming-payments with an exact 2-decimal string; empty receipt → omitted (auto-numbered)', async () => {
    h.post.mockResolvedValueOnce({ success: true, data: { _id: 'p2' } })
    h.get.mockResolvedValueOnce({ success: true, data: { ...pay, _id: 'p2' } })
    const d = await createPayment({ invoiceId: 'i1', paidDate: '2026-12-10', paidAmount: 1250.5, paymentMethod: 'BANK_TRANSFER', receiptNumber: '  ' })
    expect(h.post).toHaveBeenCalledWith('/invoices/i1/incoming-payments', {
      paymentDate: '2026-12-10T00:00:00.000Z', amount: '1250.50', paymentMethod: 'BANK_TRANSFER', bankId: undefined, receiptNumber: undefined, notes: undefined,
    })
    expect(d.id).toBe('p2')
  })

  it('create: refuses more than 2 decimals / zero before sending', async () => {
    await expect(createPayment({ invoiceId: 'i1', paidDate: '2026-12-10', paidAmount: 10.005, paymentMethod: 'X' })).rejects.toThrow(/2 decimal/)
    await expect(createPayment({ invoiceId: 'i1', paidDate: '2026-12-10', paidAmount: 0, paymentMethod: 'X' })).rejects.toThrow()
    expect(h.post).not.toHaveBeenCalled()
  })

  it('update: PATCH /incoming-payments/:id sends only the changed fields', async () => {
    h.patch.mockResolvedValueOnce({ success: true, data: { _id: 'p1' } })
    h.get.mockResolvedValueOnce({ success: true, data: pay })
    await updatePayment('p1', { paidAmount: 10.25, notes: '' })
    expect(h.patch).toHaveBeenCalledWith('/incoming-payments/p1', { amount: '10.25', notes: null })
  })

  it('proof: multipart POST …/proof', async () => {
    h.post.mockResolvedValueOnce({ success: true, data: { ...pay, proofOfPaymentUrl: 'http://x/p.pdf' } })
    const r = await uploadPaymentProof('p1', new File(['x'], 'p.pdf'))
    const [url, body, cfg] = h.post.mock.calls[0]
    expect(url).toBe('/incoming-payments/p1/proof')
    expect((body as FormData).get('file')).toBeInstanceOf(File)
    expect(cfg).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
    expect(r.proofUrl).toBe('http://x/p.pdf')
  })

  it('verify: POST …/verify { status, notes? }; REJECTED needs notes', async () => {
    h.post.mockResolvedValue({ success: true, data: { ...pay, verificationStatus: 'VERIFIED' } })
    const d = await verifyPayment('p1', 'VERIFIED')
    expect(h.post).toHaveBeenCalledWith('/incoming-payments/p1/verify', { status: 'VERIFIED' })
    expect(d.verificationStatus).toBe('VERIFIED')
    await verifyPayment('p1', 'REJECTED', ' wrong bank ')
    expect(h.post).toHaveBeenLastCalledWith('/incoming-payments/p1/verify', { status: 'REJECTED', notes: 'wrong bank' })
    h.post.mockClear()
    await expect(verifyPayment('p1', 'REJECTED', '  ')).rejects.toThrow(/Notes/)
    expect(h.post).not.toHaveBeenCalled()
  })

  it('refund: POST …/refund { reason } returns an approval REQUEST (not a refund); blank reason is refused', async () => {
    h.post.mockResolvedValueOnce({ success: true, data: request })
    const r = await requestPaymentRefund('p1', '  wrong amount ')
    expect(h.post).toHaveBeenCalledWith('/incoming-payments/p1/refund', { reason: 'wrong amount' })
    expect(r).toMatchObject({ id: 'a1', action: 'INCOMING_REFUND', status: 'PENDING', requestedByName: 'Ayu' })
    h.post.mockClear()
    await expect(requestPaymentRefund('p1', '   ')).rejects.toThrow(/reason/i)
    expect(h.post).not.toHaveBeenCalled()
  })

  it('delete: DELETE with body { reason } returns an approval REQUEST; blank reason is refused', async () => {
    h.del.mockResolvedValueOnce({ success: true, data: { ...request, action: 'INCOMING_DELETE' } })
    const r = await requestPaymentDelete('p1', 'duplicate')
    expect(h.del).toHaveBeenCalledWith('/incoming-payments/p1', { data: { reason: 'duplicate' } })
    expect(r.action).toBe('INCOMING_DELETE')
    h.del.mockClear()
    await expect(requestPaymentDelete('p1', '')).rejects.toThrow(/reason/i)
    expect(h.del).not.toHaveBeenCalled()
  })
})

describe('Payment approvals', () => {
  beforeEach(() => vi.clearAllMocks())

  it('list: GET /payment-approvals with filters; flattens the target', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { items: [request], total: 1, page: 1, limit: 100 } })
    const res = await fetchPaymentApprovals({ status: 'PENDING', limit: 100 })
    expect(h.get).toHaveBeenCalledWith('/payment-approvals', { params: { status: 'PENDING', limit: 100 } })
    expect(res.data[0]).toMatchObject({ id: 'a1', targetKind: 'INCOMING_PAYMENT', amount: '1250.50', targetHref: '/dashboard/invoice/i1' })
    expect(res.data[0].targetLabel).toContain('INV-1')
    expect(res.pagination).toMatchObject({ total: 1, totalPages: 1 })
  })

  it('list: outgoing installment target links to the policy', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { items: [{ ...request, action: 'OUTGOING_INSTALLMENT_DELETE', target: {
      type: 'OUTGOING_INSTALLMENT', outgoingInstallmentId: 'n1', outgoingPaymentId: 'o1', installmentOrder: 2, amount: '500.00', currency: 'IDR',
      dueDate: null, paymentDate: 'x', insuranceCompanyName: 'MSIG', policyId: 'pol1', policyNumber: 'POL-1' } }], total: 1, page: 1, limit: 50 } })
    const res = await fetchPaymentApprovals()
    expect(res.data[0]).toMatchObject({ targetKind: 'OUTGOING_INSTALLMENT', targetHref: '/dashboard/policy/pol1' })
    expect(res.data[0].targetLabel).toContain('MSIG')
  })

  it('approve / reject / cancel use the real routes; reject needs notes', async () => {
    h.post.mockResolvedValue({ success: true, data: { ...request, status: 'APPROVED' } })
    await approvePaymentRequest('a1')
    await approvePaymentRequest('a1', ' ok ')
    await rejectPaymentRequest('a1', ' no ')
    await cancelPaymentRequest('a1')
    expect(h.post).toHaveBeenNthCalledWith(1, '/payment-approvals/a1/approve', {})
    expect(h.post).toHaveBeenNthCalledWith(2, '/payment-approvals/a1/approve', { notes: 'ok' })
    expect(h.post).toHaveBeenNthCalledWith(3, '/payment-approvals/a1/reject', { notes: 'no' })
    expect(h.post).toHaveBeenNthCalledWith(4, '/payment-approvals/a1/cancel', {})
    h.post.mockClear()
    await expect(rejectPaymentRequest('a1', ' ')).rejects.toThrow(/Notes/)
    expect(h.post).not.toHaveBeenCalled()
  })
})
