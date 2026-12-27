'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAuth } from '@/context/AuthContext'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { fetchInvoiceList } from '@/lib/api/invoice'

/** The backend has no global payment list: payments belong to an invoice, so list the invoices still to be paid. */
export function PaymentListClient() {
  const { can } = useAuth()
  const invoices = useQuery({ queryKey: ['invoice-list', 'payment-page'], queryFn: () => fetchInvoiceList({ limit: 100 }) })
  const open = (invoices.data?.items ?? []).filter((i) => i.status !== 'PAID')

  return (
    <>
      <PageHeader title="Incoming Payments" description="Invoices waiting for the client's payment" breadcrumbs={[{ label: 'Payments' }]} />
      <div className="page-container">
        <div className="card px-4 py-2 text-[13px]">
          {invoices.isLoading && <p role="status" className="py-3 text-[#7a8fa3]">Loading…</p>}
          {invoices.isError && <p role="alert" className="py-3 text-[#8c1f1f]">{apiErrorMessage(invoices.error, 'Could not load invoices.')}</p>}
          {invoices.isSuccess && open.length === 0 && <p className="py-3 text-[#7a8fa3]">No invoice is waiting for payment.</p>}
          {open.map((i) => (
            <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-3 border-b border-[#f0f4f7] last:border-0">
              <div>
                <Link href={`/dashboard/invoice/${i.id}`} className="font-medium text-[#123d6b] hover:underline">{i.invoiceNumber}</Link>
                <p className="text-[11px] text-[#7a8fa3]">{[i.billToName, i.vesselName, i.status.replace(/_/g, ' ').toLowerCase()].filter(Boolean).join(', ')}</p>
              </div>
              <div className="flex items-center gap-4">
                {i.grandTotal && <span className="tabular-nums">{i.currency} {Number(i.grandTotal).toLocaleString('id-ID')}</span>}
                {can('payment', 'create') && (
                  <Link href={`/dashboard/payment/new?invoiceId=${i.id}`} className="font-semibold underline text-[#123d6b]">Record payment</Link>
                )}
              </div>
            </div>
          ))}
        </div>
        <Link href="/dashboard/invoice" className="inline-block mt-3 text-[12px] underline text-[#123d6b]">See all invoices, including paid ones</Link>
      </div>
    </>
  )
}
