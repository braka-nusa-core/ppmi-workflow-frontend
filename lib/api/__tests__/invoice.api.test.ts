// Invoice API against a mocked HTTP client with the REAL `{ success, data }` + `_id` wire shape
// (invoices.controller.ts, invoice-installments.controller.ts). Mock tests only — not a live backend verification.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api/client', () => h)

import {
  fetchInvoiceDraft, previewInvoice, createInvoice, fetchInvoiceList, fetchInvoiceDetail, updateInvoice,
  fetchInvoiceInstallments, replaceInvoiceInstallments, generateInvoiceInstallments, deleteInvoiceInstallments,
} from '@/lib/api/invoice'

const sched = {
  invoiceId: 'i1', currency: 'IDR', balanceDue: '1000.00', paidAmount: '0.00', scheduledTotal: '1000.00', isBalanced: true,
  installments: [{ _id: 'n1', installmentOrder: 1, dueDate: '2026-12-31T00:00:00.000Z', amount: '1000.00', paidAmount: '0.00',
    outstanding: '1000.00', status: 'UNPAID', isOverdue: false }],
}

describe('Invoice API (real backend contract)', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('draft (one invoice per vessel)', () => {
    it('GET …/invoice-draft without vesselId sends no query', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { requestInvoiceId: 'r1', vesselId: 'v1', vesselName: 'MV A', vessels: [] } })
      const d = await fetchInvoiceDraft('r1')
      expect(h.get).toHaveBeenCalledWith('/request-invoices/r1/invoice-draft', { params: undefined })
      expect(d.vesselId).toBe('v1')
    })
    it('passes ?vesselId and maps vessel candidates (_id → id)', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { requestInvoiceId: 'r1', vesselId: 'v2', vesselName: 'MV B',
        vessels: [{ vesselId: 'v1', name: 'MV A', invoiceId: 'i1', invoiceNumber: 'INV-1' }, { vesselId: 'v2', name: 'MV B', invoiceId: null, invoiceNumber: null }] } })
      const d = await fetchInvoiceDraft('r1', 'v2')
      expect(h.get).toHaveBeenCalledWith('/request-invoices/r1/invoice-draft', { params: { vesselId: 'v2' } })
      expect(d.vessels[0]).toMatchObject({ vesselId: 'v1', invoiceNumber: 'INV-1' })
      expect(d.vessels[1].invoiceId).toBeNull()
    })
  })

  it('preview: POST /invoices/preview and opens the envelope', async () => {
    h.post.mockResolvedValueOnce({ success: true, data: { grossPremium: '10.00', items: [] } })
    expect((await previewInvoice({} as never)).grossPremium).toBe('10.00')
    expect(h.post).toHaveBeenCalledWith('/invoices/preview', {})
  })

  describe('createInvoice', () => {
    it('POST /request-invoices/:id/invoices with the vessel and maps the id', async () => {
      h.post.mockResolvedValueOnce({ success: true, data: { _id: 'i9', invoiceNumber: 'INV-9', vesselId: 'v1' } })
      const inv = await createInvoice('r1', { vesselId: 'v1' } as never)
      expect(h.post).toHaveBeenCalledWith('/request-invoices/r1/invoices', { vesselId: 'v1' })
      expect(inv).toMatchObject({ id: 'i9', vesselId: 'v1' })
    })
  })

  describe('fetchInvoiceList', () => {
    it('GET /invoices with filters incl. vesselId', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { items: [], total: 0, page: 1, limit: 50 } })
      await fetchInvoiceList({ status: 'UNPAID', currency: 'USD', q: 'x', requestInvoiceId: 'r1', vesselId: 'v1', page: 2, limit: 10 })
      expect(h.get).toHaveBeenCalledWith('/invoices', { params: { status: 'UNPAID', currency: 'USD', q: 'x', requestInvoiceId: 'r1', vesselId: 'v1', page: '2', limit: '10' } })
    })
    it('opens the envelope and maps _id of items', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { items: [{ _id: 'i1', invoiceNumber: 'INV-1' }], total: 1, page: 1, limit: 50 } })
      const res = await fetchInvoiceList()
      expect(res.items[0]).toMatchObject({ id: 'i1', invoiceNumber: 'INV-1' })
      expect(res.total).toBe(1)
    })
    it('tolerates an envelope without data', async () => {
      h.get.mockResolvedValueOnce({ success: true })
      expect((await fetchInvoiceList()).items).toEqual([])
    })
  })

  it('detail: GET /invoices/:id keeps policy.periodStart', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { _id: 'i1', policy: { _id: 'p1', periodStart: '2026-12-01T00:00:00.000Z' }, vesselName: 'MV A' } })
    const inv = await fetchInvoiceDetail('i1')
    expect(h.get).toHaveBeenCalledWith('/invoices/i1')
    expect(inv.id).toBe('i1')
    expect(inv.policy?.periodStart).toBe('2026-12-01T00:00:00.000Z')
  })

  it('update: PATCH /invoices/:id', async () => {
    h.patch.mockResolvedValueOnce({ success: true, data: { _id: 'i1' } })
    await updateInvoice('i1', { notes: 'n' })
    expect(h.patch).toHaveBeenCalledWith('/invoices/i1', { notes: 'n' })
  })

  describe('installments (max 4)', () => {
    it('GET /invoices/:id/installments maps rows', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: sched })
      const s = await fetchInvoiceInstallments('i1')
      expect(h.get).toHaveBeenCalledWith('/invoices/i1/installments')
      expect(s.installments[0]).toMatchObject({ id: 'n1', status: 'UNPAID' })
      expect(s.isBalanced).toBe(true)
    })
    it('PUT sends exact 2-decimal strings and ISO dates', async () => {
      h.put.mockResolvedValueOnce({ success: true, data: sched })
      await replaceInvoiceInstallments('i1', [{ dueDate: '2026-12-31', amount: '500' }, { dueDate: '2027-01-31', amount: '500.5', notes: ' x ' }])
      expect(h.put).toHaveBeenCalledWith('/invoices/i1/installments', { installments: [
        { dueDate: '2026-12-31T00:00:00.000Z', amount: '500.00' },
        { dueDate: '2027-01-31T00:00:00.000Z', amount: '500.50', notes: 'x' },
      ] })
    })
    it('refuses 0, 5 rows and more than 2 decimals before sending', async () => {
      await expect(replaceInvoiceInstallments('i1', [])).rejects.toThrow()
      await expect(replaceInvoiceInstallments('i1', Array.from({ length: 5 }, () => ({ dueDate: '2026-12-31', amount: '1' })))).rejects.toThrow()
      await expect(replaceInvoiceInstallments('i1', [{ dueDate: '2026-12-31', amount: '1.005' }])).rejects.toThrow(/2 decimal/)
      expect(h.put).not.toHaveBeenCalled()
    })
    it('generate: POST …/generate { count, startDate? } and refuses count outside 1..4', async () => {
      h.post.mockResolvedValue({ success: true, data: sched })
      await generateInvoiceInstallments('i1', 3)
      await generateInvoiceInstallments('i1', 2, '2026-12-31')
      expect(h.post).toHaveBeenNthCalledWith(1, '/invoices/i1/installments/generate', { count: 3 })
      expect(h.post).toHaveBeenNthCalledWith(2, '/invoices/i1/installments/generate', { count: 2, startDate: '2026-12-31T00:00:00.000Z' })
      await expect(generateInvoiceInstallments('i1', 5)).rejects.toThrow()
      await expect(generateInvoiceInstallments('i1', 0)).rejects.toThrow()
    })
    it('DELETE /invoices/:id/installments', async () => {
      h.del.mockResolvedValueOnce({ success: true })
      await deleteInvoiceInstallments('i1')
      expect(h.del).toHaveBeenCalledWith('/invoices/i1/installments')
    })
  })
})
