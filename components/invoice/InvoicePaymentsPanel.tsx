'use client'

import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Plus, TrendingUp } from 'lucide-react'
import { fetchPaymentList } from '@/lib/api/payment'
import { Button } from '@/components/ui/Button'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { formatCurrency, formatDate } from '@/lib/format'
import { PaymentStatusBadge } from '@/components/payment/PaymentStatusBadge'
import { VerificationBadge } from '@/components/payment/VerificationBadge'
import type { InvoiceDetail } from '@/types/invoice'

interface InvoicePaymentsPanelProps {
  invoice: InvoiceDetail
}

export function InvoicePaymentsPanel({ invoice }: InvoicePaymentsPanelProps) {
  const router = useRouter()
  const perms = usePaymentPermissions()

  const { data: result, isLoading } = useQuery({
    queryKey: ['payment-list', invoice.id],
    queryFn: () => fetchPaymentList(invoice.id, { invoiceNumber: invoice.invoiceNumber, currency: invoice.currency, status: invoice.status }),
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
        {perms.canCreate && invoice.status !== 'PAID' && (
        <Button
          data-nav
          size="sm"
          variant="secondary"
          icon={<Plus size={12} />}
          onClick={() => router.push(`/dashboard/payment/new?invoiceId=${invoice.id}`)}
        >
          Record Payment
        </Button>
        )}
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
            <dd className="text-[12px] font-semibold text-[#18273a] mt-1 capitalize">{{ PAID: 'Paid', PARTIAL: 'Partial' }[summary.status as string] ?? 'Unpaid'}</dd>
          </div>
        </div>

        {/* Payment history table */}
        {isLoading ? (
          <div className="py-8 text-center"><LoadingSkeleton /></div>
        ) : (result?.data.length ?? 0) === 0 ? (
          <div className="text-center py-8 text-[#7a8fa3]">No payments recorded yet</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-[12px]">
              <thead>
                <tr className="text-left text-[10px] uppercase tracking-wider text-[#7a8fa3]">
                  <th className="py-2 pr-3 font-semibold">Receipt</th>
                  <th className="py-2 pr-3 font-semibold">Date</th>
                  <th className="py-2 pr-3 font-semibold text-right">Amount</th>
                  <th className="py-2 pr-3 font-semibold">Status</th>
                  <th className="py-2 font-semibold">Verification</th>
                </tr>
              </thead>
              <tbody>
                {result!.data.map((p) => (
                  <tr key={p.id} className="border-t border-[#edf1f5] cursor-pointer hover:bg-[#f7f9fb]"
                      onClick={() => router.push(`/dashboard/payment/${p.id}`)}>
                    <td className="py-2 pr-3 text-[#123d6b]">{p.docNumber}</td>
                    <td className="py-2 pr-3">{p.createdAt ? formatDate(p.createdAt) : '—'}</td>
                    <td className="py-2 pr-3 text-right font-medium">{formatCurrency(p.paidAmount, invoice.currency)}</td>
                    <td className="py-2 pr-3">
                      <PaymentStatusBadge status={p.paymentStatus} />
                      {p.pendingApproval && (
                        <span className="ml-1.5 inline-flex px-2 py-0.5 rounded text-[11px] font-medium border bg-[#fdf7ed] text-[#7a5000] border-[#f0cd7a]">
                          {p.pendingApproval.action === 'INCOMING_REFUND' ? 'Refund' : 'Deletion'} pending approval
                        </span>
                      )}
                    </td>
                    <td className="py-2"><VerificationBadge status={p.verificationStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  )
}
