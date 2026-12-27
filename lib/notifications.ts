import { ROUTES } from '@/config/routes'
import type { AppNotification } from '@/types/notification'

// referenceType values sent by the backend → detail page. Types without a page
// (MEETING, FOLLOW_UP) return null: the item can still be read, it just does not navigate.
const DETAIL: Record<string, (id: string) => string> = {
  REQUEST_FOR_INVOICE: (id) => ROUTES.rfi.detail(id),
  INVOICE:             (id) => ROUTES.invoice.detail(id),
  OUTGOING_PAYMENT:    (id) => ROUTES.outgoingPayment.detail(id),
  VOUCHER:             (id) => ROUTES.voucher.detail(id),
  VESSEL:              (id) => ROUTES.vessels.detail(id),
  QUOTATION:           (id) => ROUTES.quotations.detail(id),
  POLICY:              (id) => ROUTES.policy.detail(id),
  CLIENT:              (id) => ROUTES.clients.detail(id),
}

export function notificationHref(n: AppNotification): string | null {
  if (!n.referenceType || !n.referenceId) return null
  return DETAIL[n.referenceType]?.(n.referenceId) ?? null
}
