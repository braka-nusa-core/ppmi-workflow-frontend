// RFI permissions from the REAL backend model — `can(resource, action)` — plus the demo lock.
// (The legacy useRole() shim maps every non-superadmin to "editor" and can never identify Finance.)
// See lib/rfiPermissions.ts for what each flag guards.
import { useAuth } from '@/context/AuthContext'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'
import type { RfiPermissionFlags } from '@/lib/rfiPermissions'

export function useRfiPermissions(): RfiPermissionFlags & { canRead: boolean } {
  const { can } = useAuth()
  const writable = !IS_DEMO_MODE
  return {
    canRead:   can('request-invoice', 'read'),
    canCreate: writable && can('request-invoice', 'create'),
    canUpdate: writable && can('request-invoice', 'update'),
    canSubmit: writable && can('request-invoice', 'submit'),
    canReview: writable && can('request-invoice', 'review'),
  }
}
