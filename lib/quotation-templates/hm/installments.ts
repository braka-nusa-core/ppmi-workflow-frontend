// FILE: lib/quotation-templates/hm/installments.ts
// Premium-payment installments. Backend: HmQuotationInstallment { installmentNo, percentage Decimal(5,2),
// dueAfterDays Int }, replaced as a whole when `installments` is sent; with premiumPaymentEnabled the backend requires
// EXACTLY FOUR active rows at submit. The paper's default is 4 × 25 % at 30 / 60 / 90 / 120 days.

import { amountToText } from '../cargo/decimal'
import type { HmInstallmentInput } from '@/types/hm'
import type { HmQuotationInstallmentSummary } from '@/types/quotation'
import type { HmInstallmentRow } from './types'

export const HM_INSTALLMENT_COUNT = 4

export const defaultInstallments = (): HmInstallmentRow[] => [30, 60, 90, 120].map((d, i) => ({ installmentNo: i + 1, percentage: '25', dueAfterDays: String(d) }))

/** 1 → "1st", 2 → "2nd", 3 → "3rd", 4 → "4th", 11 → "11th", 21 → "21st", 120 → "120th". */
export function ordinal(n: number): string {
  const v = n % 100
  if (v >= 11 && v <= 13) return `${n}th`
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`
}

const PCT_RE = /^\d+(\.\d{1,2})?$/
const toCents = (s: string) => { const [i, f = ''] = s.split('.'); return Number(i) * 100 + Number(f.padEnd(2, '0')) }

export type InstallmentParse = { ok: true; payload: HmInstallmentInput[] } | { ok: false; errors: string[] }

/** Validates the schedule exactly as far as the contract allows (4 rows, 0–100 with ≤2 decimals, whole days, total 100 %). */
export function parseInstallments(rows: readonly HmInstallmentRow[]): InstallmentParse {
  const errors: string[] = []
  if (rows.length !== HM_INSTALLMENT_COUNT) errors.push(`Premium payment needs exactly ${HM_INSTALLMENT_COUNT} installments.`)
  let total = 0
  const payload: HmInstallmentInput[] = []
  rows.forEach((r, i) => {
    const label = `Installment ${i + 1}`
    const pct = r.percentage.trim(); const days = r.dueAfterDays.trim()
    let ok = true
    if (!PCT_RE.test(pct) || toCents(pct) > 10000) { errors.push(`${label}: percentage must be 0–100 with at most 2 decimals.`); ok = false }
    if (!/^\d+$/.test(days)) { errors.push(`${label}: due days must be a whole number.`); ok = false }
    if (ok) { total += toCents(pct); payload.push({ installmentNo: i + 1, percentage: Number(pct), dueAfterDays: Number(days), sortOrder: i }) }
  })
  if (!errors.length && total !== 10000) errors.push(`The installment percentages add up to ${(total / 100).toFixed(2).replace(/\.?0+$/, '')}%, not 100%.`)
  return errors.length ? { ok: false, errors } : { ok: true, payload }
}

export function installmentsFromBackend(items: readonly HmQuotationInstallmentSummary[] | undefined): HmInstallmentRow[] {
  const live = [...(items ?? [])].filter((i) => !i.deletedAt).sort((a, b) => a.installmentNo - b.installmentNo)
  return live.map((i, k) => ({ installmentNo: k + 1, percentage: amountToText(i.percentage), dueAfterDays: i.dueAfterDays === null ? '' : String(i.dueAfterDays) }))
}

/** "1st Installment due date on 30th days from inception date (25%)" — the paper's own sentence. */
export function installmentLine(r: HmInstallmentRow, i: number): string {
  const pct = r.percentage.trim().includes('.') ? r.percentage.trim().replace(/0+$/, '').replace(/\.$/, '') : r.percentage.trim()
  const days = Number(r.dueAfterDays)
  return `${ordinal(i + 1)} Installment due date on ${Number.isFinite(days) ? ordinal(days) : r.dueAfterDays} days from inception date (${pct}%)`
}

/** True when two schedules would store the same values (so an unchanged schedule is never re-sent). */
export function sameInstallments(a: readonly HmInstallmentRow[], b: readonly HmInstallmentRow[]): boolean {
  return a.length === b.length && a.every((r, i) => Number(r.percentage) === Number(b[i].percentage) && Number(r.dueAfterDays) === Number(b[i].dueAfterDays))
}
