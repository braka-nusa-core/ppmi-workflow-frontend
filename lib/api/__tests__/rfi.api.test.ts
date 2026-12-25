// FILE: lib/api/__tests__/rfi.api.test.ts
// RFI client against a mocked HTTP client, using the REAL adapters and the real `{ success, data }` +
// `_id` wire shape (request-invoices.controller.ts / .service.ts). Mock tests only — not live backend verification.
import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api/client', () => h)

import {
  fetchRfiList, fetchRfiDetail, createRfi, updateRfi, uploadRfiDocument,
  deleteRfiDocument, submitRfi, approveRfi, returnRfi, deleteRfi,
} from '../rfi'

const BASE = '/request-invoices'
const policy = {
  _id: 'p1', policyNumber: 'POL-1', status: 'PLACEMENT_COMPLETED', quotationId: 'q1',
  quotation: {
    _id: 'q1', quotationNumber: 'QS-1', status: 'POLICY_ISSUED', technicalUnitId: 'u1',
    client: { _id: 'c1', name: 'ACME' }, insuranceType: { _id: 't1', name: 'P&I' },
  },
}
const rfiRow = {
  _id: 'r1', requestNumber: 'RFI-1', policyId: 'p1', status: 'DRAFT', notes: null,
  submittedAt: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', policy,
}

const detailRow = {
  ...rfiRow,
  documents: [{ _id: 'd1', documentType: 'CN_DN', fileName: 'a.pdf', url: 'u', mimeType: null, fileSize: null,
    uploadedById: null, createdAt: 'x', updatedAt: 'y' }],
  reviews: [{ _id: 'v1', reviewerId: null, action: 'RETURNED', notes: 'fix', createdAt: 'z' }],
  checklist: [{ documentType: 'CN_DN', required: true, uploaded: true }],
}
const docRow = {
  _id: 'd2', documentType: 'SIGNED_QS', fileName: 's.pdf', url: 'u2', mimeType: 'application/pdf',
  fileSize: 10, uploadedById: 'u1', createdAt: 'a', updatedAt: 'b',
}

