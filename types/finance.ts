/**
 * Finance Monitor — backend contract (finance.controller.ts / finance.service.ts / finance.validation.ts), all `payment:read`:
 *   GET /finance/due-payments        ?from&to (YYYY-MM-DD) &status=UPCOMING|OVERDUE|ALL &kind=INCOMING|OUTGOING|GENERAL &currency=XXX &page &limit(≤200)
 *   GET /finance/reports/payments    ?from&to (required, ≤366 days) &groupBy=week|month
 *   GET /finance/verification-queue  (no params; each list capped at `limit` = 100)
 * `{ success, data }` envelope; ids `_id` (unwrap → id); Decimal amounts are STRINGS; dates are Asia/Jakarta calendar days.
 */
export const DUE_KINDS = ['INCOMING', 'OUTGOING', 'GENERAL'] as const
export type DueKind = (typeof DUE_KINDS)[number]
export type DueStatus = 'UPCOMING' | 'OVERDUE' | 'ALL'
export type ReportGroupBy = 'week' | 'month'

export interface IncomingReference { invoiceId: string; invoiceNumber: string; vesselName: string | null }
export interface OutgoingReference { outgoingPaymentId: string; policyNumber: string | null; insuranceCompanyName: string; quotationNumber: string | null }
export interface GeneralReference { voucherId: string; voucherNumber: string; description: string | null }

export interface DueItem {
  kind: DueKind
  sourceType: 'INVOICE_INSTALLMENT' | 'INVOICE' | 'OUTGOING_INSTALLMENT' | 'VOUCHER'
  sourceId: string
  dueDate: string
  currency: string
  amount: string
  outstanding: string
  installmentOrder: number | null
  counterparty: string | null
  reference: IncomingReference | OutgoingReference | GeneralReference
  isOverdue: boolean
  daysOverdue: number
}

export interface DueCurrencyTotal { outstanding: string; overdue: string; count: number }

export interface DuePaymentsResponse {
  items: DueItem[]
  total: number
  page: number
  limit: number
  /** Jakarta "today" the backend used to decide overdue. */
  today: string
  /** Per currency, over ALL matching rows (not only the page). */
  totals: Record<string, DueCurrencyTotal>
}

export interface DuePaymentsFilters {
  from?: string; to?: string; status?: DueStatus; kind?: DueKind; currency?: string; page?: number; limit?: number
}

export type CurrencyTotals = Record<string, { total: string; count: number }>

export interface PaymentReportPeriod {
  periodStart: string; periodEnd: string
  incoming: CurrencyTotals; outgoing: CurrencyTotals; general: CurrencyTotals
}

export interface PaymentReport {
  from: string; to: string; groupBy: ReportGroupBy; timezone: string
  periods: PaymentReportPeriod[]
  totals: { incoming: CurrencyTotals; outgoing: CurrencyTotals; general: CurrencyTotals }
}

export interface PaymentReportFilters { from: string; to: string; groupBy?: ReportGroupBy }

export interface QueueIncomingPayment {
  id: string; invoiceId: string; paymentDate: string | null; amount: string; currency: string; paymentMethod: string | null
  receiptNumber: string | null; proofOfPaymentUrl: string | null; status: string; recordedById: string | null; createdAt: string
  invoiceNumber: string; billToName: string | null
}
export interface QueueApprovalRequest {
  id: string; action: 'INCOMING_REFUND' | 'INCOMING_DELETE' | 'OUTGOING_INSTALLMENT_DELETE'; status: string; reason: string
  requestedById: string; createdAt: string; incomingPaymentId: string | null; outgoingInstallmentId: string | null
  incomingPayment: { receiptNumber: string | null; amount: string; currency: string | null; paymentDate: string | null; invoiceId: string; invoice: { invoiceNumber: string } } | null
  outgoingInstallment: { installmentOrder: number | null; amount: string; paymentDate: string | null; outgoingPaymentId: string; currency: string; insuranceCompanyName: string } | null
}
export interface QueueVoucher {
  id: string; voucherNumber: string; type: string; status: string; voucherDate: string; dueDate: string | null; currency: string; amount: string
  payee: string | null; description: string | null; invoiceId: string | null; outgoingPaymentId: string | null; createdById: string | null; submittedAt: string | null
}

export interface VerificationQueue {
  incomingPayments: QueueIncomingPayment[]
  approvalRequests: QueueApprovalRequest[]
  vouchers: QueueVoucher[]
  /** Real totals — a list is cut at `limit`. */
  counts: { incomingPayments: number; approvalRequests: number; vouchers: number }
  limit: number
}
