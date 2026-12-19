'use client'

import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Plus, TrendingUp } from 'lucide-react'
import { fetchPaymentList } from '@/lib/api/payment'
import { Button } from '@/components/ui/Button'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { formatCurrency } from '@/lib/format'
import type { InvoiceDetail } from '@/types/invoice'

interface InvoicePaymentsPanelProps {
  invoice: InvoiceDetail
}

export function InvoicePaymentsPanel({ invoice }: InvoicePaymentsPanelProps) {
  const router = useRouter()

  const { data: result, isLoading } = useQuery({
    queryKey: ['payment-list', invoice.id],
    queryFn: () => fetchPaymentList(invoice.id),
  })

  const summary = result?.summary

  if (!summary) return null

  return (
    <section className="card">
      <div className="card-header flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-[#e8f3fb]">
            <TrendingUp size={12} className="text-[#123d6b]" strokeWidth={1.8} />
          </div>
          <h3 className="text-[13px] font-semibold text-[#18273a]">Payment History</h3>
        </div>
        <Button
          size="sm"
          variant="secondary"
          icon={<Plus size={12} />}
          onClick={() => router.push(`/dashboard/payment/new?invoiceId=${invoice.id}`)}
        >
          Record Payment
        </Button>
      </div>

      <div className="card-body">
        {/* Balance summary */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="px-4 py-3 rounded-lg bg-[#f7f9fb] border border-[#edf1f5]">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Total Due</dt>
            <dd className="text-[14px] font-semibold text-[#18273a] mt-1">{formatCurrency(summary.balanceDue, invoice.currency)}</dd>
          </div>
          <div className="px-4 py-3 rounded-lg bg-[#f0fdf4] border border-[#d7f1d2]">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#1a5c38]">Paid</dt>
            <dd className="text-[14px] font-semibold text-[#1a5c38] mt-1">{formatCurrency(summary.paid, invoice.currency)}</dd>
          </div>
          <div className="px-4 py-3 rounded-lg bg-[#fffbe6] border border-[#edf1f5]">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#714718]">Remaining</dt>
            <dd className="text-[14px] font-semibold text-[#714718] mt-1">{formatCurrency(summary.remaining, invoice.currency)}</dd>
          </div>
          <div className="px-4 py-3 rounded-lg bg-[#f7f9fb] border border-[#edf1f5]">
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Status</dt>
            <dd className="text-[12px] font-semibold text-[#18273a] mt-1 capitalize">{summary.status}</dd>
          </div>
        </div>

        {/* Payment history table */}
        {isLoading ? (
          <div className="py-8 text-center"><LoadingSkeleton /></div>
        ) : (
          <div className="text-center py-8 text-[#7a8fa3]">Payment history will display once payments are recorded</div>
        )}
      </div>
    </section>
  )
}
