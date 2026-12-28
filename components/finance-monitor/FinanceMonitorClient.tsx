'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { fetchDuePayments, fetchPaymentReport } from '@/lib/api/finance'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { currencyRows, defaultReportRange, money, validateReportRange } from '@/lib/financeMonitor'
import { formatDate } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import type { CurrencyTotals, ReportGroupBy } from '@/types/finance'
import { DueTable } from './DueTable'

function Kpi({ label, value, sub, tone, href }: { label: string; value: string; sub?: string; tone?: 'danger' | 'warning'; href?: string }) {
  const body = (
    <>
      <p className="text-[11px] font-medium text-[#7a8fa3] leading-tight">{label}</p>
      <p className={`text-[20px] font-semibold leading-none mt-1.5 tabular-nums ${tone === 'danger' ? 'text-[#8c1f1f]' : tone === 'warning' ? 'text-[#7a5000]' : 'text-[#18273a]'}`}>{value}</p>
      {sub && <p className="text-[11px] text-[#9aa3ad] mt-1.5">{sub}</p>}
    </>
  )
  return href ? <Link href={href} className="card card-body block min-w-0 hover:border-[#b5cede]">{body}</Link> : <div className="card card-body block min-w-0">{body}</div>
}

function Cell({ t }: { t: CurrencyTotals }) {
  const rows = currencyRows(t)
  if (rows.length === 0) return <span className="text-[#9aa3ad]">—</span>
  return <>{rows.map((r) => <div key={r.currency} className="tabular-nums">{money(r.total, r.currency)} <span className="text-[10px] text-[#9aa3ad]">({r.count})</span></div>)}</>
}

