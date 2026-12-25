import { get, post, patch, del } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import type {
  PolicyParticipantWithPayment,
  OutgoingPaymentItem,
  OutgoingInstallmentItem,
  CreateOutgoingPaymentPayload,
  UpdateOutgoingPaymentPayload,
  CreateOutgoingInstallmentPayload,
  OutgoingPaymentListResponse,
  UpdateOutgoingInstallmentPayload,
} from '@/types/outgoingPayment'
import type {
  BackendOutgoingPaymentListData,
  BackendOutgoingPayment,
  BackendOutgoingInstallment,
} from '@/types/backend/outgoingPayment'
import type { BackendApprovalRequest } from '@/types/backend/payment'
import type { PaymentApprovalItem } from '@/types/paymentApproval'
import { mapApprovalRequest } from '@/lib/adapters/paymentApproval'
import {
  adaptOutgoingPaymentListResponse,
  adaptOutgoingPayment,
  adaptInstallment,
  adaptCreateOutgoingPaymentPayload,
  adaptUpdateOutgoingPaymentPayload,
  adaptCreateOutgoingInstallmentPayload,
  adaptUpdateOutgoingInstallmentPayload,
} from '@/lib/adapters/outgoingPayment'
import { dateInputToISO } from '@/lib/adapters/payment'

/**
 * Outgoing Payment (AP) API — policy-scoped, participant-grouped (outgoing-payments.controller.ts).
 * See types/backend/outgoingPayment.ts for the route table, permissions and rules.
 */
const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } }

// ─── List ─────────────────────────────────────────────────────────
/** GET /policies/:policyId/outgoing-payments */
export async function fetchOutgoingPaymentList(policyId: string): Promise<OutgoingPaymentListResponse> {
  const data = unwrap<BackendOutgoingPaymentListData>(
    await get<WireEnvelope<BackendOutgoingPaymentListData>>(`/policies/${policyId}/outgoing-payments`),
  )
  return adaptOutgoingPaymentListResponse(data)
}

// ─── Detail (derived from the policy list — the backend has no GET /outgoing-payments/:id) ───
export async function fetchOutgoingPaymentDetail(policyId: string, paymentId: string): Promise<OutgoingPaymentItem> {
  const list = await fetchOutgoingPaymentList(policyId)
  const payment = list.participants.flatMap((p) => (p.outgoingPayment ? [p.outgoingPayment] : [])).find((p) => p.id === paymentId)
  if (!payment) throw new Error('Outgoing payment not found')
  return payment
}

// ─── Payment ──────────────────────────────────────────────────────
/** POST /policies/:policyId/outgoing-payments */
export async function createOutgoingPayment(policyId: string, payload: CreateOutgoingPaymentPayload): Promise<{ id: string }> {
  const row = unwrap<BackendOutgoingPayment>(
    await post<WireEnvelope<BackendOutgoingPayment>>(`/policies/${policyId}/outgoing-payments`, adaptCreateOutgoingPaymentPayload(payload)),
  )
  return { id: row.id }
}

/** PATCH /outgoing-payments/:id (amount/currency are locked once an installment is paid) */
export async function updateOutgoingPayment(paymentId: string, payload: UpdateOutgoingPaymentPayload): Promise<OutgoingPaymentItem> {
  const row = unwrap<BackendOutgoingPayment>(
    await patch<WireEnvelope<BackendOutgoingPayment>>(`/outgoing-payments/${paymentId}`, adaptUpdateOutgoingPaymentPayload(payload)),
  )
  return adaptOutgoingPayment({ ...row, installments: row.installments ?? [] })
}

/** DELETE /outgoing-payments/:id — cancels the payment and its planned installments (refused if any is paid). */
export async function deleteOutgoingPayment(paymentId: string): Promise<{ id: string; deletedInstallments: number }> {
  return unwrap<{ id: string; deletedInstallments: number }>(
    await del<WireEnvelope<{ id: string; deletedInstallments: number }>>(`/outgoing-payments/${paymentId}`),
  )
}

// ─── Installments ─────────────────────────────────────────────────
/** POST /outgoing-payments/:id/installments — dueDate or paymentDate required; at most 4 per payment. */
export async function createOutgoingInstallment(paymentId: string, payload: CreateOutgoingInstallmentPayload): Promise<OutgoingInstallmentItem> {
  const row = unwrap<BackendOutgoingInstallment>(
    await post<WireEnvelope<BackendOutgoingInstallment>>(`/outgoing-payments/${paymentId}/installments`, adaptCreateOutgoingInstallmentPayload(payload)),
  )
  return adaptInstallment(row)
}

/** PATCH /outgoing-installments/:id (not once paid) */
export async function updateOutgoingInstallment(installmentId: string, payload: UpdateOutgoingInstallmentPayload): Promise<OutgoingInstallmentItem> {
  const row = unwrap<BackendOutgoingInstallment>(
    await patch<WireEnvelope<BackendOutgoingInstallment>>(`/outgoing-installments/${installmentId}`, adaptUpdateOutgoingInstallmentPayload(payload)),
  )
  return adaptInstallment(row)
}

/** POST /outgoing-installments/:id/pay { paymentDate } — marks a planned installment as paid. */
export async function payOutgoingInstallment(installmentId: string, paymentDate: string): Promise<OutgoingInstallmentItem> {
  const iso = dateInputToISO(paymentDate)
  if (!iso) throw new Error('Payment date is required')
  const row = unwrap<BackendOutgoingInstallment>(
    await post<WireEnvelope<BackendOutgoingInstallment>>(`/outgoing-installments/${installmentId}/pay`, { paymentDate: iso }),
  )
  return adaptInstallment(row)
}

/** POST /outgoing-installments/:id/proof (multipart `file`) */
export async function uploadOutgoingInstallmentProof(installmentId: string, file: File): Promise<{ proofUrl: string }> {
  const formData = new FormData()
  formData.append('file', file)
  const row = unwrap<BackendOutgoingInstallment>(
    await post<WireEnvelope<BackendOutgoingInstallment>>(`/outgoing-installments/${installmentId}/proof`, formData, MULTIPART),
  )
  return { proofUrl: row.proofOfPaymentUrl ?? '' }
}

export type DeleteInstallmentResult =
  | { deleted: true; approvalRequest: null }
  | { deleted: false; approvalRequest: PaymentApprovalItem }

/**
 * DELETE /outgoing-installments/:id — a PLANNED installment is deleted at once (no reason needed);
 * a PAID one needs a `reason` and becomes an approval request for the head of Finance (nothing is deleted yet).
 */
export async function deleteOutgoingInstallment(installmentId: string, reason?: string): Promise<DeleteInstallmentResult> {
  const r = reason?.trim()
  const data = unwrap<{ id: string; deleted: boolean; approvalRequest: BackendApprovalRequest | null }>(
    await del<WireEnvelope<unknown>>(`/outgoing-installments/${installmentId}`, { data: r ? { reason: r } : {} }),
  )
  return data.deleted
    ? { deleted: true, approvalRequest: null }
    : { deleted: false, approvalRequest: mapApprovalRequest(data.approvalRequest as BackendApprovalRequest) }
}

// ─── Participant helper ───────────────────────────────────────────
export async function fetchPolicyParticipantWithPayment(policyId: string, participantId: string): Promise<PolicyParticipantWithPayment | null> {
  const list = await fetchOutgoingPaymentList(policyId)
  return list.participants.find((p) => p.id === participantId) ?? null
}
