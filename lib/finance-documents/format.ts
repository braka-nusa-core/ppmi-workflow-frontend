// FILE: lib/finance-documents/format.ts
// Small helpers shared by the three builders. Dates/currency reuse lib/format.ts.
import { format, parseISO } from 'date-fns'
import { formatCurrency, formatDate } from '@/lib/format'

export const DASH = '—'

/** Trimmed text, or a dash when empty/undefined. */
export function text(v: string | null | undefined): string {
  const t = typeof v === 'string' ? v.trim() : ''
  return t === '' ? DASH : t
}

/** Date as lib/format.formatDate (dash when empty). */
export function date(v: string | null | undefined): string {
  return v ? formatDate(v) : DASH
}

/** Positive finite amount in the given currency, otherwise a dash (0 / NaN / undefined are "not entered"). */
export function money(v: number | null | undefined, currency: 'IDR' | 'USD' | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return DASH
  return formatCurrency(v, currency === 'USD' ? 'USD' : 'IDR')
}

/** NaN-safe number (the form's valueAsNumber gives NaN for an empty input). */
export function num(v: number | null | undefined): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

export function divisionLabel(d: string | undefined): string {
  if (d === 'PI') return 'P&I'
  if (d === 'HM') return 'H&M'
  if (d === 'CARGO') return 'Cargo'
  return DASH
}

/** "July 20, 2026" — the invoice paper's date style. Dash when empty; raw text when unparsable. */
export function longDate(v: string | null | undefined): string {
  if (!v) return DASH
  try { return format(parseISO(v), 'MMMM d, yyyy') } catch { return v }
}

/** "IDR 42,950,195.25" — the invoice paper's amount style (code + 2 decimals). Dash for 0 / NaN / empty. */
export function codeAmount(v: number | null | undefined, currency: 'IDR' | 'USD' | undefined): string {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return DASH
  return `${currency ?? 'IDR'} ${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
