/**
 * Incoming Payment adapters — map raw backend Payment records to
 * frontend PaymentListItem/PaymentDocument shapes, and map frontend
 * create payloads to BackendCreatePaymentPayload.
 *
 * Backend contract (Phase 4):
 * - GET /invoices/:invoiceId/incoming-payments → { summary, payments }
 * - POST /invoices/:invoiceId/incoming-payments
 * - PATCH /incoming-payments/:id
 * - DELETE /incoming-payments/:id
 * - POST /incoming-payments/:id/proof
 * - POST /incoming-payments/:id/refund
 *
 * Origin: invoiceId. Status: UNPAID → PARTIAL → PAID (system-computed).
 */

import type { PaymentListItem, PaymentDocument, PaymentFilters, PaymentBalanceSummary } from '@/types/payment'
import type {
  BackendPaymentItem,
  BackendPaymentStatus,
  BackendCreatePaymentPayload,
  BackendUpdatePaymentPayload,
  BackendPaymentQueryParams,
} from '@/types/backend/payment'

// ─── Helpers ──────────────────────────────────────────────────────
function toISO(v: string | Date | null | undefined): string {
  if (!v) return ''
  if (v instanceof Date) return v.toISOString()
  return v
}

function dateInputToISO(dateStr: string | undefined | null): string | undefined {
  if (!dateStr) return undefined
  if (dateStr.includes('T')) return dateStr
  return `${dateStr}T00:00:00.000Z`
}

// ════════════════════════════════════════════════════════════════
// RESPONSE ADAPTERS  (backend → frontend)
// ════════════════════════════════════════════════════════════════

export function mapPaymentListItem(item: BackendPaymentItem): PaymentListItem {
  return {
    id:                 item.id,
    docNumber:          item.receiptNumber ?? item.id,
    division:           'PI',
    invoiceId:          item.invoiceId,
    invoiceNumber:      item.invoiceId,
    insuredName:        '—',
    currency:           'IDR',
    totalAmount:        0,
    paidAmount:         Number(item.amount),
    remainingAmount:    0,
    dueDate:            '',
    paymentStatus:      item.status as PaymentListItem['paymentStatus'],
    verificationStatus: 'UNVERIFIED',
    isInstallment:      false,
    hasShipment:        false,
    createdAt:          toISO(item.createdAt),
  }
}

export function mapPaymentDetail(item: BackendPaymentItem): PaymentDocument {
  return {
    id:                  item.id,
    docNumber:           item.receiptNumber ?? item.id,
    division:            'PI',
    paymentStatus:       item.status as PaymentDocument['paymentStatus'],
    verificationStatus:  'UNVERIFIED',

    invoiceId:           item.invoiceId,
    invoiceNumber:       item.invoiceId,

    insuredName:         '—',
    currency:            'IDR',

    totalAmount:         0,
    paidAmount:          Number(item.amount),
    remainingAmount:     0,

    dueDate:             '',
    paidDate:            toISO(item.paymentDate) || undefined,

    isInstallment:       false,
    installments:        [],

    lastPaymentDate:     toISO(item.paymentDate) || undefined,
    lastPaymentAmount:   Number(item.amount),
    lastPaymentMethod:   item.paymentMethod as PaymentDocument['lastPaymentMethod'],
    lastReferenceNumber: item.receiptNumber,

    internalNotes:       item.notes ?? undefined,

    createdBy:           item.createdBy,
    createdAt:           toISO(item.createdAt),
    updatedAt:           toISO(item.updatedAt),
    activity:            [],
  }
}

export function mapBalanceSummary(summary: {
  balanceDue: number
  paid: number
  remaining: number
  status: BackendPaymentStatus
}): PaymentBalanceSummary {
  return {
    balanceDue:   Number(summary.balanceDue),
    paid:         Number(summary.paid),
    remaining:    Number(summary.remaining),
    status:       summary.status,
  }
}

// ════════════════════════════════════════════════════════════════
// REQUEST ADAPTERS  (frontend → backend)
// ════════════════════════════════════════════════════════════════

export function mapCreatePaymentPayload(payload: {
  paidDate:        string
  paidAmount:      number
  paymentMethod:   string
  bankId?:         string
  receiptNumber?:  string
  notes?:          string
}): BackendCreatePaymentPayload {
  return {
    paymentDate:      dateInputToISO(payload.paidDate) ?? payload.paidDate,
    amount:           Math.round(payload.paidAmount),
    paymentMethod:    payload.paymentMethod,
    bankId:           payload.bankId,
    receiptNumber:    payload.receiptNumber,
    notes:            payload.notes,
  }
}

export function mapUpdatePaymentPayload(payload: {
  paidAmount?:      number
  paidDate?:        string
  paymentMethod?:   string
  bankId?:          string
  receiptNumber?:   string
  notes?:           string
}): BackendUpdatePaymentPayload {
  const result: BackendUpdatePaymentPayload = {}
  if (payload.paidAmount != null) result.amount        = Math.round(payload.paidAmount)
  if (payload.paidDate)           result.paymentDate   = dateInputToISO(payload.paidDate)
  if (payload.paymentMethod)      result.paymentMethod = payload.paymentMethod
  if (payload.bankId !== undefined) result.bankId      = payload.bankId || null
  if (payload.receiptNumber !== undefined) result.receiptNumber = payload.receiptNumber || null
  if (payload.notes !== undefined) result.notes        = payload.notes || null
  return result
}

export function mapPaymentQueryParams(
  filters: PaymentFilters & { page?: number }
): BackendPaymentQueryParams {
  const params: BackendPaymentQueryParams = {}
  if (filters.search) params.search = filters.search
  if (filters.page)   params.page   = String(filters.page)

  if (filters.paymentStatus) {
    const s = filters.paymentStatus
    if (s === 'PAID')                       params.status = 'PAID'
    else if (s === 'PARTIAL')               params.status = 'PARTIAL'
    else if (s === 'UNPAID' || s === 'OVERDUE') params.status = 'UNPAID'
  }

  return params
}

// ─── Pagination adapter ───────────────────────────────────────────
export function mapPaymentListPagination(
  items: PaymentListItem[],
  pagination: { page: number; limit: number; total: number; totalPages: number }
) {
  return {
    success: true,
    data:    items,
    pagination: {
      page:       pagination.page,
      pageSize:   pagination.limit,
      total:      pagination.total,
      totalPages: pagination.totalPages,
    },
  }
}
