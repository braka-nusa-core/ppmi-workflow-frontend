/**
 * Money for finance payloads. The backend (payments.validation.ts `moneySchema`) accepts a number or numeric string
 * that is > 0 with AT MOST 2 decimals — values are never rounded here (rounding silently changes what Finance typed);
 * anything else is refused before it is sent.
 */
export function toMoneyString(value: number | string): string {
  const n = typeof value === 'number' ? value : Number(String(value).trim())
  if (!Number.isFinite(n) || n <= 0) throw new Error('Amount must be greater than 0')
  const s = n.toFixed(2)
  if (Math.abs(Number(s) - n) > 1e-9) throw new Error('Amount can have at most 2 decimal places')
  return s
}

/** Backend Decimal (serialised as string) → number for display only; null/undefined/'' → 0. */
export function moneyToNumber(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === '') return 0
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}
