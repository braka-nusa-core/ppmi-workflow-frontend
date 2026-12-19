// Shipment permissions from the REAL backend model — `can(resource, action)` — plus the demo lock.
//
//   list / detail                       GET  /shipments, /shipments/:id             → shipment:read
//   create                              POST /invoices/:id/shipments                → shipment:create
//   edit, deliver, complete, documents  PATCH / POST …/deliver|complete|documents   → shipment:update
//
// Shipment stays demo-capable (read-only) in NEXT_PUBLIC_DEMO_MODE, so every write flag is false there.
import { useAuth } from '@/context/AuthContext'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'

export function useShipmentPermissions() {
  const { can } = useAuth()
  const writable = !IS_DEMO_MODE
  return {
    canCreate: writable && can('shipment', 'create'),
    canUpdate: writable && can('shipment', 'update'),
  }
}
