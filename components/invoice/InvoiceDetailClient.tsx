'use client'

import { useRouter }              from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { InvoiceDetailHeader }    from './InvoiceDetailHeader'
import { InvoiceDetailSidebar }   from './InvoiceDetailSidebar'
import { InvoiceActivityTimeline } from './InvoiceActivityTimeline'
import { InvoicePaymentsPanel }   from './InvoicePaymentsPanel'
import { InvoiceInstallmentsPanel } from './InvoiceInstallmentsPanel'
import { InvoicePrintSheet }      from './InvoicePrintSheet'
import { InvoiceShipmentsPanel }  from './InvoiceShipmentsPanel'
import {
  InvoiceInfoPanel,
  BillingInfoPanel,
  LineItemsPanel,
  PaymentSummaryPanel,
  BankInfoPanel,
  InvoiceNotesPanel,
  InvoiceDocumentsPanel,
} from './InvoiceDetailInfoPanels'
import { LoadingSkeleton }        from '@/components/feedback/LoadingSkeleton'
import { ErrorState }             from '@/components/feedback/ErrorState'
import { useRole }                from '@/hooks/useRole'
import { fetchInvoiceDetail } from '@/lib/api/invoice'

interface InvoiceDetailClientProps { id: string }

export function InvoiceDetailClient({ id }: InvoiceDetailClientProps) {
  const router      = useRouter()
  const qc          = useQueryClient()
  const { canEdit } = useRole()

  // ── Fetch ──────────────────────────────────────────────────────
  const { data: invoice, isLoading, isError, refetch } = useQuery({
    queryKey: ['invoice-detail', id],
    queryFn:  () => fetchInvoiceDetail(id),
  })

  // ── Shared invalidation helper ─────────────────────────────────
  const invalidate = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['invoice-detail', id] }),
      qc.invalidateQueries({ queryKey: ['invoice-list'] }),
    ])
  }

  // ── Loading / error states ─────────────────────────────────────
  if (isLoading) return <div className="flex items-center justify-center h-64"><LoadingSkeleton /></div>

  if (isError || !invoice) {
    return (
      <ErrorState
        message="Failed to load invoice"
        description="An error occurred while loading this invoice. Please try again."
        onRetry={() => refetch()}
      />
    )
  }

  return (
    <div className="flex flex-col min-h-full">

      <InvoicePrintSheet invoice={invoice} items={invoice.items ?? []} />

      {/* Sticky header */}
      <InvoiceDetailHeader
        invoice={invoice}
        canEdit={canEdit}
        onDownload={()  => window.print()}
      />

      {/* Body */}
      <div className="flex gap-5 px-7 py-6 flex-1">
        <div className="flex-1 min-w-0 flex flex-col gap-4">
          <InvoiceInfoPanel        inv={invoice} />
          <BillingInfoPanel        inv={invoice} />
          <LineItemsPanel          inv={invoice} />
          <PaymentSummaryPanel     inv={invoice} />
          <InvoiceInstallmentsPanel invoice={invoice} />
          <InvoicePaymentsPanel    invoice={invoice} />
          <InvoiceShipmentsPanel   invoiceId={invoice.id} />
          <BankInfoPanel           inv={invoice} />
          <InvoiceNotesPanel       inv={invoice} />
          <InvoiceDocumentsPanel   inv={invoice} />
          <InvoiceActivityTimeline activity={invoice.activity ?? []} />
        </div>

        <InvoiceDetailSidebar
          invoice={invoice}
          canEdit={canEdit}
          onEdit={()     => router.push(`/dashboard/invoice/${invoice.id}/edit`)}
          onDownload={()  => window.print()}
        />
      </div>
    </div>
  )
}
