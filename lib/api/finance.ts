// Finance Monitor API — finance.controller.ts (payment:read). `{ success, data }` + `_id` → unwrap. No endpoint, filter or aggregate
// beyond what the backend supports is invented here.
import { get } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import { validateReportRange, buildDueQuery } from '@/lib/financeMonitor'
import type { DuePaymentsFilters, DuePaymentsResponse, PaymentReport, PaymentReportFilters, VerificationQueue } from '@/types/finance'

export async function fetchDuePayments(filters: DuePaymentsFilters = {}): Promise<DuePaymentsResponse> {
  const params = buildDueQuery(filters)
  return unwrap<DuePaymentsResponse | undefined>(await get<WireEnvelope<DuePaymentsResponse>>('/finance/due-payments', { params }))
    ?? { items: [], total: 0, page: 1, limit: filters.limit ?? 50, today: '', totals: {} }
}

/** from + to are required (YYYY-MM-DD, at most 366 days); the range is checked before the request is made. */
export async function fetchPaymentReport(filters: PaymentReportFilters): Promise<PaymentReport> {
  const problem = validateReportRange(filters.from, filters.to)
  if (problem) throw new Error(problem)
  const params = { from: filters.from, to: filters.to, groupBy: filters.groupBy ?? 'week' }
  return unwrap<PaymentReport>(await get<WireEnvelope<PaymentReport>>('/finance/reports/payments', { params }))
}

export async function fetchVerificationQueue(): Promise<VerificationQueue> {
  return unwrap<VerificationQueue>(await get<WireEnvelope<VerificationQueue>>('/finance/verification-queue'))
}