describe('RFI API client (real backend contract)', () => {
  beforeEach(() => vi.clearAllMocks())

  describe('fetchRfiList', () => {
    it('calls GET /request-invoices (no /api/v1 prefix) with default params', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { items: [], total: 0, page: 1, limit: 50 } })
      await fetchRfiList()
      expect(h.get).toHaveBeenCalledWith(BASE, { params: {} })
    })
    it('passes filters as query params', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { items: [], total: 0, page: 1, limit: 50 } })
      await fetchRfiList({ status: 'DRAFT', policyId: 'p1', page: 2, limit: 10 })
      expect(h.get).toHaveBeenCalledWith(BASE, { params: { status: 'DRAFT', policyId: 'p1', page: 2, limit: 10 } })
    })
    it('opens the envelope, maps _id → id and flattens the policy summary', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { items: [rfiRow], total: 1, page: 1, limit: 50 } })
      const res = await fetchRfiList()
      expect(res.data[0]).toMatchObject({ id: 'r1', policyNumber: 'POL-1', quotationNumber: 'QS-1', clientName: 'ACME', insuranceType: 'P&I' })
    })
    it('maps pagination (total / page / pageSize / totalPages)', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: { items: [rfiRow], total: 120, page: 2, limit: 50 } })
      expect((await fetchRfiList()).pagination).toEqual({ total: 120, page: 2, pageSize: 50, totalPages: 3 })
    })
    it('tolerates an envelope without data', async () => {
      h.get.mockResolvedValueOnce({ success: true })
      const res = await fetchRfiList()
      expect(res.data).toEqual([])
      expect(res.pagination.total).toBe(0)
    })
  })

  describe('fetchRfiDetail', () => {
    it('calls GET /request-invoices/:id', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: detailRow })
      await fetchRfiDetail('r1')
      expect(h.get).toHaveBeenCalledWith(`${BASE}/r1`)
    })
    it('maps id, documents (nullable columns → defaults), reviews and checklist', async () => {
      h.get.mockResolvedValueOnce({ success: true, data: detailRow })
      const rfi = await fetchRfiDetail('r1')
      expect(rfi.id).toBe('r1')
      expect(rfi.documents[0]).toMatchObject({ id: 'd1', fileName: 'a.pdf', mimeType: '', fileSize: 0, uploadedById: '' })
      expect(rfi.reviews[0]).toMatchObject({ id: 'v1', action: 'RETURNED', notes: 'fix' })
      expect(rfi.checklist).toEqual([{ documentType: 'CN_DN', required: true, uploaded: true }])
    })
  })

  describe('createRfi', () => {
    it('calls POST /policies/:policyId/request-invoices with the notes', async () => {
      h.post.mockResolvedValueOnce({ success: true, data: { _id: 'r9', requestNumber: 'RFI-9' } })
      await createRfi('p1', { notes: 'n' })
      expect(h.post).toHaveBeenCalledWith('/policies/p1/request-invoices', { notes: 'n' })
    })
    it('returns the new RFI id (from _id)', async () => {
      h.post.mockResolvedValueOnce({ success: true, data: { _id: 'r9', requestNumber: 'RFI-9' } })
      expect(await createRfi('p1', {})).toEqual({ id: 'r9' })
    })
  })

  describe('updateRfi', () => {
    it('calls PATCH /request-invoices/:id with notes', async () => {
      h.patch.mockResolvedValueOnce({ success: true, data: {} })
      await updateRfi('r1', { notes: 'x' })
      expect(h.patch).toHaveBeenCalledWith(`${BASE}/r1`, { notes: 'x' })
    })
    it('accepts an empty payload and null notes', async () => {
      h.patch.mockResolvedValue({ success: true, data: {} })
      await updateRfi('r1', {})
      await updateRfi('r1', { notes: null })
      expect(h.patch).toHaveBeenNthCalledWith(1, `${BASE}/r1`, {})
      expect(h.patch).toHaveBeenNthCalledWith(2, `${BASE}/r1`, { notes: null })
    })
  })

  describe('documents', () => {
    it('upload: multipart POST …/documents with file + documentType', async () => {
      h.post.mockResolvedValueOnce({ success: true, data: docRow })
      await uploadRfiDocument('r1', new File(['x'], 's.pdf', { type: 'application/pdf' }), 'SIGNED_QS')
      const [url, body, cfg] = h.post.mock.calls[0]
      expect(url).toBe(`${BASE}/r1/documents`)
      expect((body as FormData).get('documentType')).toBe('SIGNED_QS')
      expect((body as FormData).get('file')).toBeInstanceOf(File)
      expect(cfg).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } })
    })
    it('upload: returns the document mapped from the backend row (real mimeType / size / uploader)', async () => {
      h.post.mockResolvedValueOnce({ success: true, data: docRow })
      const doc = await uploadRfiDocument('r1', new File(['x'], 's.pdf'), 'SIGNED_QS')
      expect(doc).toMatchObject({ id: 'd2', documentType: 'SIGNED_QS', mimeType: 'application/pdf', fileSize: 10, uploadedById: 'u1' })
    })
    it('delete: DELETE /request-invoices/:id/documents/:documentId', async () => {
      h.del.mockResolvedValueOnce({ success: true, data: { _id: 'd1' } })
      await deleteRfiDocument('r1', 'd1')
      expect(h.del).toHaveBeenCalledWith(`${BASE}/r1/documents/d1`)
    })
  })

  describe('workflow actions', () => {
    beforeEach(() => h.post.mockResolvedValue({ success: true, data: {} }))
    it('submit: POST /request-invoices/:id/submit', async () => {
      await submitRfi('r1')
      expect(h.post).toHaveBeenCalledWith(`${BASE}/r1/submit`, {})
    })
    it('approve: POST …/approve with optional notes', async () => {
      await approveRfi('r1', { notes: 'ok' })
      expect(h.post).toHaveBeenCalledWith(`${BASE}/r1/approve`, { notes: 'ok' })
    })
    it('approve: accepts an empty payload', async () => {
      await approveRfi('r1', {})
      expect(h.post).toHaveBeenCalledWith(`${BASE}/r1/approve`, {})
    })
    it('return: POST …/return with required notes', async () => {
      await returnRfi('r1', { notes: 'fix' })
      expect(h.post).toHaveBeenCalledWith(`${BASE}/r1/return`, { notes: 'fix' })
    })
    it('delete: DELETE /request-invoices/:id', async () => {
      h.del.mockResolvedValueOnce({ success: true, data: { _id: 'r1' } })
      await deleteRfi('r1')
      expect(h.del).toHaveBeenCalledWith(`${BASE}/r1`)
    })
  })
})
