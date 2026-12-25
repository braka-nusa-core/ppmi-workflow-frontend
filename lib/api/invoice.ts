// Invoice API — ppmi-workflow-backend-2 (invoices.controller.ts, invoice-installments.controller.ts).
// Every response is `{ success, data }` with ids as `_id`; `unwrap` opens it and maps `_id` → `id`.
//   GET   /request-invoices/:rfiId/invoice-draft?vesselId=   prefilled form (one invoice per vessel) — invoice:create
//   POST  /invoices/preview                                   compute totals — invoice:create
//   POST  /request-invoices/:rfiId/invoices                   create (UNPAID) — invoice:create
//   GET   /invoices   GET /invoices/:id   PATCH /invoices/:id  invoice:read / invoice:update (blocked after payments)
//   GET|PUT|DELETE /invoices/:id/installments, POST …/generate  (max 4; total must equal the balance due) — invoice:read / update
import { get, post, put, patch, del } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import { toMoneyString } from '@/lib/money'
import type {
  InvoiceDetail, InvoiceListItem, InvoiceDraft, InvoicePreview, CreateInvoicePayload, UpdateInvoicePayload, InvoiceFilters,
  InvoiceInstallmentSchedule, InvoiceInstallmentInput,
} from '@/types/invoice'

type ListResponse = { items: InvoiceListItem[]; total: number; page: number; limit: number }

/** Prefilled draft for one vessel (omit vesselId = the first vessel without an invoice, else the no-vessel invoice). */
export async function fetchInvoiceDraft(requestInvoiceId: string, vesselId?: string | null): Promise<InvoiceDraft> {
  const params = vesselId ? { vesselId } : undefined
  return unwrap<InvoiceDraft>(await get<WireEnvelope<InvoiceDraft>>(`/request-invoices/${requestInvoiceId}/invoice-draft`, { params }))
}

export async function previewInvoice(payload: CreateInvoicePayload): Promise<InvoicePreview> {
  return unwrap<InvoicePreview>(await post<WireEnvelope<InvoicePreview>>('/invoices/preview', payload))
}

export async function createInvoice(requestInvoiceId: string, payload: CreateInvoicePayload): Promise<InvoiceDetail> {
  return unwrap<InvoiceDetail>(await post<WireEnvelope<InvoiceDetail>>(`/request-invoices/${requestInvoiceId}/invoices`, payload))
}

export async function fetchInvoiceList(filters: InvoiceFilters = {}): Promise<ListResponse> {
  const params: Record<string, string> = {}
  if (filters.status) params.status = filters.status
  if (filters.currency) params.currency = filters.currency
  if (filters.q) params.q = filters.q
  if (filters.requestInvoiceId) params.requestInvoiceId = filters.requestInvoiceId
  if (filters.vesselId) params.vesselId = filters.vesselId
  if (filters.page) params.page = String(filters.page)
  if (filters.limit) params.limit = String(filters.limit)
  return unwrap<ListResponse | undefined>(await get<WireEnvelope<ListResponse>>('/invoices', { params }))
    ?? { items: [], total: 0, page: 1, limit: filters.limit ?? 50 }
}

export async function fetchInvoiceDetail(id: string): Promise<InvoiceDetail> {
  return unwrap<InvoiceDetail>(await get<WireEnvelope<InvoiceDetail>>(`/invoices/${id}`))
}

export async function updateInvoice(id: string, payload: UpdateInvoicePayload): Promise<InvoiceDetail> {
  return unwrap<InvoiceDetail>(await patch<WireEnvelope<InvoiceDetail>>(`/invoices/${id}`, payload))
}

// ── Installments ─────────────────────────────────────────────────
export const MAX_INVOICE_INSTALLMENTS = 4

const scheduleOf = (res: WireEnvelope<InvoiceInstallmentSchedule>) => unwrap<InvoiceInstallmentSchedule>(res)

export async function fetchInvoiceInstallments(invoiceId: string): Promise<InvoiceInstallmentSchedule> {
  return scheduleOf(await get<WireEnvelope<InvoiceInstallmentSchedule>>(`/invoices/${invoiceId}/installments`))
}

/** PUT — replaces the whole schedule: 1..4 rows, due dates not going back in time, total = balance due (backend). */
export async function replaceInvoiceInstallments(invoiceId: string, rows: InvoiceInstallmentInput[]): Promise<InvoiceInstallmentSchedule> {
  if (rows.length < 1 || rows.length > MAX_INVOICE_INSTALLMENTS) throw new Error(`Use 1 to ${MAX_INVOICE_INSTALLMENTS} installments`)
  const installments = rows.map((r) => ({
    dueDate: r.dueDate.includes('T') ? r.dueDate : `${r.dueDate}T00:00:00.000Z`,
    amount: toMoneyString(r.amount),
    ...(r.notes?.trim() ? { notes: r.notes.trim() } : {}),
  }))
  return scheduleOf(await put<WireEnvelope<InvoiceInstallmentSchedule>>(`/invoices/${invoiceId}/installments`, { installments }))
}

/** POST …/generate { count, startDate? } — monthly schedule that adds up to the balance due. */
export async function generateInvoiceInstallments(invoiceId: string, count: number, startDate?: string): Promise<InvoiceInstallmentSchedule> {
  if (!Number.isInteger(count) || count < 1 || count > MAX_INVOICE_INSTALLMENTS) throw new Error(`Use 1 to ${MAX_INVOICE_INSTALLMENTS} installments`)
  const body: { count: number; startDate?: string } = { count }
  if (startDate) body.startDate = startDate.includes('T') ? startDate : `${startDate}T00:00:00.000Z`
  return scheduleOf(await post<WireEnvelope<InvoiceInstallmentSchedule>>(`/invoices/${invoiceId}/installments/generate`, body))
}

/** DELETE — removes the whole schedule (the invoice is then paid in one go). */
export async function deleteInvoiceInstallments(invoiceId: string): Promise<void> {
  await del<WireEnvelope<unknown>>(`/invoices/${invoiceId}/installments`)
}
