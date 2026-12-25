// Voucher permissions from the REAL backend model — `can(resource, action)`.
//   list / detail            GET   /vouchers, /vouchers/:id           → voucher:read
//   create                   POST  /vouchers                          → voucher:create
//   edit, submit, mark-paid  PATCH /vouchers/:id, POST …/submit|mark-paid → voucher:update (vouchers.controller.ts)
//   delete                   DELETE /vouchers/:id                     → voucher:delete
//   approve, reject          POST  /vouchers/:id/approve|reject       → voucher:approve (Head Finance; maker ≠ approver is enforced by the backend)
// Write flags are false in NEXT_PUBLIC_DEMO_MODE.
import { useAuth } from '@/context/AuthContext'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'

export function useVoucherPermissions() {
  const { can } = useAuth()
  const writable = !IS_DEMO_MODE
  return {
    canRead:    can('voucher', 'read'),
    canCreate:  writable && can('voucher', 'create'),
    canUpdate:  writable && can('voucher', 'update'),
    canDelete:  writable && can('voucher', 'delete'),
    canApprove: writable && can('voucher', 'approve'),
  }
}
