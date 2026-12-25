// Finance payment permissions (resource `payment`) — controllers in src/payments:
//   read    list/detail (AR, AP, approvals)           create  record AR payment, create AP payment/installment
//   update  edit, proof, pay, refund/delete REQUESTS  approve verify an AR payment; approve/reject approval requests (Head Finance)
// Write flags are false in NEXT_PUBLIC_DEMO_MODE. The backend stays authoritative (recorder ≠ verifier, requester ≠ approver).
import { useAuth } from '@/context/AuthContext'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'

export function usePaymentPermissions() {
  const { can, user } = useAuth()
  const writable = !IS_DEMO_MODE
  return {
    userId:     user?.id ?? null,
    canRead:    can('payment', 'read'),
    canCreate:  writable && can('payment', 'create'),
    canUpdate:  writable && can('payment', 'update'),
    canApprove: writable && can('payment', 'approve'),
  }
}
