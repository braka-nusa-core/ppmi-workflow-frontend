// FILE: lib/demo/api/rfi.ts
// DEMO FACADE for lib/api/rfi.ts — see lib/demo/api/policy.ts for the mechanism.
import * as real from '../../api/rfi'
import { demoFind, demoList } from '../query'
import { getDemoDataset } from '../registry'
import type { RfiDetail, RfiDocument } from '@/types/rfi'

export * from '../../api/rfi'

// Demo RFI list uses RfiDetail[] shape from registry
export const fetchRfiList: typeof real.fetchRfiList = async (filters = {}) =>
  demoList(getDemoDataset().rfis as RfiDetail[], filters, {
    searchFields: ['requestNumber', 'policyNumber', 'quotationNumber', 'clientName'],
    filters:      { status: 'status' },
  }) as unknown as Awaited<ReturnType<typeof real.fetchRfiList>>

export const fetchRfiDetail: typeof real.fetchRfiDetail = async (id) =>
  demoFind(getDemoDataset().rfis as RfiDetail[], id, 'RFI') as unknown as Awaited<ReturnType<typeof real.fetchRfiDetail>>

// Document uploads/deletes return mock response — no-ops in demo
export const uploadRfiDocument: typeof real.uploadRfiDocument = async () => ({ 
  id: 'demo-doc', 
  documentType: 'OTHER', 
  fileName: 'demo.pdf', 
  url: '#',
  mimeType: 'application/pdf',
  fileSize: 0,
  uploadedById: 'demo',
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
} as RfiDocument)

export const deleteRfiDocument: typeof real.deleteRfiDocument = async () => { }

export const approveRfi: typeof real.approveRfi = async () => undefined
export const returnRfi: typeof real.returnRfi = async () => undefined