/** Payment Monitor: due-payments totals + upcoming list + payment report. Every figure is what the backend returned. */
export function FinanceMonitorClient() {
  const { canRead } = usePaymentPermissions()
  const initial = defaultReportRange()
  const [range, setRange] = useState(initial)
  const [groupBy, setGroupBy] = useState<ReportGroupBy>('week')
  const rangeProblem = validateReportRange(range.from, range.to)

  const totalsQ = useQuery({ queryKey: ['finance-due-totals'], queryFn: () => fetchDuePayments({ status: 'ALL', limit: 1 }), enabled: canRead, refetchOnMount: 'always' })
  const upcomingQ = useQuery({ queryKey: ['finance-due-upcoming'], queryFn: () => fetchDuePayments({ status: 'UPCOMING', limit: 10 }), enabled: canRead, refetchOnMount: 'always' })
  const reportQ = useQuery({
    queryKey: ['finance-report', range.from, range.to, groupBy],
    queryFn: () => fetchPaymentReport({ from: range.from, to: range.to, groupBy }),
    enabled: canRead && !rangeProblem,
    refetchOnMount: 'always',
  })

  return (
    <div className="page-container">
      <PageHeader title="Payment Monitor" description="Open obligations, upcoming due dates and payments made" breadcrumbs={[{ label: 'Finance' }, { label: 'Payment Monitor' }]} />
      {!canRead ? (
        <p role="alert" className="text-[13px] text-[#8c1f1f]">You do not have permission to view finance data (payment:read).</p>
      ) : (
        <>
          <section aria-label="Open obligations" className="mb-4">
            {totalsQ.isLoading ? <LoadingSkeleton />
              : totalsQ.isError ? <ErrorState message="Failed to load totals" description={apiErrorMessage(totalsQ.error, 'Please try again.')} onRetry={() => totalsQ.refetch()} />
              : Object.keys(totalsQ.data!.totals).length === 0 ? <p className="text-[13px] text-[#7a8fa3]">No open obligations.</p>
              : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                  {Object.entries(totalsQ.data!.totals).flatMap(([cur, t]) => [
                    <Kpi key={`${cur}-o`} label={`Outstanding · ${cur}`} value={money(t.outstanding, cur)} sub={`${t.count} open payment${t.count === 1 ? '' : 's'}`} tone="warning" />,
                    <Kpi key={`${cur}-d`} label={`Overdue · ${cur}`} value={money(t.overdue, cur)} tone={Number(t.overdue) > 0 ? 'danger' : undefined} href={ROUTES.finance.overdue} />,
                  ])}
                </div>
              )}
          </section>

          <p className="text-[11px] text-[#7a8fa3] mb-4">Totals cover items with a due date only. Invoices or vouchers without one are not included.</p>

          <section className="card mb-4">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#18273a]">Upcoming due dates</h3>
              <Link href={ROUTES.finance.overdue} className="text-[11px] font-medium text-[#123d6b] hover:underline">Overdue payments</Link>
            </div>
            <div className="card-body">
              {upcomingQ.isLoading ? <LoadingSkeleton />
                : upcomingQ.isError ? <ErrorState message="Failed to load upcoming payments" description={apiErrorMessage(upcomingQ.error, 'Please try again.')} onRetry={() => upcomingQ.refetch()} />
                : upcomingQ.data!.items.length === 0 ? <p className="text-[12px] text-[#7a8fa3]">Nothing is due from today onward.</p>
                : (<>
                    <DueTable items={upcomingQ.data!.items} today={upcomingQ.data!.today} />
                    {upcomingQ.data!.total > upcomingQ.data!.items.length && <p className="text-[11px] text-[#7a8fa3] mt-2">Showing the next {upcomingQ.data!.items.length} of {upcomingQ.data!.total}.</p>}
                  </>)}
            </div>
          </section>

          <section className="card">
            <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Payments made</h3></div>
            <div className="card-body">
              <div className="flex flex-wrap items-end gap-3 mb-3">
                <div><label htmlFor="rep-from" className="block text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">From</label>
                  <input id="rep-from" type="date" value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} className="rounded border border-[#d5e3ef] px-2 py-1.5 text-[12px]" /></div>
                <div><label htmlFor="rep-to" className="block text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">To</label>
                  <input id="rep-to" type="date" value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} className="rounded border border-[#d5e3ef] px-2 py-1.5 text-[12px]" /></div>
                <div><label htmlFor="rep-group" className="block text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">Group by</label>
                  <select id="rep-group" value={groupBy} onChange={(e) => setGroupBy(e.target.value as ReportGroupBy)} className="rounded border border-[#d5e3ef] px-2 py-1.5 text-[12px]">
                    <option value="week">Week</option><option value="month">Month</option></select></div>
              </div>
              {rangeProblem ? <p role="alert" className="text-[12px] text-[#8c1f1f]">{rangeProblem}</p>
                : reportQ.isLoading ? <LoadingSkeleton />
                : reportQ.isError ? <ErrorState message="Failed to load the payment report" description={apiErrorMessage(reportQ.error, 'Please try again.')} onRetry={() => reportQ.refetch()} />
                : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-[12px]">
                      <thead>
                        <tr className="text-left text-[10px] uppercase tracking-wider text-[#7a8fa3]">
                          <th className="py-2 pr-3 font-semibold">Period</th>
                          <th className="py-2 pr-3 font-semibold text-right">Received from insured</th>
                          <th className="py-2 pr-3 font-semibold text-right">Paid to insurers</th>
                          <th className="py-2 font-semibold text-right">Office payments</th>
                        </tr>
                      </thead>
                      <tbody>
                        {reportQ.data!.periods.map((p) => (
                          <tr key={p.periodStart} className="border-t border-[#edf1f5] align-top">
                            <td className="py-2 pr-3 whitespace-nowrap">{formatDate(p.periodStart)} – {formatDate(p.periodEnd)}</td>
                            <td className="py-2 pr-3 text-right"><Cell t={p.incoming} /></td>
                            <td className="py-2 pr-3 text-right"><Cell t={p.outgoing} /></td>
                            <td className="py-2 text-right"><Cell t={p.general} /></td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="border-t-2 border-[#d5e3ef] font-semibold align-top">
                          <td className="py-2 pr-3">Total</td>
                          <td className="py-2 pr-3 text-right"><Cell t={reportQ.data!.totals.incoming} /></td>
                          <td className="py-2 pr-3 text-right"><Cell t={reportQ.data!.totals.outgoing} /></td>
                          <td className="py-2 text-right"><Cell t={reportQ.data!.totals.general} /></td>
                        </tr>
                      </tfoot>
                    </table>
                    <p className="text-[11px] text-[#7a8fa3] mt-2">Counted by payment date ({reportQ.data!.timezone}); amounts per currency, with the number of payments in brackets.</p>
                  </div>
                )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
