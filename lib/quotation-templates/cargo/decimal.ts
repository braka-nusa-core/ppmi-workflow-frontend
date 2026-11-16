// FILE: lib/quotation-templates/cargo/decimal.ts
// Centralised decimal handling for the Cargo paper. Verified against the backend:
//   Quotation.rate       Decimal(15,4)  — a FRACTION (0.0125 = 1.25 %), payload type `number` (zod z.number())
//   Quotation.brokerage  Decimal(15,4)  — payload type `number`; the backend docs example (0.01) is a fraction too
//   Quotation.sumInsured Decimal(15,2)  — payload type `number`, non-negative
// All percent ⇄ fraction conversion is done on DIGIT STRINGS, never with `* 100` / `/ 100`, so there is no
// floating-point drift. Nothing is silently clamped or rounded: input the backend cannot store is an error.

export type Parsed<T> = { ok: true; value: T | undefined; text: string } | { ok: false; error: string }

const PERCENT_RE = /^\d+(\.\d+)?$/
const AMOUNT_RE = /^\d+(\.\d+)?$/

/** Stored fraction (string "0.0125" | number | null) → percent text for the form ("1.25"). '' when empty. */
export function fractionToPercentText(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  let s = typeof value === 'number' ? (Number.isFinite(value) ? value.toFixed(4) : '') : value.trim()
  if (s === '') return ''
  if (!PERCENT_RE.test(s)) {
    // exponent notation etc. — normalise through Number, once, at the storage precision
    const n = Number(s)
    if (!Number.isFinite(n) || n < 0) return s
    s = n.toFixed(4)
  }
  const [int, frac = ''] = s.split('.')
  const f4 = frac.padEnd(4, '0')
  const newInt = (int + f4.slice(0, 2)).replace(/^0+(?=\d)/, '')
  let newFrac = f4.slice(2)
  while (newFrac.length > 2 && newFrac.endsWith('0')) newFrac = newFrac.slice(0, -1)
  return `${newInt}.${newFrac}`
}

/**
 * Percent typed by the user ("1.25") → backend fraction number (0.0125).
 * Accepts at most 2 decimals (the backend keeps 4 decimals of the fraction), 0–100. Empty → ok/undefined.
 */
export function parsePercentToFraction(input: string | null | undefined, label = 'Rate'): Parsed<number> {
  const raw = (input ?? '').trim()
  if (raw === '') return { ok: true, value: undefined, text: '' }
  if (!PERCENT_RE.test(raw)) return { ok: false, error: `${label} must be a number such as 1.25 (percent, no % sign).` }
  const [int, frac = ''] = raw.split('.')
  if (frac.length > 2) return { ok: false, error: `${label} supports at most 2 decimal places (the system stores 4 decimals of the fraction, e.g. 1.25% = 0.0125).` }
  const basisPoints = Number(int) * 100 + Number(frac.padEnd(2, '0'))
  if (!Number.isSafeInteger(basisPoints) || basisPoints > 10000) return { ok: false, error: `${label} cannot exceed 100%.` }
  const digits = String(basisPoints).padStart(5, '0')
  const fraction = `${digits.slice(0, -4)}.${digits.slice(-4)}`
  return { ok: true, value: Number(fraction), text: fractionToPercentText(fraction) }
}

/** Human display of a percent text: "2.50" → "2.5", "20.00" → "20". */
export function trimPercentText(text: string): string {
  if (!text.includes('.')) return text
  return text.replace(/0+$/, '').replace(/\.$/, '')
}

/** Amount typed by the user ("1000000.50") → number for Decimal(15,2). Plain digits only; max 2 decimals, 13 integer digits. */
export function parseAmount(input: string | null | undefined, label = 'Sum insured'): Parsed<number> {
  const raw = (input ?? '').trim()
  if (raw === '') return { ok: true, value: undefined, text: '' }
  if (!AMOUNT_RE.test(raw)) return { ok: false, error: `${label} must be a plain number such as 1250000 or 1250000.50 (no separators).` }
  const [int, frac = ''] = raw.split('.')
  if (frac.length > 2) return { ok: false, error: `${label} supports at most 2 decimal places.` }
  if (int.replace(/^0+(?=\d)/, '').length > 13) return { ok: false, error: `${label} is too large (max 13 digits before the decimal point).` }
  const n = Number(raw)
  return { ok: true, value: n, text: frac ? `${int}.${frac}` : int }
}

/** Stored decimal (string | number | null) → text for the form. Keeps exactly what the backend returned, minus ".00". */
export function amountToText(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return ''
  const s = typeof value === 'number' ? String(value) : value.trim()
  if (!AMOUNT_RE.test(s)) return s
  return s.includes('.') ? s.replace(/\.?0+$/, '') : s
}
