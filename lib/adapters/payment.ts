/**
 * Incoming Payment (AR) adapters — raw backend rows (after `unwrap`: `_id` → `id`, Decimal → string) to the
 * frontend PaymentListItem / PaymentDocument, and frontend payloads to backend DTOs (payments.validation.ts).
 * Amounts are NEVER rounded: payloads carry a 2-decimal string (lib/money.ts) or are refused.
 */
import type {
  PaymentListItem, PaymentDocument, PaymentFilters, PaymentBalanceSummary, PaymentPendingApproval, PaymentStatus,
} from '@/types/payment'
import type {
  BackendIncomingPayment, BackendPaymentListData, BackendPendingApproval,
  BackendCreatePaymentPayload, BackendUpdatePaymentPayload, BackendVerifyPaymentPayload,
} from '@/types/backend/payment'
import { moneyToNumber, toMoneyString } from '@/lib/money'

export interface InvoiceContext { invoiceNumber?: string; currency?: string; status?: string }

function toISO(v: string | null | undefined): string { return v ?? '' }
function currencyOf(v: string | null | undefined): 'IDR' | 'USD' { return v === 'USD' ? 'USD' : 'IDR' }
export function dateInputToISO(d: string | undefined | null): string | undefined {
  if (!d) return undefined
  return d.includes('T') ? d : `${d}T00:00:00.000Z`
}

export function mapPendingApproval(p: BackendPendingApproval | null | undefined): PaymentPendingApproval | undefined {
  if (!p) return undefined
  return {
    id: p.id, action: p.action, reason: p.reason, requestedById: p.requestedById,
    requestedByName: p.requestedBy?.fullname, createdAt: toISO(p.createdAt),
  }
}

/** Invoice-level balance status → the PaymentStatus union (PARTIALLY_PAID → PARTIAL). */
export function mapBalanceStatus(status: string | undefined): PaymentStatus {
  if (status === 'PAID') return 'PAID'
  if (status === 'PARTIALLY_PAID' || status === 'PARTIAL') return 'PARTIAL'
  return 'UNPAID'
}

export function mapBalanceSummary(summary: BackendPaymentListData['summary']): PaymentBalanceSummary {
  return {
    balanceDue: moneyToNumber(summary.balanceDue),
    paid:       moneyToNumber(summary.paid),
    remaining:  moneyToNumber(summary.remaining),
    status:     mapBalanceStatus(summary.status),
  }
}

export function mapPaymentListItem(
  item: BackendIncomingPayment, summary?: BackendPaymentListData['summary'], ctx: InvoiceContext = {},
): PaymentListItem {
  return {
    id:                 item.id,
    docNumber:          item.receiptNumber ?? item.id,
    division:           'PI',
    invoiceId:          item.invoiceId,
    invoiceNumber:      ctx.invoiceNumber ?? item.invoice?.invoiceNumber ?? '—',
    insuredName:        '—',
    currency:           currencyOf(item.currency ?? item.invoice?.currency ?? ctx.currency),
    totalAmount:        moneyToNumber(summary?.balanceDue),
    paidAmount:         moneyToNumber(item.amount),
    remainingAmount:    moneyToNumber(summary?.remaining),
    dueDate:            '',
    paymentStatus:      item.status,
    verificationStatus: item.verificationStatus,
    isInstallment:      false,
    hasShipment:        false,
    createdAt:          toISO(item.createdAt),
    pendingApproval:    mapPendingApproval(item.pendingApproval),
  }
}

export function mapPaymentDetail(item: BackendIncomingPayment): PaymentDocument {
  const amount = moneyToNumber(item.amount)
  return {
    id:                  item.id,
    docNumber:           item.receiptNumber ?? item.id,
    division:            'PI',
    paymentStatus:       item.status,
    verificationStatus:  item.verificationStatus,
    invoiceId:           item.invoiceId,
    invoiceNumber:       item.invoice?.invoiceNumber ?? '—',
    insuredName:         '—',
    currency:            currencyOf(item.currency ?? item.invoice?.currency),
    totalAmount:         0,
    paidAmount:          amount,
    remainingAmount:     0,
    dueDate:             '',
    paidDate:            toISO(item.paymentDate) || undefined,
    isInstallment:       false,
    installments:        [],
    lastPaymentDate:     toISO(item.paymentDate) || undefined,
    lastPaymentAmount:   amount,
    lastPaymentMethod:   (item.paymentMethod ?? undefined) as PaymentDocument['lastPaymentMethod'],
    lastReferenceNumber: item.receiptNumber ?? undefined,
    internalNotes:       item.notes ?? undefined,
    createdBy:           item.recordedById ?? '',
    createdAt:           toISO(item.createdAt),
    updatedAt:           toISO(item.updatedAt),
    activity:            [],
    receiptNumber:       item.receiptNumber ?? undefined,
    bankName:            item.bank?.name ?? undefined,
    bankId:              item.bankId ?? undefined,
    proofUrl:            item.proofOfPaymentUrl ?? undefined,
    amountInWords:       item.amountInWords ?? undefined,
    verifiedByName:      item.verifiedBy?.fullname ?? undefined,
    verifiedAt:          item.verifiedAt ?? undefined,
    verificationNotes:   item.verificationNotes ?? undefined,
    pendingApproval:     mapPendingApproval(item.pendingApproval),
  }
}

// ── requests ─────────────────────────────────────────────────────
export function mapCreatePaymentPayload(p: {
  paidDate: string; paidAmount: number; paymentMethod: string; bankId?: string; receiptNumber?: string; notes?: string
}): BackendCreatePaymentPayload {
  return {
    paymentDate:   dateInputToISO(p.paidDate) ?? p.paidDate,
    amount:        toMoneyString(p.paidAmount),
    paymentMethod: p.paymentMethod || undefined,
    bankId:        p.bankId || undefined,
    receiptNumber: p.receiptNumber?.trim() || undefined, // empty → backend generates NNN/{KODE}-PPMI/{ROMAWI}/{TAHUN}
    notes:         p.notes?.trim() || undefined,
  }
}

export function mapUpdatePaymentPayload(p: {
  paidAmount?: number; paidDate?: string; paymentMethod?: string; bankId?: string; receiptNumber?: string; notes?: string
}): BackendUpdatePaymentPayload {
  const r: BackendUpdatePaymentPayload = {}
  if (p.paidAmount != null)         r.amount        = toMoneyString(p.paidAmount)
  if (p.paidDate)                   r.paymentDate   = dateInputToISO(p.paidDate)
  if (p.paymentMethod)              r.paymentMethod = p.paymentMethod
  if (p.bankId !== undefined)       r.bankId        = p.bankId || null
  if (p.receiptNumber !== undefined) r.receiptNumber = p.receiptNumber || null
  if (p.notes !== undefined)        r.notes         = p.notes || null
  return r
}

/** refund / delete: a non-blank reason (max 2000) is required by the backend. */
export function requireReason(reason: string): string {
  const r = reason.trim()
  if (!r) throw new Error('A reason is required')
  if (r.length > 2000) throw new Error('The reason is too long (max 2000 characters)')
  return r
}

export function mapVerifyPayload(status: 'VERIFIED' | 'REJECTED', notes?: string): BackendVerifyPaymentPayload {
  const n = notes?.trim()
  if (status === 'REJECTED' && !n) throw new Error('Notes are required when rejecting a payment')
  return { status, ...(n ? { notes: n } : {}) }
}

export function mapPaymentQueryParams(_filters: PaymentFilters & { page?: number } = {}): Record<string, never> {
  // GET /invoices/:id/incoming-payments takes no query parameters (it returns every payment of the invoice).
  return {}
}
