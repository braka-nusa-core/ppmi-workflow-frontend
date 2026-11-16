// FILE: lib/quotation-templates/cargo/format.ts
// Validation (what the backend can actually store) and display formatting for the Cargo paper.
// Percent/amount parsing lives in decimal.ts; this file only composes it.

import { parseAmount, parsePercentToFraction, trimPercentText } from './decimal'
import type { CargoFormData } from './types'

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

export const isValidDay = (s: string): boolean => {
  if (!DAY_RE.test(s)) return false
  const [y, m, d] = s.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}

/** Field → message. Only fields the user can fix are listed. Never throws, never mutates. */
export function cargoFieldErrors(data: Partial<CargoFormData>): Record<string, string> {
  const e: Record<string, string> = {}
  const rate = parsePercentToFraction(data.rate, 'Rate')
  if (!rate.ok) e.rate = rate.error
  if (data.brokerageVisible) {
    const b = parsePercentToFraction(data.brokerage, 'Brokerage')
    if (!b.ok) e.brokerage = b.error
    else if (b.value === undefined) e.brokerage = 'Enter the brokerage percentage, or switch the brokerage line off.'
  }
  const sum = parseAmount(data.sumInsured, 'Sum insured')
  if (!sum.ok) e.sumInsured = sum.error
  const cur = (data.sumInsuredCurrency ?? '').trim()
  if (cur !== '' && !/^[A-Za-z]{3}$/.test(cur)) e.sumInsuredCurrency = 'Currency must be a 3-letter code such as USD or IDR.'
  for (const f of ['quotationDate', 'etd', 'eta'] as const) {
    const v = data[f] ?? ''
    if (v !== '' && !isValidDay(v)) e[f] = 'Enter a valid date.'
  }
  if (!e.etd && !e.eta && data.etd && data.eta && data.eta < data.etd) e.eta = 'ETA is earlier than ETD.'
  const empty = (data.clauses ?? []).filter((c) => c.selected && c.text.trim() === '')
  if (empty.length) e.clauses = `${empty.length} selected clause${empty.length > 1 ? 's have' : ' has'} no wording — enter text or remove ${empty.length > 1 ? 'them' : 'it'}.`
  return e
}

/** Messages for the workspace's error list (it gates PDF generation on this being empty). */
export const validateCargoData = (data: CargoFormData): string[] => Object.values(cargoFieldErrors(data))

// ─── display ───

/** 2026-11-12 → "12 November 2026". Pure string handling (no Date/time-zone involved). */
export function formatLongDate(day: string | null | undefined): string {
  if (!day || !isValidDay(day)) return ''
  const [y, m, d] = day.split('-').map(Number)
  return `${d} ${MONTHS[m - 1]} ${y}`
}

/** "1250000.5" → "1,250,000.50". Falls back to the raw text if it is not a valid amount. */
export function formatAmount(text: string): string {
  const p = parseAmount(text)
  if (!p.ok || p.value === undefined) return text.trim()
  const [int, frac = ''] = p.text.split('.')
  return `${int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${frac.padEnd(2, '0')}`
}

/** "1.25" → "1.25%", "20.00" → "20%". Invalid text is shown as typed so the preview never hides what the user entered. */
export function formatPercent(text: string): string {
  const p = parsePercentToFraction(text)
  if (!p.ok) return `${text.trim()}%`
  return p.value === undefined ? '' : `${trimPercentText(p.text)}%`
}
