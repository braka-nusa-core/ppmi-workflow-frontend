/**
 * Invoice adapters — map raw backend response (camelCase) to frontend
 * InvoiceListItem / InvoiceDetail shapes, and map frontend
 * CreateInvoicePayload to BackendCreateInvoicePayload.
 *
 * All transformation logic lives here. lib/api/invoice.ts calls these.
 * Components never import from this file.
 */

import type {
  InvoiceListItem,
  InvoiceDetail,
  InvoiceStatus,
  CreateInvoicePayload,
  UpdateInvoicePayload,
  InvoiceFilters,
  InvoiceItem,
  InvoiceDocumentAttachment,
  InvoiceDraft,
} from '@/types/invoice'
import type {
  BackendInvoiceListItem,
  BackendInvoiceDetail,
  BackendInvoiceStatus,
  BackendCreateInvoicePayload,
  BackendUpdateInvoicePayload,
  BackendInvoiceQueryParams,
  BackendInvoiceItem,
  BackendInvoiceDocument,
  BackendInvoiceDraft,
  BackendInvoicePreview,
} from '@/types/backend/invoice'

// ─── Date → ISO string (INBOUND: backend → frontend) ─────────────
function toISO(value: string | Date | null | undefined): string {
  if (!value) return ''
  if (value instanceof Date) return value.toISOString()
  return value
}

// ─── null → undefined for optional fields ─────────────────────────
function optional<T>(value: T | null | undefined): T | undefined {
  return value ?? undefined
}

// ─── Date → ISO-8601 DateTime (OUTBOUND: frontend → backend) ─────
// Prisma requires full ISO-8601 DateTime strings.
// HTML <input type="date"> produces "YYYY-MM-DD" — append T00:00:00.000Z.
function toOutboundDate(value: string | undefined): string | undefined {
  if (!value) return undefined
  if (value.includes('T')) return value
  return `${value}T00:00:00.000Z`
}

// ─── Currency coercion ─────────────────────────────────────────────
function toFrontendCurrency(value: string | undefined | null): 'IDR' | 'USD' {
  if (!value) return 'IDR'
  const upper = value.toUpperCase().trim()
  return upper === 'USD' ? 'USD' : 'IDR'
}

// ─── Status mapping ───────────────────────────────────────────────
// Backend: INVOICE_ISSUED | UNPAID | PARTIALLY_PAID | PAID
// Frontend: INVOICE_ISSUED | UNPAID | PARTIALLY_PAID | PAID (identical)
function toFrontendStatus(status: BackendInvoiceStatus): InvoiceStatus {
  return status as InvoiceStatus
}

// ════════════════════════════════════════════════════════════════
// RESPONSE ADAPTERS  (backend → frontend)
// ════════════════════════════════════════════════════════════════

/** Map a single BackendInvoiceListItem → InvoiceListItem (table row) */
export function mapInvoiceListItem(item: BackendInvoiceListItem): InvoiceListItem {
  return {
    id: item.id,
    requestInvoiceId: item.requestInvoiceId,
    requestInvoiceNumber: optional(item.requestInvoice?.requestNumber),
    invoiceNumber: item.invoiceNumber,
    issueDate: toISO(item.issueDate),
    dueDate: toISO(item.dueDate),
    currency: toFrontendCurrency(item.currency),
    status: toFrontendStatus(item.status),
    grandTotal: optional(item.grandTotal),
    billToName: optional(item.billToName),
    createdAt: toISO(item.createdAt),

    // Deprecated — backward compat
    docNumber: item.invoiceNumber,
    totalAmount: optional(item.grandTotal),
  }
}

