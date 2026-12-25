// Finance Monitor client + helpers against the real backend contract (finance.controller/service/validation). Mock tests only.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const h = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn(), patch: vi.fn(), del: vi.fn() }))
vi.mock('@/lib/api/client', () => h)

import { fetchDuePayments, fetchPaymentReport, fetchVerificationQueue } from '@/lib/api/finance'
import { buildDueQuery, validateReportRange, defaultReportRange, jakartaToday, addDaysIso, money, dueItemHref, dueItemLabel, currencyRows } from '@/lib/financeMonitor'
import type { DueItem } from '@/types/finance'

const item = (o: Partial<DueItem>): DueItem => ({ kind: 'INCOMING', sourceType: 'INVOICE_INSTALLMENT', sourceId: 'n1', dueDate: '2026-12-01T00:00:00.000Z', currency: 'IDR',
  amount: '1000.00', outstanding: '400.50', installmentOrder: 2, counterparty: 'PT A', isOverdue: true, daysOverdue: 3,
  reference: { invoiceId: 'i1', invoiceNumber: 'INV-1', vesselName: 'MV A' }, ...o })

describe('Finance API (real contract)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('due-payments: GET /finance/due-payments with only the supported filters', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { items: [item({})], total: 1, page: 1, limit: 25, today: '2026-12-04', totals: { IDR: { outstanding: '400.50', overdue: '400.50', count: 1 } } } })
    const res = await fetchDuePayments({ status: 'OVERDUE', kind: 'INCOMING', currency: 'idr', from: '2026-11-01', to: '2026-12-31', page: 2, limit: 25 })
    expect(h.get).toHaveBeenCalledWith('/finance/due-payments', { params: { from: '2026-11-01', to: '2026-12-31', status: 'OVERDUE', kind: 'INCOMING', currency: 'IDR', page: 2, limit: 25 } })
    expect(res.items[0].outstanding).toBe('400.50')
    expect(res.totals.IDR.count).toBe(1)
  })
  it('due-payments: ALL is the default (not sent); tolerates an envelope without data', async () => {
    h.get.mockResolvedValueOnce({ success: true })
    const res = await fetchDuePayments({ status: 'ALL' })
    expect(h.get).toHaveBeenCalledWith('/finance/due-payments', { params: {} })
    expect(res).toMatchObject({ items: [], total: 0, totals: {} })
  })
  it('report: GET /finance/reports/payments with from/to/groupBy', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { from: '2026-11-01', to: '2026-11-30', groupBy: 'month', timezone: 'Asia/Jakarta', periods: [], totals: { incoming: {}, outgoing: {}, general: {} } } })
    const r = await fetchPaymentReport({ from: '2026-11-01', to: '2026-11-30', groupBy: 'month' })
    expect(h.get).toHaveBeenCalledWith('/finance/reports/payments', { params: { from: '2026-11-01', to: '2026-11-30', groupBy: 'month' } })
    expect(r.groupBy).toBe('month')
  })
  it('report: refuses a bad range before any request (backend: from ≤ to, ≤ 366 days)', async () => {
    await expect(fetchPaymentReport({ from: '2026-12-31', to: '2026-12-01' })).rejects.toThrow(/start date/)
    await expect(fetchPaymentReport({ from: '2025-01-01', to: '2026-12-31' })).rejects.toThrow(/366/)
    await expect(fetchPaymentReport({ from: '', to: '2026-12-31' })).rejects.toThrow()
    expect(h.get).not.toHaveBeenCalled()
  })
  it('verification-queue: GET /finance/verification-queue and maps nested _id', async () => {
    h.get.mockResolvedValueOnce({ success: true, data: { incomingPayments: [{ _id: 'p1', invoiceNumber: 'INV-1' }], approvalRequests: [], vouchers: [{ _id: 'v1', voucherNumber: 'V-1' }],
      counts: { incomingPayments: 150, approvalRequests: 0, vouchers: 1 }, limit: 100 } })
    const q = await fetchVerificationQueue()
    expect(h.get).toHaveBeenCalledWith('/finance/verification-queue')
    expect(q.incomingPayments[0].id).toBe('p1')
    expect(q.vouchers[0].id).toBe('v1')
    expect(q.counts.incomingPayments).toBe(150) // real total, list is cut at `limit`
  })
})

describe('Finance helpers', () => {
  it('buildDueQuery drops invalid dates / kinds / currencies and caps limit at 200', () => {
    expect(buildDueQuery({ from: '2026-13-45', kind: 'BOGUS' as never, currency: 'RUPIAH', limit: 999, page: 1 })).toEqual({ limit: 200 })
    expect(buildDueQuery({ currency: ' usd ', page: 3 })).toEqual({ currency: 'USD', page: 3 })
  })
  it('validateReportRange mirrors the backend rules', () => {
    expect(validateReportRange('2026-01-01', '2026-12-31')).toBeNull()                // 365 days
    expect(validateReportRange('2026-01-01', '2027-01-01')).toBeNull()                // 366 days counting both ends = the maximum
    expect(validateReportRange('2026-01-01', '2027-01-02')).toMatch(/366/)            // 367 days is refused
    expect(validateReportRange('2026-12-02', '2026-12-01')).toMatch(/start/)
    expect(validateReportRange(undefined, '2026-12-01')).toMatch(/Choose/)
    expect(validateReportRange('2026-02-30', '2026-03-01')).toMatch(/Choose/)
  })
  it('Jakarta calendar: today and the default 8-week window', () => {
    expect(jakartaToday(new Date('2026-12-24T18:00:00.000Z'))).toBe('2026-12-25') // already tomorrow in Jakarta (UTC+7)
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01')
    const r = defaultReportRange(new Date('2026-12-24T03:00:00.000Z'))
    expect(r).toEqual({ from: '2026-10-30', to: '2026-12-24' })
    expect(validateReportRange(r.from, r.to)).toBeNull()
  })
  it('money keeps the backend string exact, and a zero total reads 0.00', () => {
    expect(money('400.50', 'IDR')).toBe('IDR 400.50')
    expect(money('0.00', 'USD')).toBe('USD 0.00')
    expect(money('12345678.9', 'IDR')).toBe('IDR 12,345,678.90')
  })
  it('due rows link to their invoice / voucher; outgoing rows have no policy id so no link', () => {
    expect(dueItemHref(item({}))).toBe('/dashboard/invoice/i1')
    expect(dueItemLabel(item({}))).toBe('INV-1 · MV A · installment 2')
    expect(dueItemHref(item({ kind: 'GENERAL', reference: { voucherId: 'v1', voucherNumber: 'V-1', description: null } }))).toBe('/dashboard/voucher/v1')
    const out = item({ kind: 'OUTGOING', installmentOrder: null, reference: { outgoingPaymentId: 'o1', policyNumber: 'POL-1', insuranceCompanyName: 'MSIG', quotationNumber: null } })
    expect(dueItemHref(out)).toBeNull()
    expect(dueItemLabel(out)).toBe('POL-1')
  })
  it('currencyRows lists per-currency totals', () => {
    expect(currencyRows({ IDR: { total: '10.00', count: 2 }, USD: { total: '1.00', count: 1 } })).toEqual([{ currency: 'IDR', total: '10.00', count: 2 }, { currency: 'USD', total: '1.00', count: 1 }])
    expect(currencyRows(undefined)).toEqual([])
  })
})
