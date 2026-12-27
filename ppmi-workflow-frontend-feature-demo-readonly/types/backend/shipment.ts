/**
 * Raw backend Shipment wire types, AFTER the envelope unwrap and `_id` → `id`
 * mapping of lib/api/envelope.ts.
 *
 * Source of truth: ppmi-workflow-backend-2 src/shipments/* and prisma model
 * Shipment / ShipmentDocument (permission resource `shipment`).
 *
 * Endpoints:
 * - GET    /shipments                              read    → { items, total, page, limit }  (query: status, invoiceId, page, limit; NO search, NO sort)
 * - GET    /shipments/:id                          read    → shipment + invoice{id,invoiceNumber,status} + documents[]
 * - POST   /invoices/:invoiceId/shipments          create  → Shipment (status SHIPPED); every body field optional
 * - PATCH  /shipments/:id                          update  → Shipment (rejected once COMPLETED)
 * - POST   /shipments/:id/deliver                  update  → SHIPPED → DELIVERED ({ receivedDate required, receiver? })
 * - POST   /shipments/:id/complete                 update  → DELIVERED → COMPLETED (needs a PAID invoice and every underwriter FULLY_PAID)
 * - POST   /shipments/:id/documents                update  → multipart { file, documentType } (PDF / image / Office, ≤ 50 MB)
 * - DELETE /shipments/:id/documents/:documentId    update  → { id }   (soft delete)
 * There is NO delete/cancel of a shipment, no status-history endpoint and no required-document list.
 *
 * Used ONLY in lib/adapters/shipment.ts and lib/api/shipment.ts.
 */

export type BackendShipmentStatus = 'SHIPPED' | 'DELIVERED' | 'COMPLETED'

export interface BackendShipmentDocumentItem {
  id:           string
  shipmentId?:  string
  documentType: string | null
  fileName:     string | null
  url:          string | null
  createdAt:    string
  updatedAt:    string
}

export interface BackendShipmentInvoiceRef {
  id:            string
  invoiceNumber: string
  status?:       string
  vesselName?:   string | null
}

/** Prisma Shipment row — it has NO invoiceId column; invoices come through the ShipmentInvoice link. */
export interface BackendShipmentRow {
  id:              string
  courier:         string | null
  trackingNumber:  string | null
  shipmentDate:    string | null
  receiver:        string | null
  receiverAddress: string | null
  receivedDate:    string | null
  notes:           string | null
  status:          BackendShipmentStatus
  createdAt:       string
  updatedAt:       string
}

export interface BackendShipmentListItem extends BackendShipmentRow {
  invoices?: BackendShipmentInvoiceRef[]
  /** The first linked invoice, kept for older clients. */
  invoice?:  { id: string; invoiceNumber: string } | null
}

export interface BackendShipmentListData {
  items: BackendShipmentListItem[]
  total: number
  page:  number
  limit: number
}

export interface BackendShipmentChecklistItem {
  documentType: string
  required:     boolean
  uploaded:     boolean
  alternatives: string[]
  satisfied:    boolean
}

export interface BackendShipmentDetail extends BackendShipmentRow {
  invoices?:           BackendShipmentInvoiceRef[]
  invoice?:            { id: string; invoiceNumber: string; status?: string } | null
  documents?:          BackendShipmentDocumentItem[]
  checklist?:          BackendShipmentChecklistItem[]
  isDocumentComplete?: boolean
}

/** POST /shipments (invoiceIds: 1+, no duplicates). POST /invoices/:id/shipments takes the same body without invoiceIds. */
export interface BackendCreateShipmentPayload {
  invoiceIds?:     string[]
  courier?:        string
  trackingNumber?: string
  shipmentDate?:   string
  receiver?:       string
  receiverAddress?: string
  notes?:          string
}

export interface BackendUpdateShipmentPayload {
  courier?:        string | null
  trackingNumber?: string | null
  shipmentDate?:   string | null
  receiver?:       string | null
  notes?:          string | null
}

export interface BackendDeliverShipmentPayload {
  receivedDate: string
  receiver?:    string
}

export interface BackendShipmentQueryParams {
  status?:    BackendShipmentStatus
  invoiceId?: string
  page?:      string
  limit?:     string
}
