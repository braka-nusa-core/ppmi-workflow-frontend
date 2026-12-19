// Invoice API — aligned with ppmi-workflow-backend-2 contract
// Endpoints:
//   GET  /request-invoices/:rfiId/invoice-draft → prefilled form
//   POST /invoices/preview → compute totals
//   POST /request-invoices/:rfiId/invoices → create (status: UNPAID)
//   GET  /invoices → list with pagination
//   GET  /invoices/:id → detail with payment summary
//   PATCH /invoices/:id → update (blocked after payments)

import { get, post, patch } from '@/lib/api/client'
import type { InvoiceDetail, InvoiceListItem, InvoiceDraft, InvoicePreview, CreateInvoicePayload, UpdateInvoicePayload, InvoiceFilters } from '@/types/invoice'

type ListResponse = { items: InvoiceListItem[]; total: number; page: number; limit: number }

// Get prefilled draft from RFI
export async function fetchInvoiceDraft(requestInvoiceId: string): Promise<InvoiceDraft> {
  return get<InvoiceDraft>(`/request-invoices/${requestInvoiceId}/invoice-draft`)
}

// Compute totals (no write)
export async function previewInvoice(payload: CreateInvoicePayload): Promise<InvoicePreview> {
  return post<InvoicePreview>('/invoices/preview', payload)
}

// Create invoice from RFI
export async function createInvoice(requestInvoiceId: string, payload: CreateInvoicePayload): Promise<InvoiceDetail> {
  return post<InvoiceDetail>(`/request-invoices/${requestInvoiceId}/invoices`, payload)
}

// List invoices
export async function fetchInvoiceList(filters: InvoiceFilters = {}): Promise<ListResponse> {
  const params: Record<string, string> = {}
  if (filters.status) params.status = filters.status
  if (filters.currency) params.currency = filters.currency
  if (filters.q) params.q = filters.q
  if (filters.requestInvoiceId) params.requestInvoiceId = filters.requestInvoiceId
  if (filters.page) params.page = String(filters.page)
  if (filters.limit) params.limit = String(filters.limit)
  return get<ListResponse>('/invoices', { params })
}

// Get invoice detail
export async function fetchInvoiceDetail(id: string): Promise<InvoiceDetail> {
  return get<InvoiceDetail>(`/invoices/${id}`)
}

// Update invoice (blocked after payments)
export async function updateInvoice(id: string, payload: UpdateInvoicePayload): Promise<InvoiceDetail> {
  return patch<InvoiceDetail>(`/invoices/${id}`, payload)
}

// Delete invoice (soft delete)
export async function deleteInvoice(id: string): Promise<void> {
  await patch(`/invoices/${id}`, { deletedAt: new Date() })
}