/** Map BackendInvoiceDetail → InvoiceDetail */
export function mapInvoiceDetail(item: BackendInvoiceDetail): InvoiceDetail {
  return {
    id: item.id,
    requestInvoiceId: item.requestInvoiceId,
    requestInvoiceNumber: optional(item.requestInvoice?.requestNumber),
    invoiceNumber: item.invoiceNumber,
    issueDate: toISO(item.issueDate),
    dueDate: toISO(item.dueDate),
    currency: toFrontendCurrency(item.currency),
    status: toFrontendStatus(item.status),

    // Snapshots
    insuranceTypeLabel: optional(item.insuranceTypeLabel),
    billToName: optional(item.billToName),
    billToAddress: optional(item.billToAddress),
    coverName: optional(item.coverName),

    // Amounts
    grossPremium: optional(item.grossPremium),
    discount: optional(item.discount),
    nettPremium: optional(item.nettPremium),
    stampDutyPolicyCost: optional(item.stampDutyPolicyCost),
    subtotal: optional(item.subtotal),
    ppn: optional(item.ppn),
    grandTotal: optional(item.grandTotal),
    balanceDue: optional(item.balanceDue),
    amountInWords: optional(item.amountInWords),

    // Payment
    paymentTermDays: optional(item.paymentTermDays),
    paymentDetail: optional(item.paymentDetail),

    // Bank
    bankId: optional(item.bankId),
    bankName: optional(item.bankName),
    bankAccountName: optional(item.bankAccountName),
    bankAccountNumber: optional(item.bankAccountNumber),

    // Notes
    notes: optional(item.notes),
    signerName: optional(item.signerName),
    signerTitle: optional(item.signerTitle),

    // Relations
    items: (item.items ?? []).map(mapInvoiceItem),
    documents: (item.documents ?? []).map(mapInvoiceDocument),
    activity: [],

    // Payment summary (from service.get() aggregation)
    paymentSummary: item.paymentSummary
      ? {
          balanceDue: item.paymentSummary.balanceDue ?? null,
          paidAmount: item.paymentSummary.paidAmount ?? null,
          remaining: item.paymentSummary.remaining ?? null,
        }
      : undefined,

    createdAt: toISO(item.createdAt),
    updatedAt: toISO(item.updatedAt),

    // Deprecated — backward compat
    docNumber: item.invoiceNumber,
    totalAmount: optional(item.grandTotal),
    paidAmount: optional(item.paymentSummary?.paidAmount),
    remainingAmount: optional(item.paymentSummary?.remaining),
  }
}

/** Map BackendInvoiceItem → InvoiceItem */
function mapInvoiceItem(item: BackendInvoiceItem): InvoiceItem {
  return {
    id: item.id,
    description: item.description,
    policyNumber: optional(item.policyNumber),
    voyageFrom: optional(item.voyageFrom),
    voyageTo: optional(item.voyageTo),
    subjectInterest: optional(item.subjectInterest),
    sailingStart: toISO(item.sailingStart) || undefined,
    sailingEnd: toISO(item.sailingEnd) || undefined,
    sumInsured: optional(item.sumInsured),
    rate: optional(item.rate),
    total: optional(item.total),
  }
}

/** Map BackendInvoiceDocument → InvoiceDocumentAttachment */
function mapInvoiceDocument(doc: BackendInvoiceDocument): InvoiceDocumentAttachment {
  return {
    id: doc.id,
    documentType: doc.documentType,
    fileName: optional(doc.fileName),
    url: optional(doc.url),
    createdAt: toISO(doc.createdAt),
  }
}

/** Map BackendInvoiceDraft → InvoiceDraft */
export function mapInvoiceDraft(draft: BackendInvoiceDraft): InvoiceDraft {
  return {
    requestInvoiceId: draft.requestInvoiceId,
    policyId: draft.policyId,
    quotationId: draft.quotationId,
    vesselId: null,
    vesselName: null,
    vessels: [],
    invoiceNumber: draft.invoiceNumber,
    issueDate: draft.issueDate,
    dueDate: draft.dueDate,
    currency: toFrontendCurrency(draft.currency),
    insuranceTypeLabel: optional(draft.insuranceTypeLabel) ?? '',
    billToName: optional(draft.billToName) ?? '',
    billToAddress: optional(draft.billToAddress) ?? '',
    coverName: optional(draft.coverName) ?? '',
    items: (draft.items ?? []).map(mapInvoiceItemInput),
    grossPremium: optional(draft.grossPremium) ?? '',
    discount: optional(draft.discount) ?? '',
    nettPremium: optional(draft.nettPremium) ?? '',
    stampDutyPolicyCost: optional(draft.stampDutyPolicyCost) ?? '',
    balanceDue: optional(draft.balanceDue) ?? '',
    amountInWords: draft.amountInWords,
    paymentTermDays: draft.paymentTermDays ?? null,
    paymentDetail: optional(draft.paymentDetail) ?? null,
    bankId: null,
  }
}

/** Map BackendInvoicePreview → frontend preview shape */
export function mapInvoicePreview(preview: BackendInvoicePreview) {
  return {
    items: (preview.items ?? []).map(mapInvoiceItemInput),
    grossPremium: preview.grossPremium,
    discount: preview.discount,
    nettPremium: preview.nettPremium,
    stampDutyPolicyCost: preview.stampDutyPolicyCost,
    balanceDue: preview.balanceDue,
    amountInWords: preview.amountInWords,
  }
}

function mapInvoiceItemInput(item: any): InvoiceItem {
  return {
    id: item.id,
    description: item.description,
    policyNumber: optional(item.policyNumber),
    voyageFrom: optional(item.voyageFrom),
    voyageTo: optional(item.voyageTo),
    subjectInterest: optional(item.subjectInterest),
    sailingStart: toISO(item.sailingStart) || undefined,
    sailingEnd: toISO(item.sailingEnd) || undefined,
    sumInsured: optional(item.sumInsured),
    rate: optional(item.rate),
    total: optional(item.total),
  }
}

