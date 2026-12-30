'use client'

import Link from 'next/link'
import { useQueries, useQuery } from '@tanstack/react-query'
import { fetchRfiList } from '@/lib/api/rfi'
import { fetchInvoiceDraft } from '@/lib/api/invoice'
import { isFullyInvoiced, isSlotTakenError } from '@/lib/invoiceSlots'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { ROUTES } from '@/config/routes'

/** Approved RFIs that an invoice can be created from. */
export function InvoiceRfiPicker() {
  const rfis = useQuery({
    queryKey: ['rfi-list', 'ready-for-invoice'],
    queryFn:  () => fetchRfiList({ status: 'READY_FOR_INVOICE', limit: 100 }),
  })
  const rows = rfis.data?.data ?? []
  // The backend allows one invoice per vessel; ask it which requests still have a vessel to invoice.
  const drafts = useQueries({
    queries: rows.map((r) => ({
      queryKey: ['invoice-draft', r.id, null],
      queryFn:  () => fetchInvoiceDraft(r.id),
      retry: false,
    })),
  })
  const checking = drafts.some((d) => d.isLoading)
  const items = rows.map((r, i) => {
    const d = drafts[i]
    const done = d?.data ? isFullyInvoiced(d.data) : isSlotTakenError(d?.error)
    const numbers = (d?.data?.vessels ?? []).flatMap((v) => (v.invoiceNumber ? [v.invoiceNumber] : []))
    return { ...r, done, numbers }
  })
  const open = items.filter((r) => !r.done)
  const invoiced = items.filter((r) => r.done)

  return (
    <div className="card mt-6 max-w-3xl">
      <div className="card-header">
        <h3 className="text-[13px] font-semibold text-[#18273a]">Choose an approved Request for Invoice</h3>
      </div>
      <div className="px-4 py-2 text-[13px]">
        {rfis.isLoading && <p role="status" className="py-3 text-[#7a8fa3]">Loading…</p>}
        {rfis.isError && <p role="alert" className="py-3 text-[#8c1f1f]">{apiErrorMessage(rfis.error, 'Could not load requests.')}</p>}
        {rfis.isSuccess && rows.length === 0 && (
          <p className="py-3 text-[#7a8fa3]">No request is ready. It appears here after Finance approves it.</p>
        )}
        {checking && <p role="status" className="py-3 text-[#7a8fa3]">Checking invoices…</p>}
        {!checking && rows.length > 0 && open.length === 0 && (
          <p className="py-3 text-[#7a8fa3]">Every approved request already has its invoice.</p>
        )}
        {!checking && open.map((r) => (
          <Link
            key={r.id}
            href={`${ROUTES.invoice.new}?requestInvoiceId=${r.id}`}
            className="flex justify-between gap-3 py-3 border-b border-[#f0f4f7] last:border-0 hover:bg-[#f7f9fb]"
          >
            <span className="font-medium text-[#18273a]">
              {r.requestNumber}
              {r.numbers.length > 0 && <span className="ml-2 text-[11px] text-[#7a8fa3]">{r.numbers.length} issued, other vessels remain</span>}
            </span>
            <span className="text-[#123d6b] underline">Create invoice</span>
          </Link>
        ))}
        {!checking && invoiced.length > 0 && (
          <div className="mt-3 border-t border-[#d5e3ef] pt-3">
            <h4 className="text-[12px] font-semibold text-[#4a5a6a]">Already invoiced</h4>
            {invoiced.map((r) => (
              <div key={r.id} className="flex justify-between gap-3 py-2 text-[#7a8fa3]">
                <span>{r.requestNumber}</span>
                <span>{r.numbers.join(', ') || 'Invoice issued'}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
