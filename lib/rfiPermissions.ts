// RFI action availability = backend permission (request-invoice:*) × RFI status. Pure, so it is unit-tested.
//   create (from a policy)                       POST /policies/:id/request-invoices           → request-invoice:create
//   edit notes, upload/delete documents          PATCH / POST|DELETE …/documents               → request-invoice:update  (DRAFT | RETURNED_TO_TECHNICAL only)
//   submit to Finance                            POST /request-invoices/:id/submit             → request-invoice:submit  (all required documents uploaded)
//   approve / return                             POST /request-invoices/:id/approve|return     → request-invoice:review  (RFI_SUBMITTED only)
// Source: request-invoices.controller.ts; EDITABLE_STATUSES in request-invoices.constants.ts.
import type { RfiStatus } from '@/types/rfi'

export interface RfiPermissionFlags {
  canCreate: boolean
  canUpdate: boolean
  canSubmit: boolean
  canReview: boolean
}

const EDITABLE: readonly RfiStatus[] = ['DRAFT', 'RETURNED_TO_TECHNICAL']

export function getRfiActions(flags: RfiPermissionFlags, status: RfiStatus, requiredIncomplete: number) {
  const editable = EDITABLE.includes(status)
  return {
    canEditDoc: flags.canUpdate && editable,
    canSubmit:  flags.canSubmit && editable && requiredIncomplete === 0,
    canReview:  flags.canReview && status === 'RFI_SUBMITTED',
  }
}
