// FILE: lib/api/__tests__/rfi.api.test.ts
// RFI API functions against a mocked HTTP client. Tests verify the frontend's
// request paths, HTTP methods, and response mapping — NOT real backend integration.
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Mock the API client
const mockGet = vi.fn()
const mockPost = vi.fn()
const mockPatch = vi.fn()
const mockDel = vi.fn()

vi.mock('@/lib/api/client', () => ({
  get: mockGet,
  post: mockPost,
  patch: mockPatch,
  del: mockDel,
}))

// Mock adapters (pass-through for test simplicity)
vi.mock('@/lib/adapters/rfi', () => ({
  mapRfiListItem: (item: any) => item, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapRfiDetail: (item: any) => item, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapRfiDocument: (item: any) => item, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapRfiReview: (item: any) => item, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapRfiChecklistItem: (item: any) => item, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapCreateRfiPayload: (p: any) => p, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapUpdateRfiPayload: (p: any) => p, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapApproveRfiPayload: (p: any) => p, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapReturnRfiPayload: (p: any) => p, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapRfiQueryParams: (f: any) => f, // eslint-disable-line @typescript-eslint/no-explicit-any
  mapRfiListPagination: (items: any, response: any) => ({ // eslint-disable-line @typescript-eslint/no-explicit-any
    data: items,
    pagination: {
      total: response.total,
      page: response.page,
      pageSize: response.limit,
      totalPages: Math.ceil(response.total / response.limit),
    },
  }),
}))

// Import after mocks
const {
  fetchRfiList,
  fetchRfiDetail,
  createRfi,
  updateRfi,
  uploadRfiDocument,
  deleteRfiDocument,
  submitRfi,
  approveRfi,
  returnRfi,
  deleteRfi,
} = await import('../rfi')

const BASE = '/api/v1/request-invoices'

