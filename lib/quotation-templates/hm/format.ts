// FILE: lib/quotation-templates/hm/format.ts
// Validation (only what the backend can store) + display helpers. Number parsing lives in ../cargo/decimal (shared,
// string-based, never floating-point arithmetic).

import { parseAmount, parsePercentToFraction } from '../cargo/decimal'
import { isValidDay } from '../cargo/format'
import { parseInstallments } from './installments'
import type { HmFormData } from './types'

export { formatAmount, formatLongDate, formatPercent, isValidDay } from '../cargo/format'

/** Field → message. Never throws, never mutates. */
export function hmFieldErrors(data: Partial<HmFormData>): Record<string, string> {
  const e: Record<string, string> = {}
  const rate = parsePercentToFraction(data.rate, 'Rate'); if (!rate.ok) e.rate = rate.error
  if (data.brokerageEnabled) {
    const b = parsePercentToFraction(data.brokerage, 'Brokerage')
    if (!b.ok) e.brokerage = b.error
    else if (b.value === undefined) e.brokerage = 'Enter the brokerage percentage, or switch the brokerage line off.'
  }
  const sum = parseAmount(data.sumInsured, 'Sum insured'); if (!sum.ok) e.sumInsured = sum.error
  const cur = (data.sumInsuredCurrency ?? '').trim()
  if (cur !== '' && !/^[A-Za-z]{3}$/.test(cur)) e.sumInsuredCurrency = 'Currency must be a 3-letter code such as IDR, USD or SGD.'
  if ((data.quotationDate ?? '') !== '' && !isValidDay(data.quotationDate as string)) e.quotationDate = 'Enter a valid date.'
  const v = data.vessel
  if (v) {
    if (v.yearOfBuild.trim() !== '' && !/^(1[89]|20)\d{2}$/.test(v.yearOfBuild.trim())) e.yearOfBuild = 'YOB must be a 4-digit year.'
    const gt = parseAmount(v.grossTonnage, 'GT'); if (!gt.ok) e.grossTonnage = gt.error
  }
  if (data.premiumPaymentEnabled) {
    const inst = parseInstallments(data.installments ?? [])
    if (!inst.ok) e.installments = inst.errors.join(' ')
  }
  const emptyClauses = (data.clauses ?? []).filter((c) => c.selected && c.text.trim() === '')
  if (emptyClauses.length) e.clauses = `${emptyClauses.length} selected clause${emptyClauses.length > 1 ? 's have' : ' has'} no wording — enter text or remove ${emptyClauses.length > 1 ? 'them' : 'it'}.`
  const emptyWarr = (data.warranties ?? []).filter((w) => (w.kind === 'text' ? w.text.trim() === '' : w.intro.trim() === ''))
  if (emptyWarr.length) e.warranties = `${emptyWarr.length} warrant${emptyWarr.length > 1 ? 'ies have' : 'y has'} no wording — enter text or remove ${emptyWarr.length > 1 ? 'them' : 'it'}.`
  return e
}

export const validateHmData = (data: HmFormData): string[] => Object.values(hmFieldErrors(data))
