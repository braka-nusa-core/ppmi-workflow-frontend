// Outgoing Payment (AP) + Bank clients with the real backend wire shape (mock tests, not live).
import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api/client', () => h)

import {
  fetchOutgoingPaymentList, fetchOutgoingPaymentDetail, createOutgoingPayment, updateOutgoingPayment, deleteOutgoingPayment,
  createOutgoingInstallment, updateOutgoingInstallment, payOutgoingInstallment, uploadOutgoingInstallmentProof, deleteOutgoingInstallment,
} from '@/lib/api/outgoingPayment'
import { fetchBankList } from '@/lib/api/bank'

const inst = (o = {}) => ({ _id: 'n1', outgoingPaymentId: 'o1', installmentOrder: 1, amount: '500.00', dueDate: '2026-12-31T00:00:00.000Z',
  paymentDate: null, proofOfPaymentUrl: null, notes: null, isPaid: false, isOverdue: false, pendingApproval: null, createdAt: 'x', updatedAt: 'y', ...o })
const payment = { _id: 'o1', policyParticipantId: 'pp1', amount: '1000.00', currency: 'IDR', notes: null, status: 'PARTIAL_PAYMENT', paid: '500.00', planned: '500.00',
  installments: [inst({ paymentDate: '2026-12-01T00:00:00.000Z', isPaid: true }), inst({ _id: 'n2', installmentOrder: 2 })], createdAt: 'x', updatedAt: 'y' }
const list = { policyId: 'pol1', invoice: { _id: 'i1', invoiceNumber: 'INV-1', currency: 'IDR', nettPremium: '1000.00' },
  participants: [{ _id: 'pp1', quotationId: 'q1', orderNo: 1, role: 'LEADER', share: '60.00', suggestedAmount: '1000.00',
    insuranceCompany: { _id: 'c1', name: 'MSIG' }, outgoingPayment: payment, createdAt: 'x' }] }

