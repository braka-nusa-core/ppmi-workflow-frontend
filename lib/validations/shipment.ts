import { z } from 'zod'
import { SHIPMENT_DOCUMENT_TYPES } from '@/lib/shipmentDocuments'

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

/** Create needs one or more invoices (POST /shipments { invoiceIds }), without duplicates. */
export const createShipmentSchema = shipmentFormSchema.extend({
  invoiceIds: z.array(z.string().min(1)).min(1, 'Select at least one invoice')
    .refine((ids) => new Set(ids).size === ids.length, 'An invoice can only be selected once'),
})
export type CreateShipmentFormData = z.infer<typeof createShipmentSchema>

/** POST /shipments/:id/deliver — receivedDate required, receiver optional. */
export const deliverShipmentSchema = z.object({
  receivedDate: z.string().min(1, 'Received date is required'),
  receiver:     z.string().optional(),
})
export type DeliverShipmentFormData = z.infer<typeof deliverShipmentSchema>

/** POST /shipments/:id/documents — documentType is a fixed enum (lib/shipmentDocuments.ts). */
export const shipmentDocumentSchema = z.object({
  documentType: z.enum(SHIPMENT_DOCUMENT_TYPES, { errorMap: () => ({ message: 'Select a document type' }) }),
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
