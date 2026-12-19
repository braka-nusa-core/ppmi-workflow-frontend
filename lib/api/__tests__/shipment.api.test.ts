// Shipment wire-contract tests (mocked HTTP client): envelope { success, data }, `_id` keys,
// documented endpoints and DTO shapes of ppmi-workflow-backend-2 src/shipments. NOT live-API verification.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as client from '@/lib/api/client'
import {
  fetchShipmentList, fetchShipmentDetail, createShipment, updateShipment, deliverShipment, completeShipment,
  uploadShipmentDocument, deleteShipmentDocument,
} from '@/lib/api/shipment'
import { mapUpdateShipmentPayload, mapCreateShipmentPayload } from '@/lib/adapters/shipment'
import { shipmentDocumentSchema, deliverShipmentSchema, shipmentFileError } from '@/lib/validations/shipment'

vi.mock('@/lib/api/client')
const wire = (data: unknown) => ({ success: true, data })
beforeEach(() => vi.clearAllMocks())

const row = { _id: 's1', invoiceId: 'i1', courier: 'JNE', trackingNumber: 'R1', shipmentDate: '2026-11-20T00:00:00.000Z',
  receiver: null, receivedDate: null, notes: null, status: 'SHIPPED', createdAt: '2026-11-20T00:00:00.000Z', updatedAt: '' }

describe('Shipment API', () => {
  it('lists with server-side status/invoiceId/pagination only', async () => {
    vi.mocked(client.get).mockResolvedValue(wire({ items: [{ ...row, invoice: { _id: 'i1', invoiceNumber: 'INV-1' } }], total: 51, page: 2, limit: 25 }))
    const r = await fetchShipmentList({ status: 'SHIPPED', invoiceId: 'i1', page: 2, pageSize: 25 })
    expect(client.get).toHaveBeenCalledWith('/shipments', { params: { status: 'SHIPPED', invoiceId: 'i1', page: '2', limit: '25' } })
    expect(r.data[0]).toMatchObject({ id: 's1', invoiceNumber: 'INV-1', courier: 'JNE', status: 'SHIPPED', receiver: undefined })
    expect(r.pagination).toEqual({ page: 2, pageSize: 25, total: 51, totalPages: 3 })
  })

  it('tolerates an empty list payload', async () => {
    vi.mocked(client.get).mockResolvedValue({ success: true })
    const r = await fetchShipmentList()
    expect(r.data).toEqual([])
    expect(r.pagination.total).toBe(0)
  })

  it('maps detail with invoice status and documents', async () => {
    vi.mocked(client.get).mockResolvedValue(wire({ ...row, status: 'DELIVERED', receivedDate: '2026-11-25T00:00:00.000Z', receiver: 'Bp. Adam',
      invoice: { _id: 'i1', invoiceNumber: 'INV-1', status: 'PAID' },
      documents: [{ _id: 'd1', shipmentId: 's1', documentType: 'Policy', fileName: 'p.pdf', url: 'http://s/p.pdf', createdAt: '', updatedAt: '' }] }))
    const s = await fetchShipmentDetail('s1')
    expect(client.get).toHaveBeenCalledWith('/shipments/s1')
    expect(s).toMatchObject({ id: 's1', status: 'DELIVERED', receiver: 'Bp. Adam', invoiceStatus: 'PAID' })
    expect(s.documents[0]).toMatchObject({ id: 'd1', documentType: 'Policy', fileName: 'p.pdf', url: 'http://s/p.pdf' })
  })

  it('create is invoice-scoped and omits empty fields', async () => {
    vi.mocked(client.post).mockResolvedValue(wire(row))
    const r = await createShipment('i1', { courier: ' JNE ', trackingNumber: '', shipmentDate: '2026-11-20', notes: '' })
    expect(client.post).toHaveBeenCalledWith('/invoices/i1/shipments', { courier: 'JNE', shipmentDate: '2026-11-20T00:00:00.000Z' })
    expect(r).toEqual({ id: 's1' })
  })

  it('update clears emptied fields with null; deliver, complete use their endpoints', async () => {
    expect(mapUpdateShipmentPayload({ courier: '', receiver: 'X', shipmentDate: '' })).toEqual({ courier: null, receiver: 'X', shipmentDate: null })
    vi.mocked(client.patch).mockResolvedValue(wire(row))
    await updateShipment('s1', { courier: 'DHL' })
    expect(client.patch).toHaveBeenCalledWith('/shipments/s1', { courier: 'DHL' })
    vi.mocked(client.post).mockResolvedValue(wire({ ...row, status: 'DELIVERED' }))
    await deliverShipment('s1', { receivedDate: '2026-11-25', receiver: ' Bp. Adam ' })
    expect(client.post).toHaveBeenLastCalledWith('/shipments/s1/deliver', { receivedDate: '2026-11-25T00:00:00.000Z', receiver: 'Bp. Adam' })
    await completeShipment('s1')
    expect(client.post).toHaveBeenLastCalledWith('/shipments/s1/complete')
  })

  it('uploads a document as multipart (file + documentType) and deletes it', async () => {
    vi.mocked(client.post).mockResolvedValue(wire({ _id: 'd2', documentType: 'Receipt', fileName: 'r.png', url: 'http://s/r.png', createdAt: '' }))
    const d = await uploadShipmentDocument('s1', 'Receipt', new File(['x'], 'r.png', { type: 'image/png' }))
    const [url, body] = vi.mocked(client.post).mock.calls[0]
    expect(url).toBe('/shipments/s1/documents')
    expect((body as FormData).get('documentType')).toBe('Receipt')
    expect((body as FormData).get('file')).toBeInstanceOf(File)
    expect(d).toMatchObject({ id: 'd2', fileName: 'r.png' })
    vi.mocked(client.del).mockResolvedValue(wire({ _id: 'd2' }))
    await deleteShipmentDocument('s1', 'd2')
    expect(client.del).toHaveBeenCalledWith('/shipments/s1/documents/d2')
  })
})

describe('Shipment validation', () => {
  it('requires document type and received date; mirrors backend file limits', () => {
    expect(shipmentDocumentSchema.safeParse({ documentType: '  ' }).success).toBe(false)
    expect(shipmentDocumentSchema.safeParse({ documentType: 'Policy' }).success).toBe(true)
    expect(deliverShipmentSchema.safeParse({ receivedDate: '' }).success).toBe(false)
    expect(deliverShipmentSchema.safeParse({ receivedDate: '2026-11-25' }).success).toBe(true)
    expect(shipmentFileError(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).toBeNull()
    expect(shipmentFileError(new File(['x'], 'a.exe', { type: 'application/x-msdownload' }))).toMatch(/PDF/)
    expect(mapCreateShipmentPayload({})).toEqual({})
  })
})
