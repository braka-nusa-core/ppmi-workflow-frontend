// Invoice API tests
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { fetchInvoiceDraft, createInvoice, fetchInvoiceList, fetchInvoiceDetail, updateInvoice, previewInvoice } from '@/lib/api/invoice'
import * as client from '@/lib/api/client'

vi.mock('@/lib/api/client')

describe('Invoice API', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  describe('fetchInvoiceDraft', () => {
    it('calls GET /request-invoices/:id/invoice-draft', async () => {
      const mockDraft = {
        requestInvoiceId: 'rfi-1',
        policyId: 'pol-1',
        quotationId: 'qs-1',
        invoiceNumber: 'INV-001',
        issueDate: '2026-12-06',
        dueDate: '2026-12-20',
        currency: 'IDR' as const,
        billToName: 'Test Client',
        items: [],
        grossPremium: '1000000',
        balanceDue: '1000000',
        amountInWords: 'one million',
      }
      vi.mocked(client.get).mockResolvedValue(mockDraft)

      const result = await fetchInvoiceDraft('rfi-1')

      expect(client.get).toHaveBeenCalledWith('/request-invoices/rfi-1/invoice-draft')
      expect(result).toEqual(mockDraft)
    })
  })

  describe('previewInvoice', () => {
    it('calls POST /invoices/preview', async () => {
      const payload = {
        issueDate: new Date('2026-12-06'),
        currency: 'IDR' as const,
        billToName: 'Test Client',
        items: [{ description: 'Premium' }],
      }
      const mockPreview = {
        items: [{ description: 'Premium' }],
        grossPremium: '1000000',
        balanceDue: '1000000',
        amountInWords: 'one million',
      }
      vi.mocked(client.post).mockResolvedValue(mockPreview)

      const result = await previewInvoice(payload)

      expect(client.post).toHaveBeenCalledWith('/invoices/preview', payload)
      expect(result).toEqual(mockPreview)
    })
  })

  describe('createInvoice', () => {
    it('calls POST /request-invoices/:id/invoices', async () => {
      const payload = {
        issueDate: new Date('2026-12-06'),
        currency: 'IDR' as const,
        billToName: 'Test Client',
        items: [{ description: 'Premium' }],
      }
      const mockInvoice = {
        id: 'inv-1',
        requestInvoiceId: 'rfi-1',
        invoiceNumber: 'INV-001',
        status: 'UNPAID' as const,
        currency: 'IDR' as const,
        items: [],
        documents: [],
        issueDate: '2026-12-06',
        dueDate: '2026-12-20',
        createdAt: '2026-12-06',
        updatedAt: '2026-12-06',
      }
      vi.mocked(client.post).mockResolvedValue(mockInvoice)

      const result = await createInvoice('rfi-1', payload)

      expect(client.post).toHaveBeenCalledWith('/request-invoices/rfi-1/invoices', payload)
      expect(result).toEqual(mockInvoice)
    })
  })

  describe('fetchInvoiceList', () => {
    it('calls GET /invoices with filters', async () => {
      const filters = { status: 'UNPAID' as const, page: 1, limit: 50 }
      const mockResponse = { items: [], total: 0, page: 1, limit: 50 }
      vi.mocked(client.get).mockResolvedValue(mockResponse)

      const result = await fetchInvoiceList(filters)

      expect(client.get).toHaveBeenCalledWith('/invoices', {
        params: { status: 'UNPAID', page: '1', limit: '50' },
      })
      expect(result).toEqual(mockResponse)
    })

    it('returns items array in response (not nested in data)', async () => {
      const mockResponse = {
        items: [
          {
            id: 'inv-1',
            requestInvoiceId: 'rfi-1',
            invoiceNumber: 'INV-001',
            status: 'UNPAID' as const,
            currency: 'IDR' as const,
            issueDate: '2026-12-06',
            dueDate: '2026-12-20',
            createdAt: '2026-12-06',
          },
        ],
        total: 1,
        page: 1,
        limit: 50,
      }
      vi.mocked(client.get).mockResolvedValue(mockResponse)

      const result = await fetchInvoiceList()

      expect(result).toHaveProperty('items')
      expect(result.items).toBeInstanceOf(Array)
      expect(result.items.length).toBe(1)
      expect(result.total).toBe(1)
    })
  })

  describe('fetchInvoiceDetail', () => {
    it('calls GET /invoices/:id', async () => {
      const mockInvoice = {
        id: 'inv-1',
        requestInvoiceId: 'rfi-1',
        invoiceNumber: 'INV-001',
        status: 'UNPAID' as const,
        currency: 'IDR' as const,
        items: [],
        documents: [],
        issueDate: '2026-12-06',
        dueDate: '2026-12-20',
        createdAt: '2026-12-06',
        updatedAt: '2026-12-06',
      }
      vi.mocked(client.get).mockResolvedValue(mockInvoice)

      const result = await fetchInvoiceDetail('inv-1')

      expect(client.get).toHaveBeenCalledWith('/invoices/inv-1')
      expect(result).toEqual(mockInvoice)
    })
  })

  describe('updateInvoice', () => {
    it('calls PATCH /invoices/:id', async () => {
      const payload = { billToName: 'Updated Client' }
      const mockInvoice = {
        id: 'inv-1',
        requestInvoiceId: 'rfi-1',
        invoiceNumber: 'INV-001',
        status: 'UNPAID' as const,
        currency: 'IDR' as const,
        billToName: 'Updated Client',
        items: [],
        documents: [],
        issueDate: '2026-12-06',
        dueDate: '2026-12-20',
        createdAt: '2026-12-06',
        updatedAt: '2026-12-06',
      }
      vi.mocked(client.patch).mockResolvedValue(mockInvoice)

      const result = await updateInvoice('inv-1', payload)

      expect(client.patch).toHaveBeenCalledWith('/invoices/inv-1', payload)
      expect(result).toEqual(mockInvoice)
    })
  })
})
