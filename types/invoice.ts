// Invoice types — aligned with ppmi-workflow-backend-2 Invoice contract

export type InvoiceCurrency = 'IDR' | 'USD'

export type InvoiceStatus =
  | 'INVOICE_ISSUED'
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'PAID'

export type InvoiceDocumentType = 'INVOICE_PDF' | 'VOUCHER'

// Invoice document attachment (file upload)
export interface InvoiceDocumentAttachment {
  id: string
  documentType: InvoiceDocumentType
  fileName?: string | null
  url?: string | null
  createdAt: string
}

// DEPRECATED: Old components still reference InvoiceDocument as the main invoice type
// New code should use InvoiceDetail. This alias preserves backward compatibility.
export type { InvoiceDetail as InvoiceDocument }

export type InvoiceActivityType =
  | 'created'
  | 'updated'
  | 'issued'
  | 'sent'
  | 'payment_received'
  | 'payment_partial'
  | 'overdue_flagged'
  | 'cancelled'
  | 'voucher_generated'
  | 'note_added'

export interface InvoiceActivity {
  id: string
  type: InvoiceActivityType
  title: string
  description: string
  timestamp: string
  user?: {
    name: string
    email: string
  }
  meta?: Record<string, unknown>
}

// Invoice line item
export interface InvoiceItem {
  id?: string
  description: string
  policyNumber?: string | null
  voyageFrom?: string | null
  voyageTo?: string | null
  subjectInterest?: string | null
  sailingStart?: Date | string | null
  sailingEnd?: Date | string | null
  sumInsured?: string | null
  rate?: string | null
  total?: string | null
}

// Bank snapshot
export interface InvoiceBankInfo {
  bankId?: string | null
  bankName?: string | null
  bankAccountName?: string | null
  bankAccountNumber?: string | null
}

// Invoice document (detail response)
export interface InvoiceDetail {
  id: string
  requestInvoiceId: string
  requestInvoiceNumber?: string
  invoiceNumber: string
  issueDate: string | null
  dueDate: string | null
  currency: InvoiceCurrency
  status: InvoiceStatus

  // Snapshots
  insuranceTypeLabel?: string | null
  /** One invoice covers one vessel (backend invoices.validation.ts); null = invoice without a vessel. */
  vesselId?: string | null
  vesselName?: string | null
  /** Detail includes policy.periodStart — used as "Date Of Inception" on the payment receipt. */
  policy?: { id?: string; policyNumber?: string | null; periodStart?: string | null; periodEnd?: string | null } | null
  billToName?: string | null
  billToAddress?: string | null
  coverName?: string | null

  // Amounts
  grossPremium?: string | null
  discount?: string | null
  nettPremium?: string | null
  stampDutyPolicyCost?: string | null
  subtotal?: string | null
  ppn?: string | null
  grandTotal?: string | null
  balanceDue?: string | null
  amountInWords?: string | null

  // Payment
  paymentTermDays?: number | null
  paymentDetail?: string | null
  
  // Bank
  bankId?: string | null
  bankName?: string | null
  bankAccountName?: string | null
  bankAccountNumber?: string | null

  // Notes
  notes?: string | null
  signerName?: string | null
  signerTitle?: string | null

  // Relations
  items: InvoiceItem[]
  documents: InvoiceDocumentAttachment[]
  activity?: InvoiceActivity[]

  // Payment summary
  paymentSummary?: {
    balanceDue: string | null
    paidAmount: string | null
    remaining: string | null
  }

  createdAt: string
  updatedAt: string

  // ─── DEPRECATED FIELDS (backward compat) ───────────────────────────────
  /** @deprecated Use invoiceNumber instead */
  docNumber?: string
  /** @deprecated Backend no longer provides division */
  division?: string
  /** @deprecated Use grandTotal instead */
  totalAmount?: string
  /** @deprecated Use paymentSummary.paidAmount instead */
  paidAmount?: string
  /** @deprecated Use paymentSummary.remaining instead */
  remainingAmount?: string
}

