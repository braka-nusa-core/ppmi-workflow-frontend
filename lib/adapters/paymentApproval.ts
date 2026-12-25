import type { BackendApprovalRequest } from '@/types/backend/payment'
import type { PaymentApprovalItem } from '@/types/paymentApproval'

export function mapApprovalRequest(r: BackendApprovalRequest): PaymentApprovalItem {
  const t = r.target
  let targetLabel = '—'
  let targetHref: string | undefined
  if (t?.type === 'INCOMING_PAYMENT') {
    targetLabel = `${t.receiptNumber ?? 'Payment'} · Invoice ${t.invoiceNumber}`
    targetHref = `/dashboard/invoice/${t.invoiceId}`
  } else if (t?.type === 'OUTGOING_INSTALLMENT') {
    targetLabel = `${t.insuranceCompanyName ?? 'Insurer'} · Installment ${t.installmentOrder ?? '—'}${t.policyNumber ? ` · ${t.policyNumber}` : ''}`
    targetHref = t.policyId ? `/dashboard/policy/${t.policyId}` : undefined
  }
  return {
    id: r.id, action: r.action, status: r.status, reason: r.reason,
    requestedById: r.requestedById, requestedByName: r.requestedBy?.fullname,
    decidedByName: r.decidedBy?.fullname, decidedAt: r.decidedAt ?? undefined, decisionNotes: r.decisionNotes ?? undefined,
    createdAt: r.createdAt,
    targetLabel, targetHref,
    targetKind: t?.type ?? 'UNKNOWN',
    amount: t?.amount ?? null, currency: t?.currency ?? null,
  }
}
