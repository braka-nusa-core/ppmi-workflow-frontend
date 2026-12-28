'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { fetchVerificationQueue } from '@/lib/api/finance'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { money } from '@/lib/financeMonitor'
import { formatDate } from '@/lib/format'
import { APPROVAL_ACTION_LABEL } from '@/lib/paymentApprovalRules'
import { ROUTES } from '@/config/routes'
import type { ReactNode } from 'react'

function Section({ title, count, shown, limit, action, children }: { title: string; count: number; shown: number; limit: number; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="card mb-4">
      <div className="card-header flex items-center justify-between">
        <h3 className="text-[13px] font-semibold text-[#18273a]">{title} ({count})</h3>
        {action}
      </div>
      <div className="card-body">
        {count === 0 ? <p className="text-[12px] text-[#7a8fa3]">Nothing is waiting.</p> : children}
        {count > shown && <p className="text-[11px] text-[#7a5000] mt-2">Showing the oldest {limit} of {count}.</p>}
      </div>
    </section>
  )
}

/** GET /finance/verification-queue — what waits for Direktur, oldest first. */
export function VerificationQueueClient() {
  const { canRead, userId } = usePaymentPermissions()
  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['finance-verification-queue'], queryFn: fetchVerificationQueue, enabled: canRead, refetchOnMount: 'always' })

  return (
    <div className="page-container">
      <PageHeader title="Verification Queue" description="Payments to verify, refund/delete requests and vouchers waiting for approval, oldest first" breadcrumbs={[{ label: 'Finance' }, { label: 'Verification' }]} />
      {!canRead ? (
        <p role="alert" className="text-[13px] text-[#8c1f1f]">You do not have permission to view finance data (payment:read).</p>
      ) : isLoading ? <LoadingSkeleton />
        : isError ? <ErrorState message="Failed to load the verification queue" description={apiErrorMessage(error, 'Please try again.')} onRetry={() => refetch()} />
        : (
          <>
            <Section title="Incoming payments to verify" count={data!.counts.incomingPayments} shown={data!.incomingPayments.length} limit={data!.limit}>
              <ul className="divide-y divide-[#edf1f5] text-[12px]">
                {data!.incomingPayments.map((p) => (
                  <li key={p.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/dashboard/payment/${p.id}`} className="text-[#123d6b] hover:underline">{p.receiptNumber ?? 'Payment'} · {p.invoiceNumber}</Link>
                    {!!userId && p.recordedById === userId && <span className="text-[11px] text-[#7a5000]">Recorded by you</span>}
                    {p.proofOfPaymentUrl
                      ? <a href={p.proofOfPaymentUrl} target="_blank" rel="noopener noreferrer" className="text-[11px] text-[#123d6b] hover:underline">View proof</a>
                      : <span className="text-[11px] text-[#7a8fa3]">No proof</span>}
                    <span className="text-[#7a8fa3]">{p.billToName ?? '—'} · {p.paymentDate ? formatDate(p.paymentDate) : '—'}</span>
                    <span className="tabular-nums font-medium">{money(p.amount, p.currency)}</span>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Refund / delete requests" count={data!.counts.approvalRequests} shown={data!.approvalRequests.length} limit={data!.limit}
              action={<Link href={ROUTES.paymentApproval.list} className="text-[11px] font-medium text-[#123d6b] hover:underline">Open approvals</Link>}>
              <ul className="divide-y divide-[#edf1f5] text-[12px]">
                {data!.approvalRequests.map((r) => {
                  const inc = r.incomingPayment
                  const out = r.outgoingInstallment
                  const amount = inc ? money(inc.amount, inc.currency ?? 'IDR') : out ? money(out.amount, out.currency) : '—'
                  const target = inc ? `${inc.receiptNumber ?? 'Payment'} · ${inc.invoice.invoiceNumber}` : out ? `${out.insuranceCompanyName} · installment ${out.installmentOrder ?? '—'}` : '—'
                  return (
                    <li key={r.id} className="py-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-medium">
                          {APPROVAL_ACTION_LABEL[r.action]} — {inc ? <Link href={`/dashboard/invoice/${inc.invoiceId}`} className="text-[#123d6b] hover:underline">{target}</Link> : target}
                        </span>
                        <span className="tabular-nums">{amount}</span>
                      </div>
                      <p className="text-[11px] text-[#7a8fa3] whitespace-pre-wrap">{formatDate(r.createdAt)} · {r.reason}</p>
                    </li>
                  )
                })}
              </ul>
            </Section>

            <Section title="Vouchers waiting for approval" count={data!.counts.vouchers} shown={data!.vouchers.length} limit={data!.limit}
              action={<Link href={ROUTES.voucher.list} className="text-[11px] font-medium text-[#123d6b] hover:underline">Open vouchers</Link>}>
              <ul className="divide-y divide-[#edf1f5] text-[12px]">
                {data!.vouchers.map((v) => (
                  <li key={v.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                    <Link href={`/dashboard/voucher/${v.id}`} className="text-[#123d6b] hover:underline font-mono">{v.voucherNumber}</Link>
                    <span className="text-[#7a8fa3]">{v.payee ?? v.description ?? '—'}</span>
                    <span className="tabular-nums font-medium">{money(v.amount, v.currency)}</span>
                  </li>
                ))}
              </ul>
            </Section>
          </>
        )}
    </div>
  )
}
