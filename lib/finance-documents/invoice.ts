// FILE: lib/finance-documents/invoice.ts
// Create Invoice form values → INVOICE PAPER model, laid out like the PPMI
// invoice sample supplied by the client (Invoice_PT_Kertas_Nusantara…). The
// layout and fixed wording follow that sample; it is still PROVISIONAL until
// PPMI approves it as the template.
//
// Only CreateInvoiceFormData values are printed. Paper fields the form does not
// hold (Invoice No — assigned by the server on creation —, Cover, Policy No,
// Voyage, Subject Interest, Date of Sailing, TSI, Rate, Stamp Duty + Policy
// Cost, amount in words) print as a dash — never invented, never computed.
// No status is ever printed (an `expired` status is system-only, Blueprint §8).
// Internal Notes are excluded (the form: "not included in issued invoice").
//
// ASSUMPTION to confirm with PPMI: the form's "Invoice Amount (Subtotal)" is
// printed as the paper's Gross Premium / line Total; Nett Premium = Gross −
// Discount (the paper's "A-B"); Balance Due = Gross + Tax − Discount (exactly the
// arithmetic the form already shows as Total).
import type { CreateInvoiceFormData } from '@/lib/validations/invoice'
import { differenceInCalendarDays, isValid, parseISO } from 'date-fns'
import type { DocField } from './types'
import { DASH, codeAmount, divisionLabel, longDate, num, text } from './format'

export interface InvoicePreviewInput {
  values: Partial<CreateInvoiceFormData>
  /** Human-readable number of the linked Voucher Invoice, when loaded. */
  linkedVoucherNumber?: string
}

export interface InvoicePaper {
  /** Boxed label top-right (P&I / H&M / Cargo). */
  divisionBadge: string
  /** Sync key of the editor section each block belongs to (data-preview-section). */
  header: DocField[]            // Invoice No / Date / Cover (the three header rows of the sample)
  /** Form values that are NOT printed on the sample paper; shown beside the preview only. */
  notPrinted: DocField[]
  /** Non-blocking hints shown beside the preview only (never printed, never block submission). */
  warnings: string[]
  billTo: { name: string; address: string; contact: string }
  line: {
    vesselName: string; policyNo: string; voyageFrom: string; voyageTo: string; subjectInterest: string
    sailing: string; tsi: string; rate: string; total: string
  }
  amounts: DocField[]           // Gross Premium … Balance Due (last row = Balance Due)
  sumOf: string
  payment: { bankName: string; beneficiary: string; accountNo: string; branchSwift: string; details: string }
}

/** Blueprint §8: Due Date maximum 14 days. Hint only — the form's own validation is unchanged. */
function dueDateWarnings(issue?: Date | string, due?: Date | string): string[] {
  if (!issue || !due) return []
  const issueStr = typeof issue === 'string' ? issue : issue.toISOString()
  const dueStr = typeof due === 'string' ? due : due.toISOString()
  const a = parseISO(issueStr), b = parseISO(dueStr)
  if (!isValid(a) || !isValid(b)) return []
  return differenceInCalendarDays(b, a) > 14
    ? ['Due Date is more than 14 days after the Issue Date (Blueprint §8: maximum 14 days). The printed note says 14 days.']
    : []
}

export function buildInvoicePaper({ values: v, linkedVoucherNumber }: InvoicePreviewInput): InvoicePaper {
  const currency = v.currency
  const parseNum = (val: string | number | undefined | null): number => {
    if (typeof val === 'number') return isNaN(val) ? 0 : val
    if (typeof val === 'string') {
      const parsed = parseFloat(val)
      return isNaN(parsed) ? 0 : parsed
    }
    return 0
  }
  const subtotal = (v as any).subtotal ?? (v.discount ? 0 : undefined)
  const gross = parseNum(subtotal ?? 0)
  const discount = parseNum(v.discount)
  const taxRate = parseNum((v as any).taxRate)
  const nett = gross - discount
  const taxAmount = (gross * taxRate) / 100
  const entered = gross > 0

  const amounts: DocField[] = [
    { label: 'Gross Premium', value: codeAmount(gross, currency) },
    { label: 'Discount', value: discount > 0 ? codeAmount(discount, currency) : DASH },
    { label: 'Nett Premium (A-B)', value: entered ? codeAmount(nett, currency) : DASH },
    { label: 'Stamp Duty + Policy Cost', value: DASH },
  ]
  if (taxRate > 0) amounts.push({ label: `Tax (${taxRate}%)`, value: entered ? codeAmount(taxAmount, currency) : DASH })
  amounts.push({ label: 'Balance Due', value: entered ? codeAmount(gross + taxAmount - discount, currency) : DASH })

  const b = (v as any).bankInfo
  const branchSwift = [text(b?.bankBranch), b?.swiftCode?.trim() ? `SWIFT ${b.swiftCode.trim()}` : DASH].filter((x) => x !== DASH).join(' · ')
  return {
    divisionBadge: divisionLabel((v as any).division),
    header: [
      { label: 'INVOICE NO', value: DASH },
      { label: 'Date', value: longDate(v.issueDate ? (v.issueDate instanceof Date ? v.issueDate.toISOString() : v.issueDate) : undefined) },
      { label: 'Cover', value: DASH },
    ],
    notPrinted: [
      { label: 'Linked Voucher Invoice', value: text(linkedVoucherNumber ?? (v as any).voucherInvoiceId) },
      { label: 'Due Date', value: longDate(v.dueDate ? (v.dueDate instanceof Date ? v.dueDate.toISOString() : v.dueDate) : undefined) },
    ],
    warnings: dueDateWarnings(v.issueDate, v.dueDate),
    billTo: { name: text((v as any).insuredName || v.billToName), address: text(v.billToAddress), contact: text((v as any).billingContact) },
    line: {
      vesselName: text((v as any).vesselName), policyNo: DASH, voyageFrom: DASH, voyageTo: DASH, subjectInterest: DASH,
      sailing: DASH, tsi: DASH, rate: DASH, total: codeAmount(gross, currency),
    },
    amounts,
    sumOf: DASH,
    payment: {
      bankName: text(b?.bankName),
      beneficiary: text(b?.accountName),
      accountNo: b?.accountNumber?.trim() ? `${b.accountNumber.trim()}${currency ? ` (${currency})` : ''}` : DASH,
      branchSwift: branchSwift || DASH,
      details: text((v as any).paymentTerms),
    },
  }
}
