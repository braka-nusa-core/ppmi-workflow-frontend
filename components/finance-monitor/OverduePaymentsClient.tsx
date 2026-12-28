'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { fetchDuePayments } from '@/lib/api/finance'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { money, KIND_LABEL } from '@/lib/financeMonitor'
import { DUE_KINDS, type DueKind } from '@/types/finance'
import { DueTable, Pager } from './DueTable'

const LIMIT = 25

/** GET /finance/due-payments?status=OVERDUE — everything unpaid whose due date has passed (Jakarta calendar). */
export function OverduePaymentsClient() {
  const { canRead } = usePaymentPermissions()
  const [kind, setKind] = useState<DueKind | ''>('')
  const [currency, setCurrency] = useState('')
  const [page, setPage] = useState(1)
  const filters = { status: 'OVERDUE' as const, kind: kind || undefined, currency: currency || undefined, page, limit: LIMIT }

  const { data, isLoading, isError, error, refetch } = useQuery({ queryKey: ['finance-due', filters], queryFn: () => fetchDuePayments(filters), enabled: canRead, refetchOnMount: 'always' })
  // Rows can disappear after a payment; do not stay on a page that no longer exists.
  useEffect(() => { if (data && data.items.length === 0 && data.total > 0 && page > 1) setPage(1) }, [data, page])

  return (
    <div className="page-container">
      <PageHeader title="Overdue Payments" description="Unpaid obligations past their due date" breadcrumbs={[{ label: 'Finance' }, { label: 'Overdue' }]} />
      {!canRead ? (
        <p role="alert" className="text-[13px] text-[#8c1f1f]">You do not have permission to view finance data (payment:read).</p>
      ) : (
        <>
          <div className="flex flex-wrap items-end gap-3 mb-4">
            <div>
              <label htmlFor="due-kind" className="block text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">Type</label>
              <select id="due-kind" value={kind} onChange={(e) => { setKind(e.target.value as DueKind | ''); setPage(1) }} className="rounded border border-[#d5e3ef] px-2 py-1.5 text-[12px]">
                <option value="">All</option>
                {DUE_KINDS.map((k) => <option key={k} value={k}>{KIND_LABEL[k]}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="due-currency" className="block text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">Currency</label>
              <select id="due-currency" value={currency} onChange={(e) => { setCurrency(e.target.value); setPage(1) }} className="rounded border border-[#d5e3ef] px-2 py-1.5 text-[12px]">
                <option value="">All</option><option value="IDR">IDR</option><option value="USD">USD</option>
              </select>
            </div>
          </div>

          {isLoading ? <LoadingSkeleton />
            : isError ? <ErrorState message="Failed to load overdue payments" description={apiErrorMessage(error, 'Please try again.')} onRetry={() => refetch()} />
            : (
              <>
                <div className="flex flex-wrap gap-3 mb-4" aria-label="Overdue totals">
                  {Object.entries(data!.totals).map(([cur, t]) => (
                    <div key={cur} className="card card-body min-w-[200px]">
                      <p className="text-[11px] font-medium text-[#7a8fa3]">Overdue · {cur}</p>
                      <p className="text-[18px] font-semibold text-[#8c1f1f] tabular-nums">{money(t.overdue, cur)}</p>
                      <p className="text-[11px] text-[#9aa3ad]">{t.count} payment{t.count === 1 ? '' : 's'}</p>
                    </div>
                  ))}
                </div>
                {data!.items.length === 0
                  ? <p className="text-[13px] text-[#7a8fa3] py-10 text-center">No overdue payments{data!.today ? ` as of ${data!.today}` : ''}.</p>
                  : (<div className="card card-body"><DueTable items={data!.items} /><Pager page={data!.page} limit={data!.limit} total={data!.total} onPage={setPage} /></div>)}
              </>
            )}
        </>
      )}
    </div>
  )
}
