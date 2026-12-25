// Voucher client against a mocked HTTP client with the REAL `{ success, data }` + `_id` wire shape (vouchers.controller.ts). Mock tests only.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api/client', () => h)

import { fetchVoucherList, fetchVoucherDetail, createVoucher, updateVoucher, deleteVoucher, submitVoucher, approveVoucher, rejectVoucher, markVoucherPaid } from '@/lib/api/voucher'

const row = { _id: 'v1', voucherNumber: '012/PV-PPMI/12/2026', type: 'GENERAL', status: 'DRAFT', amount: '1250.50', currency: 'IDR', voucherDate: '2026-12-10T00:00:00.000Z',
  invoice: { _id: 'i1', invoiceNumber: 'INV-1' }, outgoingPayment: { _id: 'o1', insurerName: 'MSIG' } }

describe('Voucher API (real backend contract)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('list: GET /vouchers with filters; maps _id (also nested) and pagination', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { items: [row], total: 51, page: 2, limit: 25 } })
    const res = await fetchVoucherList({ type: 'GENERAL', status: 'DRAFT', q: 'atk', page: 2, limit: 25 })
    expect(h.get).toHaveBeenCalledWith('/vouchers', { params: { type: 'GENERAL', status: 'DRAFT', q: 'atk', page: 2, limit: 25 } })
    expect(res.data[0]).toMatchObject({ id: 'v1', amount: '1250.50' })
    expect(res.data[0].invoice?.id).toBe('i1')
    expect(res.data[0].outgoingPayment?.id).toBe('o1')
    expect(res.pagination).toEqual({ page: 2, pageSize: 25, total: 51, totalPages: 3 })
  })
  it('list: tolerates an envelope without data', async () => {
    h.get.mockResolvedValueOnce({ success: true })
    expect((await fetchVoucherList()).data).toEqual([])
  })
  it('detail / create / update / delete use the real routes', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: row })
    expect((await fetchVoucherDetail('v1')).id).toBe('v1')
    expect(h.get).toHaveBeenCalledWith('/vouchers/v1')
    h.post.mockResolvedValueOnce({ success: true, data: row })
    await createVoucher({ type: 'GENERAL', amount: '1.00' })
    expect(h.post).toHaveBeenCalledWith('/vouchers', { type: 'GENERAL', amount: '1.00' })
    h.patch.mockResolvedValueOnce({ success: true, data: row })
    await updateVoucher('v1', { description: 'x' })
    expect(h.patch).toHaveBeenCalledWith('/vouchers/v1', { description: 'x' })
    h.del.mockResolvedValueOnce({ success: true })
    await deleteVoucher('v1')
    expect(h.del).toHaveBeenCalledWith('/vouchers/v1')
  })
  it('submit / approve use POST with an empty body', async () => {
    h.post.mockResolvedValue({ success: true, data: { ...row, status: 'WAITING_APPROVAL' } })
    expect((await submitVoucher('v1')).status).toBe('WAITING_APPROVAL')
    await approveVoucher('v1')
    expect(h.post).toHaveBeenNthCalledWith(1, '/vouchers/v1/submit', {})
    expect(h.post).toHaveBeenNthCalledWith(2, '/vouchers/v1/approve', {})
  })
  it('reject requires notes (trimmed) and sends { notes }', async () => {
    h.post.mockResolvedValue({ success: true, data: row })
    await rejectVoucher('v1', ' wrong bank ')
    expect(h.post).toHaveBeenCalledWith('/vouchers/v1/reject', { notes: 'wrong bank' })
    h.post.mockClear()
    await expect(rejectVoucher('v1', '  ')).rejects.toThrow(/Notes/)
    expect(h.post).not.toHaveBeenCalled()
  })
  it('mark-paid sends an ISO paidAt and requires a date', async () => {
    h.post.mockResolvedValue({ success: true, data: row })
    await markVoucherPaid('v1', '2026-12-20')
    expect(h.post).toHaveBeenCalledWith('/vouchers/v1/mark-paid', { paidAt: '2026-12-20T00:00:00.000Z' })
    await expect(markVoucherPaid('v1', '')).rejects.toThrow(/date/i)
  })
})
