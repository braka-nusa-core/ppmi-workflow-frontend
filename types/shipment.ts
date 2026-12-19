/**
 * Frontend Shipment types — aligned with the real backend (see
 * types/backend/shipment.ts). Status flow: SHIPPED → DELIVERED → COMPLETED.
 *
 * Business brief (§5 "Resi dan Informasi Penerimaan") maps onto the backend as:
 *   Receipt / Resi Number → trackingNumber,  Recipient Name → receiver,
 *   Received Date → receivedDate (set when the shipment is marked delivered).
 */

export type ShipmentStatus = 'SHIPPED' | 'DELIVERED' | 'COMPLETED'

// ─── Attached document (file) ─────────────────────────────────────
export interface ShipmentAttachment {
  id:           string
  documentType: string
  fileName:     string
  url?:         string
  createdAt:    string
}

// ─── List item (table row) ───────────────────────────────────────
export interface ShipmentListItem {
  id:              string
  /** The backend has no human-readable shipment number: the id is shown. */
  docNumber:       string
  invoiceId:       string
  invoiceNumber:   string
  courier?:        string
  trackingNumber?: string
  shipmentDate?:   string
  receiver?:       string
  receivedDate?:   string
  status:          ShipmentStatus
  createdAt:       string
}

// ─── Full shipment ───────────────────────────────────────────────
export interface ShipmentDocument extends ShipmentListItem {
  notes?:         string
  /** Status of the linked invoice (read-only context for completion). */
  invoiceStatus?: string
  documents:      ShipmentAttachment[]
  updatedAt:      string
}

// ─── Payloads ────────────────────────────────────────────────────
export interface CreateShipmentPayload {
  courier?:        string
  trackingNumber?: string
  shipmentDate?:   string
  receiver?:       string
  notes?:          string
}

export interface UpdateShipmentPayload {
  courier?:        string
  trackingNumber?: string
  shipmentDate?:   string
  receiver?:       string
  notes?:          string
}

export interface DeliverShipmentPayload {
  receivedDate: string
  receiver?:    string
}

// ─── Filters (the only ones the backend list supports) ───────────
export interface ShipmentFilters {
  status?:    ShipmentStatus
  invoiceId?: string
}
