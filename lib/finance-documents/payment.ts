// FILE: lib/finance-documents/payment.ts
// Create Payment form values → provisional preview document. Titled "Payment"
// (not "Payment Receipt"): no official document name is assumed. The form has
// no currency field; the linked invoice's currency is used only when loaded.
import type { CreatePaymentFormData } from '@/lib/validations/payment'
import type { FinanceDocument } from './types'
import { DASH, date, money, text } from './format'

const METHOD_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank Transfer', RTGS: 'RTGS', SWIFT: 'SWIFT', CHEQUE: 'Cheque', CASH: 'Cash',
}

export interface PaymentPreviewInput {
  values: Partial<CreatePaymentFormData>
  /** Linked invoice, when loaded (document number and currency). */
  linkedInvoice?: { docNumber: string; currency: 'IDR' | 'USD' }
}

export function buildPaymentDocument({ values: v, linkedInvoice }: PaymentPreviewInput): FinanceDocument {
  const amount = typeof v.paidAmount === 'number' && Number.isFinite(v.paidAmount) && v.paidAmount > 0
    ? (linkedInvoice ? money(v.paidAmount, linkedInvoice.currency) : v.paidAmount.toLocaleString('en-US'))
    : DASH
  return {
    title: 'Payment',
    sections: [
      {
        id: 'payment', title: 'Payment Details',
        fields: [
          { label: 'Invoice', value: text(linkedInvoice?.docNumber ?? v.invoiceId) },
          { label: 'Payment Date', value: date(v.paidDate) },
          { label: 'Amount Paid', value: amount },
          { label: 'Payment Method', value: v.paymentMethod ? METHOD_LABELS[v.paymentMethod] ?? v.paymentMethod : DASH },
          { label: 'Bank Account', value: text(v.bankId) },
          { label: 'Reference / Transaction Number', value: text(v.receiptNumber) },
          { label: 'Notes', value: text(v.notes) },
        ],
      },
    ],
  }
}
