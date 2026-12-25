/**
 * Shipment adapters — backend wire shapes (types/backend/shipment.ts) ↔ frontend
 * shapes (types/shipment.ts). Pure functions; no I/O.
 */
import type {
  ShipmentAttachment, ShipmentDocument, ShipmentListItem, ShipmentInvoiceRef,
  CreateShipmentPayload, UpdateShipmentPayload, DeliverShipmentPayload,
} from '@/types/shipment'
import type {
  BackendShipmentInvoiceRef,
  BackendShipmentDetail, BackendShipmentDocumentItem, BackendShipmentListItem,
  BackendCreateShipmentPayload, BackendUpdateShipmentPayload, BackendDeliverShipmentPayload,
} from '@/types/backend/shipment'

const opt = (v: string | null | undefined): string | undefined => (v == null || v === '' ? undefined : v)

/** `YYYY-MM-DD` (date input) → ISO instant; ISO passes through. */
export function dateInputToISO(v: string): string {
  return v.includes('T') ? v : `${v}T00:00:00.000Z`
}
/** ISO instant → `YYYY-MM-DD` for a date input. */
export function isoToDateInput(v: string | null | undefined): string {
  return v ? v.slice(0, 10) : ''
}

export function mapShipmentAttachment(d: BackendShipmentDocumentItem): ShipmentAttachment {
  return {
    id:           d.id,
    documentType: d.documentType ?? '—',
    fileName:     d.fileName ?? '—',
    url:          opt(d.url),
    createdAt:    d.createdAt,
  }
}

function mapInvoiceRefs(s: { invoices?: BackendShipmentInvoiceRef[]; invoice?: { id: string; invoiceNumber: string; status?: string } | null }): ShipmentInvoiceRef[] {
  const refs = s.invoices?.length ? s.invoices : s.invoice ? [s.invoice] : []
  return refs.map((i) => ({ id: i.id, invoiceNumber: i.invoiceNumber, status: opt(i.status), vesselName: opt((i as BackendShipmentInvoiceRef).vesselName) }))
}

export function mapShipmentListItem(s: BackendShipmentListItem): ShipmentListItem {
  const invoices = mapInvoiceRefs(s)
  return {
    id:             s.id,
    docNumber:      s.id,
    invoiceId:      invoices[0]?.id ?? '',
    invoiceNumber:  invoices[0]?.invoiceNumber ?? '—',
    invoices,
    courier:        opt(s.courier),
    trackingNumber: opt(s.trackingNumber),
    shipmentDate:   opt(s.shipmentDate),
    receiver:       opt(s.receiver),
    receivedDate:   opt(s.receivedDate),
    status:         s.status,
    createdAt:      s.createdAt,
  }
}

export function mapShipmentDetail(s: BackendShipmentDetail): ShipmentDocument {
  return {
    ...mapShipmentListItem(s),
    notes:              opt(s.notes),
    receiverAddress:    opt(s.receiverAddress),
    invoiceStatus:      s.invoices?.[0]?.status ?? (s.invoice && 'status' in s.invoice ? s.invoice.status : undefined),
    documents:          (s.documents ?? []).map(mapShipmentAttachment),
    checklist:          s.checklist ?? [],
    isDocumentComplete: s.isDocumentComplete ?? false,
    updatedAt:          s.updatedAt,
  }
}

/** Create: empty fields are simply not sent (backend text fields must be non-empty). */
export function mapCreateShipmentPayload(p: Omit<CreateShipmentPayload, 'invoiceIds'>): BackendCreateShipmentPayload {
  const out: BackendCreateShipmentPayload = {}
  if (p.courier?.trim())        out.courier = p.courier.trim()
  if (p.trackingNumber?.trim()) out.trackingNumber = p.trackingNumber.trim()
  if (p.shipmentDate)           out.shipmentDate = dateInputToISO(p.shipmentDate)
  if (p.receiver?.trim())       out.receiver = p.receiver.trim()
  if (p.notes?.trim())          out.notes = p.notes.trim()
  return out
}

/** Update: a field the form sends empty is cleared with null (the backend accepts nullable fields). */
export function mapUpdateShipmentPayload(p: UpdateShipmentPayload): BackendUpdateShipmentPayload {
  const out: BackendUpdateShipmentPayload = {}
  if (p.courier !== undefined)        out.courier = p.courier.trim() || null
  if (p.trackingNumber !== undefined) out.trackingNumber = p.trackingNumber.trim() || null
  if (p.shipmentDate !== undefined)   out.shipmentDate = p.shipmentDate ? dateInputToISO(p.shipmentDate) : null
  if (p.receiver !== undefined)       out.receiver = p.receiver.trim() || null
  if (p.notes !== undefined)          out.notes = p.notes.trim() || null
  return out
}

export function mapDeliverPayload(p: DeliverShipmentPayload): BackendDeliverShipmentPayload {
  return {
    receivedDate: dateInputToISO(p.receivedDate),
    ...(p.receiver?.trim() && { receiver: p.receiver.trim() }),
  }
}