describe('Outgoing payments (AP)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('list: GET /policies/:id/outgoing-payments maps ids, share and installment flags', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: list })
    const res = await fetchOutgoingPaymentList('pol1')
    expect(h.get).toHaveBeenCalledWith('/policies/pol1/outgoing-payments')
    const p = res.participants[0]
    expect(p).toMatchObject({ id: 'pp1', share: 60, insuranceCompany: { id: 'c1', name: 'MSIG' } })
    expect(p.outgoingPayment?.installments[0]).toMatchObject({ id: 'n1', isPaid: true })
    expect(p.outgoingPayment?.installments[1]).toMatchObject({ id: 'n2', isPaid: false, dueDate: '2026-12-31T00:00:00.000Z' })
    expect(p.outgoingPayment?.installments[1].paymentDate).toBeUndefined() // paymentDate is optional
  })

  it('detail is derived from the policy list; unknown id throws', async () => {
    h.get.mockResolvedValue({ success: true, data: list })
    expect((await fetchOutgoingPaymentDetail('pol1', 'o1')).paid).toBe('500.00')
    await expect(fetchOutgoingPaymentDetail('pol1', 'nope')).rejects.toThrow(/not found/)
  })

  it('create payment sends an exact 2-decimal amount string', async () => {
    h.post.mockResolvedValueOnce({ success: true, data: { _id: 'o9' } })
    expect(await createOutgoingPayment('pol1', { policyParticipantId: 'pp1', amount: 1000.5, notes: ' n ' })).toEqual({ id: 'o9' })
    expect(h.post).toHaveBeenCalledWith('/policies/pol1/outgoing-payments', { policyParticipantId: 'pp1', amount: '1000.50', currency: undefined, notes: 'n' })
    await expect(createOutgoingPayment('pol1', { policyParticipantId: 'pp1', amount: 1.005 })).rejects.toThrow(/2 decimal/)
  })

  it('update / delete payment', async () => {
    h.patch.mockResolvedValueOnce({ success: true, data: payment })
    const u = await updateOutgoingPayment('o1', { amount: 900 })
    expect(h.patch).toHaveBeenCalledWith('/outgoing-payments/o1', { amount: '900.00' })
    expect(u.id).toBe('o1')
    h.del.mockResolvedValueOnce({ success: true, data: { _id: 'o1', deletedInstallments: 2 } })
    expect(await deleteOutgoingPayment('o1')).toEqual({ id: 'o1', deletedInstallments: 2 })
    expect(h.del).toHaveBeenCalledWith('/outgoing-payments/o1')
  })

  describe('installments', () => {
    it('planned: dueDate only — paymentDate is optional and not sent', async () => {
      h.post.mockResolvedValueOnce({ success: true, data: inst() })
      const i = await createOutgoingInstallment('o1', { amount: 500, dueDate: '2026-12-31' })
      expect(h.post).toHaveBeenCalledWith('/outgoing-payments/o1/installments', { amount: '500.00', dueDate: '2026-12-31T00:00:00.000Z', paymentDate: undefined, notes: undefined })
      expect(i).toMatchObject({ id: 'n1', isPaid: false })
    })
    it('needs a due date or a payment date', async () => {
      await expect(createOutgoingInstallment('o1', { amount: 500 })).rejects.toThrow(/date/i)
      expect(h.post).not.toHaveBeenCalled()
    })
    it('update (planned) and pay', async () => {
      h.patch.mockResolvedValueOnce({ success: true, data: inst({ amount: '400.00' }) })
      await updateOutgoingInstallment('n1', { amount: 400, dueDate: '2027-01-15', notes: null })
      expect(h.patch).toHaveBeenCalledWith('/outgoing-installments/n1', { amount: '400.00', dueDate: '2027-01-15T00:00:00.000Z', notes: null })
      h.post.mockResolvedValueOnce({ success: true, data: inst({ paymentDate: '2026-12-20T00:00:00.000Z', isPaid: true }) })
      const paid = await payOutgoingInstallment('n1', '2026-12-20')
      expect(h.post).toHaveBeenCalledWith('/outgoing-installments/n1/pay', { paymentDate: '2026-12-20T00:00:00.000Z' })
      expect(paid.isPaid).toBe(true)
      await expect(payOutgoingInstallment('n1', '')).rejects.toThrow(/date/i)
    })
    it('proof: multipart POST …/proof', async () => {
      h.post.mockResolvedValueOnce({ success: true, data: inst({ proofOfPaymentUrl: 'http://x/p.pdf' }) })
      expect((await uploadOutgoingInstallmentProof('n1', new File(['x'], 'p.pdf'))).proofUrl).toBe('http://x/p.pdf')
      expect(h.post.mock.calls[0][2]).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
    })
    it('delete planned: removed at once (no reason sent)', async () => {
      h.del.mockResolvedValueOnce({ success: true, data: { _id: 'n2', deleted: true, approvalRequest: null } })
      expect(await deleteOutgoingInstallment('n2')).toEqual({ deleted: true, approvalRequest: null })
      expect(h.del).toHaveBeenCalledWith('/outgoing-installments/n2', { data: {} })
    })
    it('delete PAID: sends the reason and returns an approval request, nothing deleted', async () => {
      h.del.mockResolvedValueOnce({ success: true, data: { _id: 'n1', deleted: false, approvalRequest: {
        _id: 'a2', action: 'OUTGOING_INSTALLMENT_DELETE', status: 'PENDING', reason: 'paid twice', requestedById: 'u1',
        requestedBy: { _id: 'u1', fullname: 'Ayu' }, decidedBy: null, target: null, createdAt: 'x', updatedAt: 'y' } } })
      const res = await deleteOutgoingInstallment('n1', ' paid twice ')
      expect(h.del).toHaveBeenCalledWith('/outgoing-installments/n1', { data: { reason: 'paid twice' } })
      expect(res.deleted).toBe(false)
      expect(res.approvalRequest).toMatchObject({ id: 'a2', status: 'PENDING', reason: 'paid twice' })
    })
  })
})

describe('Banks', () => {
  beforeEach(() => vi.clearAllMocks())
  it('GET /banks opens the envelope and maps name → bankName, ids and nullable fields', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: [{ _id: 'b1', name: 'BCA', accountNumber: null, accountName: 'PPMI', branch: null, currency: 'USD', createdAt: 'x', updatedAt: 'y' }] })
    const res = await fetchBankList({ currency: 'USD', q: 'bc' })
    expect(h.get).toHaveBeenCalledWith('/banks', { params: { currency: 'USD', q: 'bc' } })
    expect(res.data[0]).toMatchObject({ id: 'b1', bankName: 'BCA', accountNumber: '', accountName: 'PPMI', currency: 'USD' })
  })
  it('tolerates an envelope without data', async () => {
    h.get.mockResolvedValueOnce({ success: true })
    expect((await fetchBankList()).data).toEqual([])
  })
})
