// Pure helpers for the Finance Monitor screens (rules mirrored from finance.validation.ts — UX only, the backend validates again).
import { exactAmount } from '@/lib/finance-documents/papers'
import { DUE_KINDS, type CurrencyTotals, type DueItem, type DuePaymentsFilters, type DueKind } from '@/types/finance'

export const MAX_REPORT_DAYS = 366
export const MAX_DUE_LIMIT = 200

const DAY_MS = 86_400_000
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/

const dayNumber = (d: string) => Date.parse(`${d}T00:00:00.000Z`) / DAY_MS

/** A real calendar date in YYYY-MM-DD (2026-02-30 is refused, like the backend's z.iso.date). */
export function isIsoDay(v: string | undefined): v is string {
  if (!v || !ISO_DAY.test(v)) return false
  const t = Date.parse(`${v}T00:00:00.000Z`)
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === v
}

/** Today in Asia/Jakarta as YYYY-MM-DD (the backend's calendar). */
export function jakartaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

export function addDaysIso(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) + n * DAY_MS).toISOString().slice(0, 10)
}

/** Default report window: the last 8 weeks up to today. */
export function defaultReportRange(now = new Date()): { from: string; to: string } {
  const to = jakartaToday(now)
  return { from: addDaysIso(to, -55), to }
}

/** null when valid, else the message (from ≤ to, both dates, at most 366 days counting both ends). */
export function validateReportRange(from: string | undefined, to: string | undefined): string | null {
  if (!isIsoDay(from) || !isIsoDay(to)) return 'Choose a start and an end date'
  if (dayNumber(from) > dayNumber(to)) return 'The start date must not be after the end date'
  if (dayNumber(to) - dayNumber(from) + 1 > MAX_REPORT_DAYS) return `The range may cover at most ${MAX_REPORT_DAYS} days`
  return null
}

export function buildDueQuery(f: DuePaymentsFilters): Record<string, string | number> {
  const p: Record<string, string | number> = {}
  if (isIsoDay(f.from)) p.from = f.from
  if (isIsoDay(f.to)) p.to = f.to
  if (f.status && f.status !== 'ALL') p.status = f.status
  if (f.kind && (DUE_KINDS as readonly string[]).includes(f.kind)) p.kind = f.kind
  const cur = f.currency?.trim().toUpperCase()
  if (cur && /^[A-Z]{3}$/.test(cur)) p.currency = cur
  if (f.page && f.page > 1) p.page = f.page
  if (f.limit) p.limit = Math.min(Math.max(1, Math.trunc(f.limit)), MAX_DUE_LIMIT)
  return p
}

/** "IDR 1,250.00" — a zero total still shows as 0.00 (exactAmount prints a dash for zero). */
export function money(value: string | null | undefined, currency: string): string {
  const s = exactAmount(value, currency)
  return s === '—' && value !== undefined && value !== null && /^0+(\.0+)?$/.test(String(value)) ? `${currency} 0.00` : s
}

export const KIND_LABEL: Record<DueKind, string> = { INCOMING: 'Incoming (insured)', OUTGOING: 'Outgoing (insurer)', GENERAL: 'General' }

/** Where a due row can be opened. Outgoing rows carry only a policy number, so the caller passes number → id. */
export function dueItemHref(item: DueItem, policyIds: Record<string, string> = {}): string | null {
  const r = item.reference as Partial<{ invoiceId: string; voucherId: string }>
  if (item.kind === 'INCOMING' && r.invoiceId) return `/dashboard/invoice/${r.invoiceId}`
  const o = item.reference as Partial<{ outgoingPaymentId: string; policyNumber: string | null }>
  const policyId = o.policyNumber ? policyIds[o.policyNumber] : undefined
  if (item.kind === 'OUTGOING' && o.outgoingPaymentId && policyId) return `/dashboard/outgoing-payment/${o.outgoingPaymentId}?policyId=${policyId}`
  if (item.kind === 'GENERAL' && r.voucherId) return `/dashboard/voucher/${r.voucherId}`
  return null
}

export function dueItemLabel(item: DueItem): string {
  const r = item.reference as Partial<{ invoiceNumber: string; vesselName: string | null; policyNumber: string | null; insuranceCompanyName: string; voucherNumber: string }>
  const inst = item.installmentOrder ? ` · installment ${item.installmentOrder}` : ''
  if (item.kind === 'INCOMING') return `${r.invoiceNumber ?? '—'}${r.vesselName ? ` · ${r.vesselName}` : ''}${inst}`
  if (item.kind === 'OUTGOING') return `${r.policyNumber ?? 'Policy'}${inst}`
  return r.voucherNumber ?? '—'
}

/** Sum of period totals per currency for one flow, as a list for display. */
export function currencyRows(t: CurrencyTotals | undefined): { currency: string; total: string; count: number }[] {
  return Object.entries(t ?? {}).map(([currency, v]) => ({ currency, total: v.total, count: v.count }))
}
