// FILE: hooks/usePolicyPermissions.ts
// Policy permissions from the REAL backend model — `can(resource, action)` — plus the demo lock.
//
//   issue a policy          POST /quotations/:id/issue-policy       → policy:create
//   edit placement          PUT  /quotations/:id/placement          → policy:create   (yes: create, not update)
//   edit policy / document  PATCH /policies/:id, POST …/document    → policy:update
//   complete placement      POST /policies/:id/complete-placement   → policy:update
//   read                    GET  …                                  → policy:read
//
// Policy is a downstream module: in NEXT_PUBLIC_DEMO_MODE it stays read-only (lib/demo/readOnly.ts, layer 1 —
// the same lock useRole() applies), so every write flag is false there whatever the user's permissions are.
import { useAuth } from '@/context/AuthContext'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'

export function usePolicyPermissions() {
  const { can } = useAuth()
  const writable = !IS_DEMO_MODE
  return {
    canIssue:  writable && can('policy', 'create'),
    canPlace:  writable && can('policy', 'create'),
    canUpdate: writable && can('policy', 'update'),
  }
}
