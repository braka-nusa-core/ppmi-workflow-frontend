/**
 * Raw backend Invoice response types.
 * Verified against backend source (src/invoices/invoices.service.ts, prisma/schema.prisma).
 * Backend uses camelCase (Prisma default) — NOT snake_case.
 *
 * Invoice originates from RequestInvoice (RFI), not Voucher.
 * Relation: Invoice.requestInvoiceId → RequestInvoice.id
 *
 * Used ONLY in lib/adapters/invoice.ts — never imported by components.
 */

// ─── Backend enums ────────────────────────────────────────────────

/**
 * Invoice status per Prisma schema (prisma/schema.prisma line 1266):
 * INVOICE_ISSUED | UNPAID | PARTIALLY_PAID | PAID
 */
export type BackendInvoiceStatus =
  | 'INVOICE_ISSUED'
  | 'UNPAID'
  | 'PARTIALLY_PAID'
  | 'PAID'

// ─── List item shape ─────────────────────────────────────────────

/**
 * Shape returned by invoices.service.ts listInvoices() (line 69-82).
 * Includes nested requestInvoice relation.
 */
export interface BackendInvoiceListItem {
  id: string
  requestInvoiceId: string
  invoiceNumber: string
  issueDate: string | Date | null
  dueDate: string | Date | null
  subtotal: string | null
  ppn: string | null
  grandTotal: string | null
  status: BackendInvoiceStatus
  currency: string
  insuranceTypeLabel: string | null
  billToName: string | null
  billToAddress: string | null
  coverName: string | null
  grossPremium: string | null
  discount: string | null
  nettPremium: string | null
  stampDutyPolicyCost: string | null
  balanceDue: string | null
  amountInWords: string | null
  paymentTermDays: number | null
  paymentDetail: string | null
  bankId: string | null
  bankName: string | null
  bankAccountName: string | null
  bankAccountNumber: string | null
  notes: string | null
  signerName: string | null
  signerTitle: string | null
  issuedById: string | null
  createdAt: string | Date
  updatedAt: string | Date
  deletedAt: string | Date | null
  requestInvoice?: {
    id: string
    requestNumber: string
  }
}

// ─── Detail shape ────────────────────────────────────────────────

/**
 * Shape returned by invoices.service.ts get() (line 85-116).
 * Includes items[], documents[], requestInvoice, paymentSummary.
 */
export interface BackendInvoiceDetail extends BackendInvoiceListItem {
  items: BackendInvoiceItem[]
  documents: BackendInvoiceDocument[]
  paymentSummary: {
    balanceDue: string | null
    paidAmount: string | null
    remaining: string | null
  }
}

/**
 * Invoice line item (InvoiceItem Prisma model).
 */
export interface BackendInvoiceItem {
  id: string
  description: string
  policyNumber: string | null
  voyageFrom: string | null
  voyageTo: string | null
  subjectInterest: string | null
  sailingStart: string | Date | null
  sailingEnd: string | Date | null
  sumInsured: string | null
  rate: string | null
  total: string | null
  createdAt: string | Date
}

/**
 * Invoice document attachment (InvoiceDocument Prisma model).
 */
export interface BackendInvoiceDocument {
  id: string
  invoiceId: string
  documentType: 'INVOICE_PDF' | 'VOUCHER'
  fileName: string | null
  url: string | null
  createdAt: string | Date
}

// ─── List response envelope ───────────────────────────────────────

/**
 * Backend returns { items, total, page, limit } for list endpoints.
 */
export interface BackendInvoiceListData {
  items: BackendInvoiceListItem[]
  total: number
  page: number
  limit: number
}

// ─── Create/Update payloads ───────────────────────────────────────

/**
 * Payload for POST /api/v1/request-invoices/:requestInvoiceId/invoices
 * Verified against invoices.validation.ts CreateInvoiceSchema.
 */
export interface BackendCreateInvoicePayload {
  invoiceNumber?: string
  issueDate?: string
  dueDate?: string
  paymentTermDays?: number
  currency?: string
  insuranceTypeLabel?: string | null
  billToName?: string
  billToAddress?: string | null
  coverName?: string | null
  items?: BackendInvoiceItemInput[]
  discount?: string | null
  stampDutyPolicyCost?: string | null
  bankId?: string | null
  paymentDetail?: string | null
  notes?: string | null
  signerName?: string | null
  signerTitle?: string | null
}

export interface BackendInvoiceItemInput {
  description: string
  policyNumber?: string | null
  voyageFrom?: string | null
  voyageTo?: string | null
  subjectInterest?: string | null
  sailingStart?: string | null
  sailingEnd?: string | null
  sumInsured?: string | null
  rate?: string | null
  total?: string | null
}

export type BackendUpdateInvoicePayload = Partial<BackendCreateInvoicePayload>

// ─── Query params ─────────────────────────────────────────────────

/**
 * Backend listInvoices() query params (from controller @ApiQuery decorators).
 */
export interface BackendInvoiceQueryParams {
  status?: string
  currency?: string
  requestInvoiceId?: string
  q?: string
  page?: number
  limit?: number
}

// ─── Invoice draft (prefilled from RFI) ────────────────────────────

/**
 * Response from GET /api/v1/invoices/request-invoices/:requestInvoiceId/invoice-draft
 * Pre-fills invoice data from the RFI/Policy chain.
 */
export interface BackendInvoiceDraft {
  requestInvoiceId: string
  policyId: string
  quotationId: string
  invoiceNumber: string
  issueDate: string
  dueDate: string
  currency: string
  insuranceTypeLabel: string | null
  billToName: string | null
  billToAddress: string | null
  coverName: string | null
  items: BackendInvoiceItemInput[]
  grossPremium: string | null
  discount: string | null
  nettPremium: string | null
  stampDutyPolicyCost: string | null
  balanceDue: string | null
  amountInWords: string
  paymentTermDays: number | null
  paymentDetail: string | null
}

// ─── Preview response ──────────────────────────────────────────────

/**
 * Response from POST /api/v1/invoices/preview
 * Computes invoice figures without creating.
 */
export interface BackendInvoicePreview {
  items: BackendInvoiceItemInput[]
  grossPremium: string | null
  discount: string | null
  nettPremium: string | null
  stampDutyPolicyCost: string | null
  balanceDue: string | null
  amountInWords: string
}
