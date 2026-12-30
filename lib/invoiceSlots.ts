// One invoice per vessel of a request for invoice (backend rule).
import type { InvoiceDraft } from '@/types/invoice'

export function isFullyInvoiced(draft: Pick<InvoiceDraft, 'vessels'>): boolean {
  const vessels = draft.vessels ?? []
  return vessels.length > 0 && vessels.every((v) => !!v.invoiceId)
}

/** The draft endpoint refuses when there is no free slot left. */
export function isSlotTakenError(error: unknown): boolean {
  return /invoice .*already exists/i.test((error as { message?: string } | null)?.message ?? '')
}