// Invoice list item
export interface InvoiceListItem {
  id: string
  requestInvoiceId: string
  requestInvoiceNumber?: string
  invoiceNumber: string
  issueDate: string | null
  dueDate: string | null
  currency: InvoiceCurrency
  status: InvoiceStatus
  grandTotal?: string | null
  billToName?: string | null
  vesselId?: string | null
  vesselName?: string | null
  createdAt: string

  // ─── DEPRECATED FIELDS (backward compat) ───────────────────────────────
  /** @deprecated Use invoiceNumber instead */
  docNumber?: string
  /** @deprecated Backend no longer provides division */
  division?: string
  /** @deprecated Use grandTotal instead */
  totalAmount?: string
}

// Create invoice payload
export interface CreateInvoicePayload {
  invoiceNumber?: string
  issueDate: Date | string
  dueDate?: Date | string
  paymentTermDays?: number
  currency: InvoiceCurrency
  insuranceTypeLabel?: string | null
  /** With vesselId the printed name is copied from the vessel master; vesselName is only kept when there is no vesselId. */
  vesselId?: string | null
  vesselName?: string | null
  billToName: string
  billToAddress?: string | null
  coverName?: string | null
  items: InvoiceItem[]
  discount?: string
  stampDutyPolicyCost?: string
  bankId?: string | null
  paymentDetail?: string | null
  notes?: string | null
  signerName?: string | null
  signerTitle?: string | null
}

export type UpdateInvoicePayload = Partial<CreateInvoicePayload>

// Invoice draft response (prefilled from RFI)
/** A vessel of the quotation and the invoice already written for it (GET …/invoice-draft → vessels[]). */
export interface InvoiceDraftVessel {
  vesselId: string | null
  name: string
  invoiceId: string | null
  invoiceNumber: string | null
}

export interface InvoiceDraft {
  requestInvoiceId: string
  policyId: string
  quotationId: string
  vesselId: string | null
  vesselName: string | null
  vessels: InvoiceDraftVessel[]
  invoiceNumber: string
  issueDate: string
  dueDate: string
  currency: InvoiceCurrency
  insuranceTypeLabel: string | null
  billToName: string | null
  billToAddress: string | null
  coverName: string | null
  items: InvoiceItem[]
  grossPremium: string | null
  discount: string | null
  nettPremium: string | null
  stampDutyPolicyCost: string | null
  balanceDue: string | null
  amountInWords: string
  paymentTermDays: number | null
  paymentDetail: string | null
  bankId: string | null
}

// Preview response (computed figures)
export interface InvoicePreview {
  items: InvoiceItem[]
  grossPremium: string | null
  discount: string | null
  nettPremium: string | null
  stampDutyPolicyCost: string | null
  balanceDue: string | null
  amountInWords: string
}

// List filters
export interface InvoiceFilters {
  status?: InvoiceStatus
  currency?: InvoiceCurrency
  q?: string
  requestInvoiceId?: string
  vesselId?: string
  page?: number
  limit?: number
}

// End of invoice types

// ─── Installments (invoice-installments.controller.ts) ────────────
// GET/PUT/DELETE /invoices/:id/installments, POST …/generate — at most 4; total must equal the invoice balance due.
export type InvoiceInstallmentState = 'PAID' | 'PARTIALLY_PAID' | 'UNPAID'

export interface InvoiceInstallment {
  id: string
  installmentOrder: number
  dueDate: string
  amount: string
  notes?: string | null
  paidAmount: string
  outstanding: string
  status: InvoiceInstallmentState
  isOverdue: boolean
}

export interface InvoiceInstallmentSchedule {
  invoiceId: string
  currency: InvoiceCurrency
  balanceDue: string | null
  paidAmount: string
  scheduledTotal: string
  isBalanced: boolean
  installments: InvoiceInstallment[]
}

export interface InvoiceInstallmentInput { dueDate: string; amount: string; notes?: string }
