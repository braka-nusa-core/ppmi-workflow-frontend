/** Outgoing Payment (AP) adapters — backend rows (after `unwrap`) ↔ frontend shapes. Amounts are never rounded. */
import type {
  PolicyParticipantWithPayment, OutgoingPaymentItem, OutgoingInstallmentItem, OutgoingPaymentListResponse,
  CreateOutgoingPaymentPayload, UpdateOutgoingPaymentPayload, CreateOutgoingInstallmentPayload, UpdateOutgoingInstallmentPayload,
} from '@/types/outgoingPayment'
import type {
  BackendOutgoingPaymentListData, BackendOutgoingParticipant, BackendOutgoingPayment, BackendOutgoingInstallment,
  BackendCreateOutgoingPaymentPayload, BackendUpdateOutgoingPaymentPayload,
  BackendCreateOutgoingInstallmentPayload, BackendUpdateOutgoingInstallmentPayload,
} from '@/types/backend/outgoingPayment'
import { mapPendingApproval, dateInputToISO } from '@/lib/adapters/payment'
import { toMoneyString } from '@/lib/money'

export function adaptInstallment(b: BackendOutgoingInstallment): OutgoingInstallmentItem {
  const isPaid = b.isPaid ?? b.paymentDate != null
  return {
    id: b.id, paymentId: b.outgoingPaymentId, installmentOrder: b.installmentOrder ?? 0,
    amount: b.amount ?? '0', amountInWords: b.amountInWords ?? undefined,
    dueDate: b.dueDate ?? undefined, paymentDate: b.paymentDate ?? undefined,
    isPaid, isOverdue: b.isOverdue ?? false,
    notes: b.notes ?? undefined, proofUrl: b.proofOfPaymentUrl ?? undefined,
    pendingApproval: mapPendingApproval(b.pendingApproval),
    createdAt: b.createdAt,
  }
}

export function adaptOutgoingPayment(b: BackendOutgoingPayment): OutgoingPaymentItem {
  return {
    id: b.id, participantId: b.policyParticipantId, amount: b.amount ?? '0', amountInWords: b.amountInWords ?? undefined,
    currency: b.currency ?? 'IDR', notes: b.notes ?? undefined, status: b.status,
    installments: (b.installments ?? []).map(adaptInstallment),
    paid: b.paid ?? '0', planned: b.planned ?? undefined,
    createdAt: b.createdAt, updatedAt: b.updatedAt,
  }
}

function adaptParticipant(b: BackendOutgoingParticipant): PolicyParticipantWithPayment {
  return {
    id: b.id, quotationId: b.quotationId, orderNo: b.orderNo, role: b.role, share: Number(b.share ?? 0),
    suggestedAmount: b.suggestedAmount ?? null, insuranceCompany: b.insuranceCompany,
    outgoingPayment: b.outgoingPayment ? adaptOutgoingPayment(b.outgoingPayment) : null, createdAt: b.createdAt,
  }
}

export function adaptOutgoingPaymentListResponse(d: BackendOutgoingPaymentListData): OutgoingPaymentListResponse {
  return {
    policyId: d.policyId,
    invoice: d.invoice,
    invoices: d.invoices,
    participants: (d.participants ?? []).map(adaptParticipant),
  }
}

// ── requests ─────────────────────────────────────────────────────
export function adaptCreateOutgoingPaymentPayload(p: CreateOutgoingPaymentPayload): BackendCreateOutgoingPaymentPayload {
  return { policyParticipantId: p.policyParticipantId, amount: toMoneyString(p.amount), currency: p.currency, notes: p.notes?.trim() || undefined }
}

export function adaptUpdateOutgoingPaymentPayload(p: UpdateOutgoingPaymentPayload): BackendUpdateOutgoingPaymentPayload {
  const r: BackendUpdateOutgoingPaymentPayload = {}
  if (p.amount !== undefined)   r.amount   = toMoneyString(p.amount)
  if (p.currency !== undefined) r.currency = p.currency
  if (p.notes !== undefined)    r.notes    = p.notes
  return r
}

/** Backend: at least one of dueDate / paymentDate; paymentDate is optional (an installment without it is only planned). */
export function adaptCreateOutgoingInstallmentPayload(p: CreateOutgoingInstallmentPayload): BackendCreateOutgoingInstallmentPayload {
  if (!p.dueDate && !p.paymentDate) throw new Error('Due date or payment date is required')
  return {
    amount: toMoneyString(p.amount),
    dueDate: dateInputToISO(p.dueDate), paymentDate: dateInputToISO(p.paymentDate),
    notes: p.notes?.trim() || undefined,
  }
}

export function adaptUpdateOutgoingInstallmentPayload(p: UpdateOutgoingInstallmentPayload): BackendUpdateOutgoingInstallmentPayload {
  const r: BackendUpdateOutgoingInstallmentPayload = {}
  if (p.amount !== undefined)  r.amount  = toMoneyString(p.amount)
  if (p.dueDate !== undefined) r.dueDate = dateInputToISO(p.dueDate)
  if (p.notes !== undefined)   r.notes   = p.notes
  return r
}
