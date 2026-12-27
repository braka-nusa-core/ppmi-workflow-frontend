/**
 * The inputs report an empty field as '' (or NaN for numbers), which the backend refuses for optional fields.
 * Create omits them; edit passes `emptyAs: null` so that clearing a text field really clears it.
 */
const CLEARABLE = ['insuranceTypeLabel', 'billToAddress', 'coverName', 'paymentDetail', 'notes', 'signerName', 'signerTitle', 'bankId']

export function cleanInvoiceValues<T>(values: T, emptyAs?: null): T {
  const clean = (value: unknown, key = ''): unknown => {
    if (typeof value === 'string' && value.trim() === '') return emptyAs === null && CLEARABLE.includes(key) ? null : undefined
    if (typeof value === 'number' && Number.isNaN(value)) return undefined
    if (Array.isArray(value)) return value.map((v) => clean(v))
    if (value && typeof value === 'object' && !(value instanceof Date)) {
      return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, clean(v, k)]).filter(([, v]) => v !== undefined),
      )
    }
    return value
  }
  return clean(values) as T
}

/** `<input type="date">` only shows a YYYY-MM-DD string; a Date object leaves it blank. */
export function toDateInput(value: string | Date): Date {
  return new Date(value).toISOString().slice(0, 10) as unknown as Date
}
