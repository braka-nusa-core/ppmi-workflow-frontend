/**
 * Outgoing Payment adapters — map raw backend AP records to frontend shapes.
 * Phase 4B: policy-scoped, participant-grouped.
 */

import type {
  PolicyParticipantWithPayment,
  OutgoingPaymentItem,
  OutgoingInstallmentItem,
  OutgoingPaymentListResponse,
  CreateOutgoingPaymentPayload,
  UpdateOutgoingPaymentPayload,
  CreateOutgoingInstallmentPayload,
} from '@/types/outgoingPayment'
import type {
  BackendOutgoingPaymentListResponse,
  BackendPolicyParticipantWithPayment,
  BackendOutgoingPaymentItem,
  BackendOutgoingInstallmentItem,
  BackendCreateOutgoingPaymentPayload,
  BackendUpdateOutgoingPaymentPayload,
  BackendCreateOutgoingInstallmentPayload,
} from '@/types/backend/outgoingPayment'

// ════════════════════════════════════════════════════════════════
// RESPONSE ADAPTERS  (backend → frontend)
// ════════════════════════════════════════════════════════════════

function adaptInstallment(backend: BackendOutgoingInstallmentItem): OutgoingInstallmentItem {
  return {
    id:               backend.id,
    paymentId:        backend.outgoingPaymentId,
    installmentOrder: backend.installmentOrder,
    amount:           backend.amount,
    amountInWords:    backend.amountInWords,
    paymentDate:      backend.paymentDate,
    notes:            backend.notes,
    proofUrl:         backend.proofUrl,
    createdAt:        backend.createdAt,
  }
}

function adaptPayment(backend: BackendOutgoingPaymentItem): OutgoingPaymentItem {
  return {
    id:            backend.id,
    participantId: backend.policyParticipantId,
    amount:        backend.amount,
    amountInWords: backend.amountInWords,
    currency:      backend.currency,
    notes:         backend.notes,
    status:        backend.status,
    installments:  backend.installments.map(adaptInstallment),
    paid:          backend.paid,
    createdAt:     backend.createdAt,
    updatedAt:     backend.updatedAt,
  }
}

export function adaptPolicyParticipantWithPaymentFromBackend(
  backend: BackendPolicyParticipantWithPayment
): PolicyParticipantWithPayment {
  return {
    id:               backend.id,
    quotationId:      backend.quotationId,
    orderNo:          backend.orderNo,
    role:             backend.role,
    share:            backend.share,
    suggestedAmount:  backend.suggestedAmount,
    insuranceCompany: {
      id:   backend.insuranceCompany.id,
      code: backend.insuranceCompany.code,
      name: backend.insuranceCompany.name,
    },
    outgoingPayment: backend.outgoingPayment ? adaptPayment(backend.outgoingPayment) : null,
    createdAt:       backend.createdAt,
  }
}

export function adaptOutgoingPaymentListResponse(
  backend: BackendOutgoingPaymentListResponse
): OutgoingPaymentListResponse {
  return {
    policyId:     backend.policyId,
    invoice:      backend.invoice ? {
      id:            backend.invoice.id,
      invoiceNumber: backend.invoice.invoiceNumber,
      currency:      backend.invoice.currency,
      nettPremium:   backend.invoice.nettPremium,
    } : null,
    participants: backend.participants.map(adaptPolicyParticipantWithPaymentFromBackend),
  }
}

// ════════════════════════════════════════════════════════════════
// REQUEST ADAPTERS  (frontend → backend)
// ════════════════════════════════════════════════════════════════

export function adaptCreateOutgoingPaymentPayload(
  payload: CreateOutgoingPaymentPayload
): BackendCreateOutgoingPaymentPayload {
  return {
    policyParticipantId: payload.policyParticipantId,
    amount:              payload.amount,
    currency:            payload.currency,
    notes:               payload.notes,
  }
}

export function adaptUpdateOutgoingPaymentPayload(
  payload: UpdateOutgoingPaymentPayload
): BackendUpdateOutgoingPaymentPayload {
  return {
    amount:   payload.amount,
    currency: payload.currency,
    notes:    payload.notes,
  }
}

export function adaptCreateOutgoingInstallmentPayload(
  payload: CreateOutgoingInstallmentPayload
): BackendCreateOutgoingInstallmentPayload {
  return {
    amount:      payload.amount,
    paymentDate: payload.paymentDate,
    notes:       payload.notes,
  }
}
