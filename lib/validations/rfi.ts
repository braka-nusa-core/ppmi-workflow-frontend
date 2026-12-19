import { z } from 'zod'

/**
 * Matches backend validation schemas from request-invoices.validation.ts
 */

// Backend: z.string().trim().min(1) — trim then validate
const text = z.string().trim().min(1)

// ─── Create RFI ────────────────────────────────────────────────────
// Backend: createRequestInvoiceSchema = { notes?: text }
// Note: policyId comes from URL path, not body
export const createRfiSchema = z.object({
  notes: text.optional(),
})

export type CreateRfiFormData = z.infer<typeof createRfiSchema>

// ─── Update RFI ────────────────────────────────────────────────────
// Backend: updateRequestInvoiceSchema = { notes?: text | null }
export const updateRfiSchema = z.object({
  notes: text.nullable().optional(),
})

export type UpdateRfiFormData = z.infer<typeof updateRfiSchema>

// ─── Finance Actions ───────────────────────────────────────────────

// Backend: approveRequestInvoiceSchema = { notes?: text }
export const approveRfiSchema = z.object({
  notes: text.optional(),
})

export type ApproveRfiFormData = z.infer<typeof approveRfiSchema>

// Backend: returnRequestInvoiceSchema = { notes: text }
export const returnRfiSchema = z.object({
  notes: text,
})

export type ReturnRfiFormData = z.infer<typeof returnRfiSchema>
