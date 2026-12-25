// Shipment wire-contract tests (mocked HTTP client): envelope { success, data }, `_id` keys, endpoints and DTO shapes of
// ppmi-workflow-backend-2 src/shipments (shipments.controller/service/constants). NOT live-API verification.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as client from '@/lib/api/client'
import {
  fetchShipmentList, fetchShipmentDetail, createShipment, updateShipment, deliverShipment, completeShipment,
  uploadShipmentDocument, deleteShipmentDocument, addShipmentInvoices, removeShipmentInvoice,
} from '@/lib/api/shipment'
import { mapUpdateShipmentPayload, mapCreateShipmentPayload } from '@/lib/adapters/shipment'
import { shipmentDocumentSchema, deliverShipmentSchema, shipmentFileError, createShipmentSchema } from '@/lib/validations/shipment'
import { SHIPMENT_DOCUMENT_TYPES, missingRequirements, parseCompletionProblems, documentTypeLabel } from '@/lib/shipmentDocuments'

vi.mock('@/lib/api/client')
const wire = (data: unknown) => ({ success: true, data })
beforeEach(() => vi.clearAllMocks())

// Prisma Shipment row: NO invoiceId column — invoices come through the ShipmentInvoice link.
const row = { _id: 's1', courier: 'JNE', trackingNumber: 'R1', shipmentDate: '2026-11-20T00:00:00.000Z', receiver: null, receiverAddress: null,
  receivedDate: null, notes: null, status: 'SHIPPED', createdAt: '2026-11-20T00:00:00.000Z', updatedAt: '' }
const inv = (n: string, status = 'PAID') => ({ _id: `i-${n}`, invoiceNumber: `INV-${n}`, status, vesselName: `MV ${n}` })

