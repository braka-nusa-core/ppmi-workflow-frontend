// Shipment document rules mirrored from the backend (shipments.constants.ts / shipments.service.ts).
// UX only — the backend validates and is authoritative.

/** documentType accepted by POST /shipments/:id/documents (a fixed enum, not free text). */
export const SHIPMENT_DOCUMENT_TYPES = ['RFI', 'CN_DN', 'COVER_NOTE', 'POLICY', 'INVOICE', 'OTHER'] as const
export type ShipmentDocumentType = (typeof SHIPMENT_DOCUMENT_TYPES)[number]

export const SHIPMENT_DOCUMENT_LABELS: Record<ShipmentDocumentType, string> = {
  RFI: 'RFI',
  CN_DN: 'CN / DN',
  COVER_NOTE: 'Cover Note',
  POLICY: 'Policy',
  INVOICE: 'Invoice',
  OTHER: 'Other',
}

export function documentTypeLabel(type: string): string {
  return SHIPMENT_DOCUMENT_LABELS[type as ShipmentDocumentType] ?? type
}

export function isShipmentDocumentType(v: string): v is ShipmentDocumentType {
  return (SHIPMENT_DOCUMENT_TYPES as readonly string[]).includes(v)
}

/**
 * Required before completion: RFI, CN_DN, and (COVER_NOTE or POLICY). Returns what is still missing
 * from the backend checklist, e.g. ['RFI', 'COVER_NOTE or POLICY'] — empty when complete.
 */
export function missingRequirements(checklist: { documentType: string; required: boolean; uploaded: boolean; satisfied: boolean; alternatives: string[] }[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const row of checklist) {
    if (!row.required || row.satisfied) continue
    const group = [row.documentType, ...row.alternatives].sort().join('|')
    if (seen.has(group)) continue
    seen.add(group)
    out.push([row.documentType, ...row.alternatives].map(documentTypeLabel).join(' or '))
  }
  return out
}

const COMPLETE_PREFIX = /^Shipment cannot be completed:\s*/i

/**
 * POST /shipments/:id/complete fails with ONE message: "Shipment cannot be completed: a; b; c".
 * Returns every blocker as its own entry (so none is hidden); a message without that prefix is returned whole.
 */
export function parseCompletionProblems(message: string): string[] {
  const text = message.trim()
  if (!COMPLETE_PREFIX.test(text)) return text ? [text] : []
  return text
    .replace(COMPLETE_PREFIX, '')
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean)
}
