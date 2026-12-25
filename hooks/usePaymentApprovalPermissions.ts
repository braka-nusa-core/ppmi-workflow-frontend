// Payment-approval permissions (GET /payment-approvals[/:id] → payment:read,
// POST …/approve|reject → payment:approve, POST …/cancel → payment:update; payment-approvals.controller.ts).
// Requester ≠ approver is enforced by the backend. Also used to gate IncomingPayment `verify` (payment:approve).
import { useAuth } from '@/context/AuthContext'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'

export function usePaymentApprovalPermissions() {
  const { can } = useAuth()
  const writable = !IS_DEMO_MODE
  return {
    canRead:    can('payment', 'read'),
    canApprove: writable && can('payment', 'approve'),
    canCancel:  writable && can('payment', 'update'),
  }
}
