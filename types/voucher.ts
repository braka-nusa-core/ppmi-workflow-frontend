/**
 * Voucher — backend contract (vouchers.controller.ts / .service.ts / .validation.ts). `{ success, data }` envelope, ids `_id`
 * (unwrap → id); Decimal amounts are STRINGS. The older rfi-based model lives in types/demoVoucher.ts (demo dataset only).
 *
 *   PREMIUM_INSURED   premium the insured pays to PPMI   → invoiceId (required), incomingPaymentId (optional)
 *   PREMIUM_INSURANCE premium PPMI pays to the insurer   → outgoingPaymentId (required), outgoingInstallmentId (optional)
 *   GENERAL           non-insurance Finance payment      → payee + description + amount + currency required; only type with dueDate / mark-paid
 */
export const VOUCHER_TYPES = ['PREMIUM_INSURED', 'PREMIUM_INSURANCE', 'GENERAL', 'OPERATIONAL', 'PETTY_CASH'] as const
export type VoucherType = (typeof VOUCHER_TYPES)[number]

export const VOUCHER_STATUSES = ['DRAFT', 'WAITING_APPROVAL', 'APPROVED', 'REJECTED'] as const
export type VoucherStatus = (typeof VOUCHER_STATUSES)[number]

export type VoucherCurrency = 'IDR' | 'USD'

export const VOUCHER_TYPE_LABELS: Record<VoucherType, string> = {
  PREMIUM_INSURED: 'Premium — Insured',
  PREMIUM_INSURANCE: 'Premium — Insurance',
  GENERAL: 'General Payment',
  OPERATIONAL: 'Operational Voucher',
  PETTY_CASH: 'Petty Cash',
}

export interface VoucherInvoiceRef {
  id: string; invoiceNumber: string; billToName: string | null; vesselName: string | null
  currency: string; balanceDue: string | null; status: string
}
export interface VoucherIncomingPaymentRef {
  id: string; receiptNumber: string | null; paymentDate: string | null; amount: string | null; currency: string | null; status: string
}
export interface VoucherOutgoingPaymentRef {
  id: string; amount: string | null; currency: string | null; status: string; insurerName: string | null; policyNumber: string | null
}
export interface VoucherOutgoingInstallmentRef {
  id: string; installmentOrder: number | null; amount: string | null
  dueDate?: string | null; paymentDate?: string | null
}

export interface VoucherDocument {
  id:                 string
  voucherNumber:      string
  documents?:         { id: string; fileName: string; url: string }[]
  type:               VoucherType
  status:             VoucherStatus
  voucherDate:        string
  dueDate:            string | null
  currency:           VoucherCurrency
  amount:             string
  amountInWords:      string | null
  description:        string | null
  payee:              string | null
  bankId:             string | null
  bankName:           string | null
  bankAccountName:    string | null
  bankAccountNumber:  string | null
  invoiceId:          string | null
  incomingPaymentId:  string | null
  outgoingPaymentId:  string | null
  outgoingInstallmentId: string | null
  signedByName:       string | null
  acknowledgedByName: string | null
  createdById:        string | null
  submittedAt:        string | null
  approvedByName:     string | null
  approvedAt:         string | null
  rejectionNotes:     string | null
  paidAt:             string | null
  createdAt:          string
  updatedAt:          string
  invoice?:             VoucherInvoiceRef | null
  incomingPayment?:     VoucherIncomingPaymentRef | null
  outgoingPayment?:     VoucherOutgoingPaymentRef | null
  outgoingInstallment?: VoucherOutgoingInstallmentRef | null
}

/** The list returns the same presented rows as the detail. */
export type VoucherListItem = VoucherDocument

/** POST /vouchers and PATCH /vouchers/:id body (amounts as exact strings, max 2 decimals). */
export interface VoucherPayload {
  voucherNumber?:         string
  type?:                  VoucherType
  voucherDate?:           string
  dueDate?:               string | null
  currency?:              VoucherCurrency
  amount?:                string
  description?:           string | null
  payee?:                 string | null
  bankId?:                string | null
  invoiceId?:             string | null
  incomingPaymentId?:     string | null
  outgoingPaymentId?:     string | null
  outgoingInstallmentId?: string | null
  signedByName?:          string | null
  acknowledgedByName?:    string | null
}
export type CreateVoucherPayload = VoucherPayload & { type: VoucherType }

export interface VoucherFilters {
  type?: VoucherType
  status?: VoucherStatus
  currency?: VoucherCurrency
  q?: string
  voucherDateFrom?: string
  voucherDateTo?: string
  dueDateFrom?: string
  dueDateTo?: string
  invoiceId?: string
  outgoingPaymentId?: string
  page?: number
  limit?: number
}
