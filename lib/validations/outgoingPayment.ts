import { z } from 'zod'

/**
 * Matches POST /policies/:policyId/outgoing-payments per Phase 4B backend contract.
 * Create payment with policyParticipantId, amount, currency, notes.
 */
export const createOutgoingPaymentSchema = z.object({
  policyId:             z.string().min(1, 'Policy is required'),
  policyParticipantId:  z.string().min(1, 'Participant is required'),
  amount:               z.number({ invalid_type_error: 'Amount is required' }).min(0.01, 'Amount must be greater than 0'),
  currency:             z.string().min(1, 'Currency is required'),
  notes:                z.string().optional(),
})

export type CreateOutgoingPaymentFormData = z.infer<typeof createOutgoingPaymentSchema>
