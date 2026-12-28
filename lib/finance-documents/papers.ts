// FILE: lib/finance-documents/papers.ts
// Pure models of the two PPMI payment papers (PROVISIONAL layouts — not approved templates). A builder turns real data
// (form values / backend rows) into display strings; a value that is not available is printed as a dash, never invented.
//   Payment Voucher (PPMI):          Voucher No, Date, Name Bank Of Account, Amount, Description, two signatories
//   Payment Receipt (The Insured):   Voucher No, Date Of Inception, Type Of Insurance, The Insured, Invoice No, Name of Vessel,
//                                    Period of Date, Currency / Amount / Premium Payment, Date of Payment, Signed for / Approved By (blank)
import { DASH, longDate, text } from './format'

type Currency = 'IDR' | 'USD' | string | undefined | null

/** "IDR 1,250,000.50" from an exact decimal string — no float, no rounding. Dash when empty/invalid/zero. */
export function exactAmount(value: string | number | null | undefined, currency: Currency): string {
  const raw = value === null || value === undefined ? '' : String(value).trim()
  if (!/^\d+(\.\d+)?$/.test(raw) || !/[1-9]/.test(raw)) return DASH
  const [int, frac = ''] = raw.split('.')
  const grouped = int.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${currency ? `${currency} ` : ''}${grouped}.${frac.padEnd(2, '0').slice(0, 2)}`
}

/** Amount as written on the PPMI templates: "Rp. 688.555,-" / "$ 3.515". String based, no rounding. */
export function templateAmount(value: string | number | null | undefined, currency: Currency, dash = false): string {
  const exact = exactAmount(value, null)
  if (exact === DASH) return DASH
  const [int, frac] = exact.split('.')
  const n = `${int.replace(/,/g, '.')}${frac === '00' ? '' : `,${frac}`}`
  if (currency === 'IDR') return `Rp. ${n}${dash && frac === '00' ? ',-' : ''}`
  if (currency === 'USD') return `$ ${n}`
  return currency ? `${currency} ${n}` : n
}

// ── Payment Voucher (PPMI) ────────────────────────────────────────
export interface PaymentVoucherInput {
  voucherNumber?: string | null
  voucherDate?: string | null
  bankName?: string | null
  bankAccountName?: string | null
  bankAccountNumber?: string | null
  currency?: Currency
  amount?: string | number | null
  description?: string | null
  signedByName?: string | null
  acknowledgedByName?: string | null
}

export interface PaymentVoucherPaperModel {
  title: string
  voucherNo: string; date: string; bankOfAccount: string; amount: string; description: string
  signatories: { role: string; name: string }[]
}

export function buildPaymentVoucherPaper(i: PaymentVoucherInput): PaymentVoucherPaperModel {
  const bank = [i.bankName, i.bankAccountName, i.bankAccountNumber].map((s) => (s ?? '').trim()).filter(Boolean).join(' — ')
  return {
    title: 'Payment Voucher',
    voucherNo: text(i.voucherNumber),
    date: longDate(i.voucherDate),
    bankOfAccount: bank || DASH,
    amount: templateAmount(i.amount, i.currency, true),
    description: text(i.description),
    signatories: [
      { role: 'Sign For and on be Approved By half for :', name: text(i.signedByName) },
      { role: 'Approver By :', name: text(i.acknowledgedByName) },
    ],
  }
}

// ── Payment Receipt (The Insured) ─────────────────────────────────
export interface PaymentReceiptInput {
  /** Number printed as "Voucher No": the receipt number of the payment, or the number of a Premium — Insured voucher. */
  voucherNumber?: string | null
  dateOfInception?: string | null          // invoice.policy.periodStart
  typeOfInsurance?: string | null          // invoice.insuranceTypeLabel
  theInsured?: string | null               // invoice.billToName
  invoiceNumber?: string | null
  vesselName?: string | null               // invoice.vesselName
  periodStart?: string | null
  periodEnd?: string | null
  currency?: Currency
  amount?: string | number | null
  /** Only when the installment number is known — printed as "/installment N". */
  installmentNo?: number | null
  paymentDate?: string | null
}

export interface PaymentReceiptPaperModel {
  title: string
  subtitle: string
  meta: { label: string; value: string }[]
  rows: { label: string; value: string }[]
  /** Printed empty on purpose (the signer is not agreed yet). */
  signatures: { role: string }[]
}

export function buildPaymentReceiptPaper(i: PaymentReceiptInput): PaymentReceiptPaperModel {
  const period = i.periodStart && i.periodEnd ? `${longDate(i.periodStart)} – ${longDate(i.periodEnd)}` : DASH
  const amount = templateAmount(i.amount, i.currency)
  const premium = amount === DASH ? DASH : `${amount}${i.installmentNo ? ` /installment ${i.installmentNo}` : ''}`
  return {
    title: 'PAYMENT RECEIPT',
    subtitle: 'THE INSURED',
    meta: [
      { label: 'Voucher No', value: text(i.voucherNumber) },
      { label: 'Date Of Inception', value: longDate(i.dateOfInception) },
      { label: 'Type Of Insurance', value: text(i.typeOfInsurance) },
    ],
    rows: [
      { label: 'The Insured', value: text(i.theInsured) },
      { label: 'Invoice No', value: text(i.invoiceNumber) },
      { label: 'Name of Vessel', value: text(i.vesselName) },
      { label: 'Period of Date', value: period },
      { label: 'Currency/Amount/Premium Payment', value: premium },
      { label: 'Date of Payment', value: longDate(i.paymentDate) },
    ],
    signatures: [{ role: 'Signed for and on Behalf of:' }, { role: 'Approved By:' }],
  }
}
