// FILE: lib/finance-documents/voucher.ts
// Create Voucher form values → provisional preview document.
// Titled just "Voucher": it is NOT assumed to be the Insurance Voucher or the
// Voucher Invoice. Only fields of CreateVoucherFormData are printed; the
// internal notes are excluded.
import type { CreateVoucherFormData } from '@/lib/validations/voucher'
import type { FinanceDocument } from './types'
import { date, divisionLabel, money, text } from './format'

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  BANK_TRANSFER: 'Bank Transfer', RTGS: 'RTGS', SWIFT: 'SWIFT', CHEQUE: 'Cheque', CASH: 'Cash',
}

export interface VoucherPreviewInput {
  values: Partial<CreateVoucherFormData>
  /** Number and insured of the linked RFI, when loaded. */
  linkedRfiNumber?: string
  linkedInsuredName?: string
}

export function buildVoucherDocument({ values: v, linkedRfiNumber, linkedInsuredName }: VoucherPreviewInput): FinanceDocument {
  return {
    title: 'Voucher',
    sections: [
      {
        id: 'voucher', title: 'Voucher Information',
        fields: [
          { label: 'Division', value: divisionLabel(v.division) },
          { label: 'Linked RFI', value: text(linkedRfiNumber ?? v.rfiId) },
          { label: 'Voucher Number', value: text(v.voucherNumber) },
          { label: 'Insured', value: text(linkedInsuredName) },
          { label: 'Target Processing Date', value: date(v.processingDate) },
        ],
      },
      {
        id: 'payment', title: 'Payment Information',
        fields: [
          { label: 'Payment Type', value: v.paymentType ? PAYMENT_TYPE_LABELS[v.paymentType] ?? v.paymentType : text(undefined) },
          { label: 'Currency', value: text(v.currency) },
          { label: 'Payment Amount', value: money(v.amount, v.currency) },
        ],
      },
      {
        id: 'bank', title: 'Bank Information',
        fields: [
          { label: 'Bank Name', value: text(v.bankName) },
          { label: 'Account Number', value: text(v.accountNumber) },
          { label: 'Beneficiary Name', value: text(v.accountName) },
          { label: 'Bank Branch', value: text(v.bankBranch) },
          { label: 'SWIFT Code', value: text(v.swiftCode) },
        ],
      },
      {
        id: 'approval', title: 'Approval',
        fields: [
          { label: 'Approval PIC', value: text(v.approvalPIC) },
          { label: 'Approval Notes', value: text(v.approvalNotes) },
        ],
      },
    ],
  }
}
