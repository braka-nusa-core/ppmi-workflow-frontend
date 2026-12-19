import { z } from 'zod'

/**
 * Backend createShipmentSchema / updateShipmentSchema: every field optional,
 * text trimmed and non-empty when sent. The form keeps strings; the adapter
 * drops empty ones (create) or sends null to clear them (update).
 */
export const shipmentFormSchema = z.object({
  courier:        z.string().optional(),
  trackingNumber: z.string().optional(),
  shipmentDate:   z.string().optional(),
  receiver:       z.string().optional(),
  notes:          z.string().optional(),
})
export type ShipmentFormData = z.infer<typeof shipmentFormSchema>

/** Create needs the invoice the shipment belongs to (POST /invoices/:invoiceId/shipments). */
export const createShipmentSchema = shipmentFormSchema.extend({
  invoiceId: z.string().min(1, 'Invoice is required'),
})
export type CreateShipmentFormData = z.infer<typeof createShipmentSchema>

/** POST /shipments/:id/deliver — receivedDate required, receiver optional. */
export const deliverShipmentSchema = z.object({
  receivedDate: z.string().min(1, 'Received date is required'),
  receiver:     z.string().optional(),
})
export type DeliverShipmentFormData = z.infer<typeof deliverShipmentSchema>

/** POST /shipments/:id/documents — documentType is required free text. */
export const shipmentDocumentSchema = z.object({
  documentType: z.string().trim().min(1, 'Document type is required'),
})
export type ShipmentDocumentFormData = z.infer<typeof shipmentDocumentSchema>

/** Mirrors the backend upload limits (50 MB; PDF, images, Office files). */
export const SHIPMENT_FILE_MAX_BYTES = 52_428_800
export const SHIPMENT_FILE_ACCEPT =
  'application/pdf,image/*,.doc,.docx,.xls,.xlsx,.ppt,.pptx'
export function shipmentFileError(file: File): string | null {
  if (file.size > SHIPMENT_FILE_MAX_BYTES) return 'File is larger than 50 MB'
  const ok = /^(application\/pdf|image\/.+|application\/vnd\.openxmlformats-officedocument\..+|application\/vnd\.ms-.+)$/.test(file.type)
  return ok ? null : 'Only PDF, image or Office files are accepted'
}