describe('Shipment API', () => {
  it('lists with server-side status/invoiceId/pagination only and maps every invoice', async () => {
    vi.mocked(client.get).mockResolvedValue(wire({ items: [{ ...row, invoices: [inv('1'), inv('2', 'UNPAID')], invoice: { _id: 'i-1', invoiceNumber: 'INV-1' } }], total: 51, page: 2, limit: 25 }))
    const r = await fetchShipmentList({ status: 'SHIPPED', invoiceId: 'i-1', page: 2, pageSize: 25 })
    expect(client.get).toHaveBeenCalledWith('/shipments', { params: { status: 'SHIPPED', invoiceId: 'i-1', page: '2', limit: '25' } })
    expect(r.data[0]).toMatchObject({ id: 's1', invoiceId: 'i-1', invoiceNumber: 'INV-1', courier: 'JNE', trackingNumber: 'R1', status: 'SHIPPED', receiver: undefined })
    expect(r.data[0].invoices.map((i) => i.invoiceNumber)).toEqual(['INV-1', 'INV-2'])
    expect(r.pagination).toEqual({ page: 2, pageSize: 25, total: 51, totalPages: 3 })
  })

  it('falls back to the single `invoice` field (transition) and tolerates an empty list', async () => {
    vi.mocked(client.get).mockResolvedValueOnce(wire({ items: [{ ...row, invoice: { _id: 'i1', invoiceNumber: 'INV-1' } }], total: 1, page: 1, limit: 25 }))
    expect((await fetchShipmentList()).data[0].invoices).toEqual([{ id: 'i1', invoiceNumber: 'INV-1', status: undefined, vesselName: undefined }])
    vi.mocked(client.get).mockResolvedValueOnce({ success: true })
    const r = await fetchShipmentList()
    expect(r.data).toEqual([])
    expect(r.pagination.total).toBe(0)
  })

  it('shows resi / receiver / received date from the delivered shipment', async () => {
    vi.mocked(client.get).mockResolvedValue(wire({ ...row, status: 'DELIVERED', receivedDate: '2026-11-25T00:00:00.000Z', receiver: 'Bp. Adam', invoices: [inv('1')] }))
    const s = await fetchShipmentDetail('s1')
    expect(s).toMatchObject({ trackingNumber: 'R1', receiver: 'Bp. Adam', receivedDate: '2026-11-25T00:00:00.000Z' })
  })

  it('maps detail: invoices, documents, checklist and completeness', async () => {
    vi.mocked(client.get).mockResolvedValue(wire({ ...row, status: 'DELIVERED', invoices: [inv('1'), inv('2', 'UNPAID')], documents: [
      { _id: 'd1', shipmentId: 's1', documentType: 'POLICY', fileName: 'p.pdf', url: 'http://s/p.pdf', createdAt: '', updatedAt: '' }],
      checklist: [{ documentType: 'RFI', required: true, uploaded: false, alternatives: [], satisfied: false },
        { documentType: 'POLICY', required: true, uploaded: true, alternatives: ['COVER_NOTE'], satisfied: true }], isDocumentComplete: false }))
    const s = await fetchShipmentDetail('s1')
    expect(client.get).toHaveBeenCalledWith('/shipments/s1')
    expect(s.invoices).toHaveLength(2)
    expect(s.invoiceStatus).toBe('PAID')
    expect(s.documents[0]).toMatchObject({ id: 'd1', documentType: 'POLICY', fileName: 'p.pdf' })
    expect(s.checklist).toHaveLength(2)
    expect(s.isDocumentComplete).toBe(false)
  })

  it('create posts to /shipments with invoiceIds (deduplicated) and omits empty fields', async () => {
    vi.mocked(client.post).mockResolvedValue(wire(row))
    const r = await createShipment({ invoiceIds: ['i1', 'i2', 'i1'], courier: ' JNE ', trackingNumber: '', shipmentDate: '2026-11-20', notes: '' })
    expect(client.post).toHaveBeenCalledWith('/shipments', { invoiceIds: ['i1', 'i2'], courier: 'JNE', shipmentDate: '2026-11-20T00:00:00.000Z' })
    expect(r).toEqual({ id: 's1' })
    await expect(createShipment({ invoiceIds: [] })).rejects.toThrow(/invoice/i)
  })

  it('adds and removes invoices with the real routes', async () => {
    vi.mocked(client.post).mockResolvedValue(wire(row))
    vi.mocked(client.del).mockResolvedValue({ success: true })
    await addShipmentInvoices('s1', ['i3', 'i3'])
    expect(client.post).toHaveBeenCalledWith('/shipments/s1/invoices', { invoiceIds: ['i3'] })
    await removeShipmentInvoice('s1', 'i3')
    expect(client.del).toHaveBeenCalledWith('/shipments/s1/invoices/i3')
    await expect(addShipmentInvoices('s1', [])).rejects.toThrow()
  })

  it('update clears emptied fields with null; deliver (receipt) and complete use their endpoints', async () => {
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

  it('uploads a document as multipart (file + documentType enum) with the multipart header, and deletes it', async () => {
    vi.mocked(client.post).mockResolvedValue(wire({ _id: 'd2', documentType: 'CN_DN', fileName: 'r.png', url: 'http://s/r.png', createdAt: '' }))
    const d = await uploadShipmentDocument('s1', 'CN_DN', new File(['x'], 'r.png', { type: 'image/png' }))
    const [url, body, cfg] = vi.mocked(client.post).mock.calls[0]
    expect(url).toBe('/shipments/s1/documents')
    expect((body as FormData).get('documentType')).toBe('CN_DN')
    expect((body as FormData).get('file')).toBeInstanceOf(File)
    expect(cfg).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
    expect(d).toMatchObject({ id: 'd2', fileName: 'r.png' })
    vi.mocked(client.del).mockResolvedValue(wire({ _id: 'd2' }))
    await deleteShipmentDocument('s1', 'd2')
    expect(client.del).toHaveBeenCalledWith('/shipments/s1/documents/d2')
  })

  it('refuses a free-text document type before sending', async () => {
    await expect(uploadShipmentDocument('s1', 'Receipt' as never, new File(['x'], 'r.png'))).rejects.toThrow(/document type/i)
    expect(client.post).not.toHaveBeenCalled()
  })
})

describe('Shipment documents and blockers', () => {
  it('document types are exactly the backend enum', () => {
    expect([...SHIPMENT_DOCUMENT_TYPES]).toEqual(['RFI', 'CN_DN', 'COVER_NOTE', 'POLICY', 'INVOICE', 'OTHER'])
    expect(documentTypeLabel('CN_DN')).toBe('CN / DN')
    expect(documentTypeLabel('legacy text')).toBe('legacy text')
  })

  it('missingRequirements: RFI, CN/DN, and Cover Note OR Policy', () => {
    const none = [
      { documentType: 'RFI', required: true, uploaded: false, satisfied: false, alternatives: [] },
      { documentType: 'CN_DN', required: true, uploaded: false, satisfied: false, alternatives: [] },
      { documentType: 'COVER_NOTE', required: true, uploaded: false, satisfied: false, alternatives: ['POLICY'] },
      { documentType: 'POLICY', required: true, uploaded: false, satisfied: false, alternatives: ['COVER_NOTE'] },
      { documentType: 'INVOICE', required: false, uploaded: false, satisfied: true, alternatives: [] },
    ]
    expect(missingRequirements(none)).toEqual(['RFI', 'CN / DN', 'Cover Note or Policy'])
    expect(missingRequirements(none.map((r) => ({ ...r, satisfied: true })))).toEqual([])
  })

  it('parseCompletionProblems shows every blocker of the single backend message', () => {
    const msg = 'Shipment cannot be completed: invoice INV-1 is not paid (status UNPAID); outgoing payment not fully paid for MSIG, Hydor (policy POL-1); missing required documents: RFI, COVER_NOTE or POLICY'
    expect(parseCompletionProblems(msg)).toEqual([
      'invoice INV-1 is not paid (status UNPAID)',
      'outgoing payment not fully paid for MSIG, Hydor (policy POL-1)',
      'missing required documents: RFI, COVER_NOTE or POLICY',
    ])
  })

  it('parseCompletionProblems keeps other messages whole', () => {
    expect(parseCompletionProblems('Only a delivered shipment can be completed')).toEqual(['Only a delivered shipment can be completed'])
    expect(parseCompletionProblems('  ')).toEqual([])
  })
})

describe('Shipment validation', () => {
  it('document type must be one of the enum values; received date required; file limits mirror the backend', () => {
    expect(shipmentDocumentSchema.safeParse({ documentType: '  ' }).success).toBe(false)
    expect(shipmentDocumentSchema.safeParse({ documentType: 'Policy' }).success).toBe(false)
    expect(shipmentDocumentSchema.safeParse({ documentType: 'POLICY' }).success).toBe(true)
    expect(deliverShipmentSchema.safeParse({ receivedDate: '' }).success).toBe(false)
    expect(deliverShipmentSchema.safeParse({ receivedDate: '2026-11-25' }).success).toBe(true)
    expect(shipmentFileError(new File(['x'], 'a.pdf', { type: 'application/pdf' }))).toBeNull()
    expect(shipmentFileError(new File(['x'], 'a.exe', { type: 'application/x-msdownload' }))).toMatch(/PDF/)
    expect(mapCreateShipmentPayload({})).toEqual({})
  })

  it('create needs at least one invoice and no duplicates', () => {
    expect(createShipmentSchema.safeParse({ invoiceIds: [] }).success).toBe(false)
    expect(createShipmentSchema.safeParse({ invoiceIds: ['a', 'a'] }).success).toBe(false)
    expect(createShipmentSchema.safeParse({ invoiceIds: ['a', 'b'] }).success).toBe(true)
  })
})
