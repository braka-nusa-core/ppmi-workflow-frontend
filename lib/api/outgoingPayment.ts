import { get, post, patch, del } from '@/lib/api/client'
import type {
  PolicyParticipantWithPayment,
  OutgoingPaymentItem,
  OutgoingInstallmentItem,
  CreateOutgoingPaymentPayload,
  UpdateOutgoingPaymentPayload,
  CreateOutgoingInstallmentPayload,
  OutgoingPaymentListResponse,
} from '@/types/outgoingPayment'
import type {
  BackendOutgoingPaymentListResponse,
  BackendOutgoingPaymentItem,
  BackendOutgoingInstallmentItem,
  BackendCreateOutgoingPaymentPayload,
  BackendUpdateOutgoingPaymentPayload,
  BackendCreateOutgoingInstallmentPayload,
} from '@/types/backend/outgoingPayment'
import {
  adaptPolicyParticipantWithPaymentFromBackend,
  adaptOutgoingPaymentListResponse,
  adaptCreateOutgoingPaymentPayload,
  adaptUpdateOutgoingPaymentPayload,
  adaptCreateOutgoingInstallmentPayload,
} from '@/lib/adapters/outgoingPayment'

/**
 * Outgoing Payment (AP) API layer, Phase 4B.
 * Backend contract: policy-scoped, participant-grouped.
 *
 * Endpoints:
 * - GET  /policies/:policyId/outgoing-payments → list (participant-grouped)
 * - POST /policies/:policyId/outgoing-payments → create (one per participant)
 * - PATCH /outgoing-payments/:id → update (amount, currency, notes)
 * - POST /outgoing-payments/:id/installments → create installment
 * - POST /outgoing-installments/:id/proof → upload proof
 * - DELETE /outgoing-installments/:id → soft-delete installment
 */

// ─── List ─────────────────────────────────────────────────────────
/** GET /policies/:policyId/outgoing-payments */
export async function fetchOutgoingPaymentList(policyId: string): Promise<OutgoingPaymentListResponse> {
  const backend: BackendOutgoingPaymentListResponse = await get(`/policies/${policyId}/outgoing-payments`)
  return adaptOutgoingPaymentListResponse(backend)
}

// ─── Detail ───────────────────────────────────────────────────────
/** GET /policies/:policyId/outgoing-payments → participant group, extract payment */
export async function fetchOutgoingPaymentDetail(policyId: string, paymentId: string): Promise<OutgoingPaymentItem> {
  const list = await fetchOutgoingPaymentList(policyId)
  const payment = list.participants
    .flatMap(p => p.outgoingPayment ? [p.outgoingPayment] : [])
    .find(p => p.id === paymentId)
  if (!payment) throw new Error('Outgoing payment not found')
  return payment
}

// ─── Create ───────────────────────────────────────────────────────
/** POST /policies/:policyId/outgoing-payments */
export async function createOutgoingPayment(
  policyId: string,
  payload: CreateOutgoingPaymentPayload
): Promise<{ id: string }> {
  const backendPayload: BackendCreateOutgoingPaymentPayload = adaptCreateOutgoingPaymentPayload(payload)
  const backend: { id: string } = await post(`/policies/${policyId}/outgoing-payments`, backendPayload)
  return backend
}

// ─── Update ───────────────────────────────────────────────────────
/** PATCH /outgoing-payments/:id */
export async function updateOutgoingPayment(
  paymentId: string,
  payload: UpdateOutgoingPaymentPayload
): Promise<OutgoingPaymentItem> {
  const backendPayload: BackendUpdateOutgoingPaymentPayload = adaptUpdateOutgoingPaymentPayload(payload)
  const backend: BackendOutgoingPaymentItem = await patch(`/outgoing-payments/${paymentId}`, backendPayload)
  // Return the adapted payment directly from backend response
  return {
    id:               backend.id,
    participantId:    backend.policyParticipantId,
    amount:           backend.amount,
    currency:         backend.currency,
    notes:            backend.notes,
    status:           backend.status,
    paid:             backend.paid,
    amountInWords:    backend.amountInWords,
    installments:     backend.installments.map(inst => ({
      id:               inst.id,
      paymentId:        inst.outgoingPaymentId,
      installmentOrder: inst.installmentOrder,
      amount:           inst.amount,
      amountInWords:    inst.amountInWords,
      paymentDate:      inst.paymentDate,
      notes:            inst.notes,
      proofUrl:         inst.proofUrl,
      createdAt:        inst.createdAt,
    })),
    createdAt:        backend.createdAt,
    updatedAt:        backend.updatedAt,
  }
}

// ─── Create installment ───────────────────────────────────────────
/** POST /outgoing-payments/:id/installments */
export async function createOutgoingInstallment(
  paymentId: string,
  payload: CreateOutgoingInstallmentPayload
): Promise<OutgoingInstallmentItem> {
  const backendPayload: BackendCreateOutgoingInstallmentPayload = adaptCreateOutgoingInstallmentPayload(payload)
  const backend: BackendOutgoingInstallmentItem = await post(`/outgoing-payments/${paymentId}/installments`, backendPayload)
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

// ─── Upload proof ─────────────────────────────────────────────────
/** POST /outgoing-installments/:id/proof */
export async function uploadOutgoingInstallmentProof(
  installmentId: string,
  file: File
): Promise<{ proofUrl: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const backend: { proofUrl: string } = await post(`/outgoing-installments/${installmentId}/proof`, formData)
  return backend
}

// ─── Delete installment ───────────────────────────────────────────
/** DELETE /outgoing-installments/:id */
export async function deleteOutgoingInstallment(installmentId: string): Promise<void> {
  await del(`/outgoing-installments/${installmentId}`)
}

// ─── Participant detail helper ────────────────────────────────────
/** Get a single participant with their outgoing payment (if exists) */
export async function fetchPolicyParticipantWithPayment(
  policyId: string,
  participantId: string
): Promise<PolicyParticipantWithPayment | null> {
  const list = await fetchOutgoingPaymentList(policyId)
  return list.participants.find(p => p.id === participantId) ?? null
}
