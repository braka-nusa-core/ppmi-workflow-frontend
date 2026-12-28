import type { QueryClient } from '@tanstack/react-query'

/** Any finance action can change these screens, so they are all refetched. */
const KEYS = [
  'payment-approvals', 'payment-list', 'payment-detail', 'invoice-detail', 'invoice-list', 'outgoing-payment-list',
  'outgoing-payment-detail', 'finance-verification-queue', 'finance-due', 'finance-due-totals', 'finance-due-upcoming', 'finance-report',
]

export function refreshFinance(qc: QueryClient) {
  for (const key of KEYS) qc.invalidateQueries({ queryKey: [key] })
}