// ════════════════════════════════════════════════════════════════
// REQUEST ADAPTERS  (frontend → backend)
// ════════════════════════════════════════════════════════════════

/** Map filters → query params */
export function mapInvoiceQueryParams(
  filters: InvoiceFilters & { page?: number; limit?: number }
): BackendInvoiceQueryParams {
  return {
    ...(filters.status && { status: filters.status }),
    ...(filters.currency && { currency: filters.currency }),
    ...(filters.requestInvoiceId && { requestInvoiceId: filters.requestInvoiceId }),
    ...(filters.q && { q: filters.q }),
    ...(filters.page && { page: filters.page }),
    ...(filters.limit && { limit: filters.limit }),
  }
}

/** Map CreateInvoicePayload → BackendCreateInvoicePayload */
export function mapCreateInvoicePayload(
  payload: CreateInvoicePayload
): BackendCreateInvoicePayload {
  return {
    invoiceNumber: payload.invoiceNumber,
    issueDate: toOutboundDate(typeof payload.issueDate === 'string' ? payload.issueDate : undefined),
    dueDate: toOutboundDate(typeof payload.dueDate === 'string' ? payload.dueDate : undefined),
    paymentTermDays: payload.paymentTermDays,
    currency: payload.currency,
    insuranceTypeLabel: payload.insuranceTypeLabel,
    billToName: payload.billToName,
    billToAddress: payload.billToAddress,
    coverName: payload.coverName,
    items: payload.items?.map((item) => ({
      description: item.description,
      policyNumber: item.policyNumber ?? null,
      voyageFrom: item.voyageFrom ?? null,
      voyageTo: item.voyageTo ?? null,
      subjectInterest: item.subjectInterest ?? null,
      sailingStart: item.sailingStart ? String(item.sailingStart) : null,
      sailingEnd: item.sailingEnd ? String(item.sailingEnd) : null,
      sumInsured: item.sumInsured ?? null,
      rate: item.rate ?? null,
      total: item.total ?? null,
    })),
    discount: payload.discount,
    stampDutyPolicyCost: payload.stampDutyPolicyCost,
    bankId: payload.bankId,
    paymentDetail: payload.paymentDetail,
    notes: payload.notes,
    signerName: payload.signerName,
    signerTitle: payload.signerTitle,
  }
}

/** Map UpdateInvoicePayload → BackendUpdateInvoicePayload */
export function mapUpdateInvoicePayload(
  payload: UpdateInvoicePayload
): BackendUpdateInvoicePayload {
  const result: BackendUpdateInvoicePayload = {}

  if (payload.invoiceNumber !== undefined) result.invoiceNumber = payload.invoiceNumber
  if (payload.issueDate !== undefined) {
    result.issueDate = toOutboundDate(typeof payload.issueDate === 'string' ? payload.issueDate : undefined)
  }
  if (payload.dueDate !== undefined) {
    result.dueDate = toOutboundDate(typeof payload.dueDate === 'string' ? payload.dueDate : undefined)
  }
  if (payload.paymentTermDays !== undefined) result.paymentTermDays = payload.paymentTermDays
  if (payload.currency !== undefined) result.currency = payload.currency
  if (payload.insuranceTypeLabel !== undefined) result.insuranceTypeLabel = payload.insuranceTypeLabel
  if (payload.billToName !== undefined) result.billToName = payload.billToName
  if (payload.billToAddress !== undefined) result.billToAddress = payload.billToAddress
  if (payload.coverName !== undefined) result.coverName = payload.coverName
  if (payload.items !== undefined) {
    result.items = payload.items.map((item) => ({
      description: item.description,
      policyNumber: item.policyNumber ?? null,
      voyageFrom: item.voyageFrom ?? null,
      voyageTo: item.voyageTo ?? null,
      subjectInterest: item.subjectInterest ?? null,
      sailingStart: item.sailingStart ? String(item.sailingStart) : null,
      sailingEnd: item.sailingEnd ? String(item.sailingEnd) : null,
      sumInsured: item.sumInsured ?? null,
      rate: item.rate ?? null,
      total: item.total ?? null,
    }))
  }
  if (payload.discount !== undefined) result.discount = payload.discount
  if (payload.stampDutyPolicyCost !== undefined) result.stampDutyPolicyCost = payload.stampDutyPolicyCost
  if (payload.bankId !== undefined) result.bankId = payload.bankId
  if (payload.paymentDetail !== undefined) result.paymentDetail = payload.paymentDetail
  if (payload.notes !== undefined) result.notes = payload.notes
  if (payload.signerName !== undefined) result.signerName = payload.signerName
  if (payload.signerTitle !== undefined) result.signerTitle = payload.signerTitle

  return result
}