describe('RFI API client', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ════════════════════════════════════════════════════════════════
  // LIST
  // ════════════════════════════════════════════════════════════════
  describe('fetchRfiList', () => {
    it('calls GET /api/v1/request-invoices with default params', async () => {
      mockGet.mockResolvedValueOnce({
        items: [],
        total: 0,
        page: 1,
        limit: 50,
      })

      await fetchRfiList()

      expect(mockGet).toHaveBeenCalledWith(BASE, { params: {} })
    })

    it('passes filters as query params', async () => {
      mockGet.mockResolvedValueOnce({
        items: [],
        total: 0,
        page: 2,
        limit: 50,
      })

      await fetchRfiList({ status: 'DRAFT', page: 2, policyId: 'p-1' })

      expect(mockGet).toHaveBeenCalledWith(BASE, {
        params: { status: 'DRAFT', page: 2, policyId: 'p-1' },
      })
    })

    it('returns paginated list with mapped items', async () => {
      mockGet.mockResolvedValueOnce({
        items: [
          {
            id: 'rfi-1',
            requestNumber: 'RFI-20261206-001',
            policyId: 'p-1',
            status: 'DRAFT',
            policy: {
              policyNumber: 'POL-001',
              quotation: {
                quotationNumber: 'Q-001',
                client: { name: 'Client A' },
                insuranceType: { name: 'Marine' },
              },
            },
          },
        ],
        total: 1,
        page: 1,
        limit: 50,
      })

      const result = await fetchRfiList()

      expect(result.data).toHaveLength(1)
      expect(result.pagination.total).toBe(1)
    })
  })

  // ════════════════════════════════════════════════════════════════
  // DETAIL
  // ════════════════════════════════════════════════════════════════
  describe('fetchRfiDetail', () => {
    it('calls GET /api/v1/request-invoices/:id', async () => {
      mockGet.mockResolvedValueOnce({
        id: 'rfi-1',
        requestNumber: 'RFI-20261206-001',
        status: 'DRAFT',
        documents: [],
        reviews: [],
        checklist: [],
      })

      await fetchRfiDetail('rfi-1')

      expect(mockGet).toHaveBeenCalledWith(`${BASE}/rfi-1`)
    })

    it('returns RFI detail with documents, reviews, and checklist', async () => {
      mockGet.mockResolvedValueOnce({
        id: 'rfi-1',
        requestNumber: 'RFI-20261206-001',
        policyId: 'p-1',
        status: 'DRAFT',
        documents: [
          { id: 'doc-1', documentType: 'POLICY_DOCUMENT', fileName: 'policy.pdf' },
        ],
        reviews: [],
        checklist: [
          { documentType: 'POLICY_DOCUMENT', required: true, uploaded: true },
          { documentType: 'SIGNED_QS', required: true, uploaded: false },
        ],
      })

      const result = await fetchRfiDetail('rfi-1')

      expect(result.id).toBe('rfi-1')
      expect(result.documents).toBeDefined()
      expect(result.reviews).toBeDefined()
      expect(result.checklist).toBeDefined()
    })
  })

  // ════════════════════════════════════════════════════════════════
  // CREATE
  // ════════════════════════════════════════════════════════════════
  describe('createRfi', () => {
    it('calls POST /api/v1/policies/:policyId/request-invoices', async () => {
      mockPost.mockResolvedValueOnce({
        id: 'rfi-new',
        requestNumber: 'RFI-20261206-002',
        status: 'DRAFT',
      })

      await createRfi('p-1', { notes: 'Initial notes' })

      expect(mockPost).toHaveBeenCalledWith(
        '/api/v1/policies/p-1/request-invoices',
        { notes: 'Initial notes' }
      )
    })

    it('returns the new RFI id', async () => {
      mockPost.mockResolvedValueOnce({
        id: 'rfi-new',
        requestNumber: 'RFI-20261206-002',
        status: 'DRAFT',
      })

      const result = await createRfi('p-1', {})

      expect(result.id).toBe('rfi-new')
    })
  })

  // ════════════════════════════════════════════════════════════════
  // UPDATE
  // ════════════════════════════════════════════════════════════════
  describe('updateRfi', () => {
    it('calls PATCH /api/v1/request-invoices/:id with notes', async () => {
      mockPatch.mockResolvedValueOnce({ id: 'rfi-1', status: 'DRAFT' })

      await updateRfi('rfi-1', { notes: 'Updated notes' })

      expect(mockPatch).toHaveBeenCalledWith(`${BASE}/rfi-1`, { notes: 'Updated notes' })
    })

    it('accepts empty payload', async () => {
      mockPatch.mockResolvedValueOnce({ id: 'rfi-1', status: 'DRAFT' })

      await updateRfi('rfi-1', {})

      expect(mockPatch).toHaveBeenCalledWith(`${BASE}/rfi-1`, {})
    })
  })

  // ════════════════════════════════════════════════════════════════
  // DOCUMENTS
  // ════════════════════════════════════════════════════════════════
  describe('uploadRfiDocument', () => {
    it('calls POST /api/v1/request-invoices/:id/documents with FormData', async () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' })
      mockPost.mockResolvedValueOnce({
        id: 'doc-1',
        documentType: 'POLICY_DOCUMENT',
        fileName: 'test.pdf',
        url: 'https://s3/test.pdf',
      })

      await uploadRfiDocument('rfi-1', file, 'POLICY_DOCUMENT')

      expect(mockPost).toHaveBeenCalledWith(
        `${BASE}/rfi-1/documents`,
        expect.any(FormData)
      )
      const formData = mockPost.mock.calls[0][1] as FormData
      expect(formData.get('file')).toBe(file)
      expect(formData.get('documentType')).toBe('POLICY_DOCUMENT')
    })

    it('returns mapped document', async () => {
      const file = new File(['test'], 'test.pdf', { type: 'application/pdf' })
      mockPost.mockResolvedValueOnce({
        id: 'doc-1',
        documentType: 'POLICY_DOCUMENT',
        fileName: 'test.pdf',
        url: 'https://s3/test.pdf',
      })

      const result = await uploadRfiDocument('rfi-1', file, 'POLICY_DOCUMENT')

      expect(result.id).toBe('doc-1')
      expect(result.fileName).toBe('test.pdf')
    })
  })

  describe('deleteRfiDocument', () => {
    it('calls DELETE /api/v1/request-invoices/:id/documents/:documentId', async () => {
      mockDel.mockResolvedValueOnce({ id: 'doc-1' })

      await deleteRfiDocument('rfi-1', 'doc-1')

      expect(mockDel).toHaveBeenCalledWith(`${BASE}/rfi-1/documents/doc-1`)
    })
  })

  // ════════════════════════════════════════════════════════════════
  // WORKFLOW ACTIONS
  // ════════════════════════════════════════════════════════════════
  describe('submitRfi', () => {
    it('calls POST /api/v1/request-invoices/:id/submit', async () => {
      mockPost.mockResolvedValueOnce({ id: 'rfi-1', status: 'RFI_SUBMITTED' })

      await submitRfi('rfi-1')

      expect(mockPost).toHaveBeenCalledWith(`${BASE}/rfi-1/submit`, {})
    })
  })

  describe('approveRfi', () => {
    it('calls POST /api/v1/request-invoices/:id/approve with optional notes', async () => {
      mockPost.mockResolvedValueOnce({ id: 'rfi-1', status: 'READY_FOR_INVOICE' })

      await approveRfi('rfi-1', { notes: 'Approved by Finance' })

      expect(mockPost).toHaveBeenCalledWith(`${BASE}/rfi-1/approve`, {
        notes: 'Approved by Finance',
      })
    })

    it('accepts empty payload', async () => {
      mockPost.mockResolvedValueOnce({ id: 'rfi-1', status: 'READY_FOR_INVOICE' })

      await approveRfi('rfi-1', {})

      expect(mockPost).toHaveBeenCalledWith(`${BASE}/rfi-1/approve`, {})
    })
  })

  describe('returnRfi', () => {
    it('calls POST /api/v1/request-invoices/:id/return with required notes', async () => {
      mockPost.mockResolvedValueOnce({ id: 'rfi-1', status: 'RETURNED_TO_TECHNICAL' })

      await returnRfi('rfi-1', { notes: 'Missing documents' })

      expect(mockPost).toHaveBeenCalledWith(`${BASE}/rfi-1/return`, {
        notes: 'Missing documents',
      })
    })
  })

  // ════════════════════════════════════════════════════════════════
  // DELETE
  // ════════════════════════════════════════════════════════════════
  describe('deleteRfi', () => {
    it('calls DELETE /api/v1/request-invoices/:id', async () => {
      mockDel.mockResolvedValueOnce({ id: 'rfi-1' })

      await deleteRfi('rfi-1')

      expect(mockDel).toHaveBeenCalledWith(`${BASE}/rfi-1`)
    })
  })
})
