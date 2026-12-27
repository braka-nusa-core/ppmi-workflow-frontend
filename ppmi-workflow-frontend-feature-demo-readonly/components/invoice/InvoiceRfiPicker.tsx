'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { fetchRfiList } from '@/lib/api/rfi'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { ROUTES } from '@/config/routes'

/** Approved RFIs that an invoice can be created from. */
export function InvoiceRfiPicker() {
  const rfis = useQuery({
    queryKey: ['rfi-list', 'ready-for-invoice'],
    queryFn:  () => fetchRfiList({ status: 'READY_FOR_INVOICE', limit: 100 }),
  })
  const rows = rfis.data?.data ?? []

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
        {rows.map((r) => (
          <Link
            key={r.id}
            href={`${ROUTES.invoice.new}?requestInvoiceId=${r.id}`}
            className="flex justify-between gap-3 py-3 border-b border-[#f0f4f7] last:border-0 hover:bg-[#f7f9fb]"
          >
            <span className="font-medium text-[#18273a]">{r.requestNumber}</span>
            <span className="text-[#123d6b] underline">Create invoice</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
