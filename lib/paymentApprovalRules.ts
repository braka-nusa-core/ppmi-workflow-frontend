// Who can act on a payment approval request (UX only — payment-approvals.service.ts is authoritative):
//   approve / reject  → payment:approve, request must be PENDING, and the requester cannot decide their own request
//   cancel            → payment:update, request must be PENDING, and only the requester may cancel
import type { PaymentApprovalItem } from '@/types/paymentApproval'

export function getApprovalActions(
  item: Pick<PaymentApprovalItem, 'status' | 'requestedById'>,
  perms: { canApprove: boolean; canCancel: boolean; userId: string | null },
) {
  const pending = item.status === 'PENDING'
  const own = !!perms.userId && item.requestedById === perms.userId
  return {
    canDecide: pending && perms.canApprove && !own,
    canCancel: pending && perms.canCancel && own,
    isOwnRequest: own,
  }
}

export const APPROVAL_ACTION_LABEL = {
  INCOMING_REFUND: 'Refund payment',
  INCOMING_DELETE: 'Delete payment',
  OUTGOING_INSTALLMENT_DELETE: 'Delete paid installment',
} as const
