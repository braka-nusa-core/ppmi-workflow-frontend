'use client'

// Overview built from existing list endpoints (the backend has no /overview route). Every block is shown
// only when the user has the matching permission, and nothing is calculated from sample data.
import Link from 'next/link'
import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronRight, RefreshCw } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Badge } from '@/components/ui/Badge'
import { useAuth } from '@/context/AuthContext'
import { fetchQuotations } from '@/lib/api/quotations'
import { fetchPolicyList } from '@/lib/api/policy'
import { fetchRfiList } from '@/lib/api/rfi'
import { fetchDuePayments, fetchVerificationQueue } from '@/lib/api/finance'
import { isTechnicalUnitOwner } from '@/lib/quotationEditability'
import { dueItemHref, dueItemLabel, money } from '@/lib/financeMonitor'
import { QUOTATION_STATUS_BADGE_VARIANT } from '@/lib/quotationStatus'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import type { QuotationStatus } from '@/types/quotation'

const STAGES: { status: QuotationStatus; label: string; next: string }[] = [
  { status: 'DRAFT',              label: 'Draft',             next: 'Complete and submit' },
  { status: 'REVISION',           label: 'Revision',          next: 'Revise and resubmit' },
  { status: 'WAITING_APPROVAL',   label: 'Waiting approval',  next: 'Supervisor to approve' },
  { status: 'APPROVED',           label: 'Approved',          next: 'Send to insurance' },
  { status: 'SENT_TO_INSURANCE',  label: 'At insurer',        next: 'Record insurer review' },
  { status: 'INSURANCE_APPROVED', label: 'Insurer approved',  next: 'Issue policy' },
  { status: 'POLICY_ISSUED',      label: 'Policy issued',     next: 'Done' },
]

interface Task { label: string; count: number | undefined; href: string; failed: boolean }

export function OverviewLanding() {
  const { user, can } = useAuth()
  const queryClient = useQueryClient()
  const refreshing = useIsFetching({ queryKey: ['overview'] }) > 0
  const seesQuotations = can('quotation', 'read')
  const seesFinance = can('payment', 'read')
  const approvesQs = can('quotation', 'approve')
  const approvesMoney = can('payment', 'approve')
  const worksPolicy = can('policy', 'create')
  const worksInvoice = can('invoice', 'create')

  const quotations = useQuery({ queryKey: ['overview', 'quotations'], queryFn: fetchQuotations, enabled: seesQuotations })
  const placementOpen = useQuery({ queryKey: ['overview', 'policy-issued'], queryFn: () => fetchPolicyList({ status: 'POLICY_ISSUED', pageSize: 1 }), enabled: worksPolicy })
  const rfiReturned = useQuery({ queryKey: ['overview', 'rfi-returned'], queryFn: () => fetchRfiList({ status: 'RETURNED_TO_TECHNICAL', limit: 1 }), enabled: worksPolicy })
  const rfiSubmitted = useQuery({ queryKey: ['overview', 'rfi-submitted'], queryFn: () => fetchRfiList({ status: 'RFI_SUBMITTED', limit: 1 }), enabled: worksInvoice })
  const rfiReady = useQuery({ queryKey: ['overview', 'rfi-ready'], queryFn: () => fetchRfiList({ status: 'READY_FOR_INVOICE', limit: 1 }), enabled: worksInvoice })
  const queue = useQuery({ queryKey: ['overview', 'queue'], queryFn: fetchVerificationQueue, enabled: approvesMoney })
  const overdue = useQuery({ queryKey: ['overview', 'overdue'], queryFn: () => fetchDuePayments({ status: 'OVERDUE', limit: 5 }), enabled: seesFinance })
  const upcoming = useQuery({ queryKey: ['overview', 'upcoming'], queryFn: () => fetchDuePayments({ status: 'UPCOMING', limit: 5 }), enabled: seesFinance })

  const all = quotations.data ?? []
  const count = (status: QuotationStatus) => all.filter((q) => q.status === status).length
  const mine = all.filter((q) => isTechnicalUnitOwner(q, user))
  const mineCount = (...statuses: QuotationStatus[]) => (quotations.data ? mine.filter((q) => statuses.includes(q.status)).length : undefined)

  const tasks: Task[] = []
  const add = (label: string, value: number | undefined, href: string, failed: boolean) => tasks.push({ label, count: value, href, failed })
  if (approvesQs) add('Quotations to approve', quotations.data ? count('WAITING_APPROVAL') : undefined, ROUTES.quotations.list, quotations.isError)
  if (worksPolicy) {
    add('Draft or revision quotations', mineCount('DRAFT', 'REVISION'), ROUTES.quotations.list, quotations.isError)
    add('Ready to send to insurer', mineCount('APPROVED'), ROUTES.quotations.list, quotations.isError)
    add('Ready for policy', mineCount('INSURANCE_APPROVED'), ROUTES.policy.new, quotations.isError)
    add('Placement not completed', placementOpen.data?.pagination.total, ROUTES.policy.list, placementOpen.isError)
    add('RFI returned by Finance', rfiReturned.data?.pagination.total, ROUTES.rfi.list, rfiReturned.isError)
  }
  if (worksInvoice) {
    add('RFI to review', rfiSubmitted.data?.pagination.total, ROUTES.rfi.list, rfiSubmitted.isError)
    add('Ready to invoice', rfiReady.data?.pagination.total, ROUTES.invoice.new, rfiReady.isError)
  }
  if (approvesMoney) {
    add('Payments to verify', queue.data?.counts.incomingPayments, ROUTES.finance.verification, queue.isError)
    add('Vouchers to approve', queue.data?.counts.vouchers, ROUTES.finance.verification, queue.isError)
    add('Refund or delete requests', queue.data?.counts.approvalRequests, ROUTES.paymentApproval.list, queue.isError)
  }

  const today = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const heading = 'text-[14px] font-semibold text-[#18273a]'
  const focus = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1e5f9e]'
  const row = cn('hover:bg-[#f7f9fb] transition-colors duration-100', focus)

  // Tasks with work (or still loading / failed) get a card; finished ones are listed quietly below
  const open = tasks.filter((t) => t.failed || t.count !== 0)
  const clear = tasks.filter((t) => !t.failed && t.count === 0)

  const duePanels = [
    { title: 'Overdue payments', q: overdue, href: ROUTES.finance.overdue, empty: 'Nothing is overdue.', tone: 'text-[#8c1f1f]' },
    { title: 'Coming due', q: upcoming, href: ROUTES.finance.monitor, empty: 'Nothing is coming due.', tone: 'text-[#7a5000]' },
  ]

  return (
    <div className="page-container">
      <PageHeader title={user?.name ? `Welcome, ${user.name}` : 'Welcome'} description={today} breadcrumbs={[{ label: 'Overview' }]} />

      <div className="flex justify-end mb-3">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          disabled={refreshing}
          onClick={() => { void queryClient.invalidateQueries({ queryKey: ['overview'] }) }}
        >
          <RefreshCw size={13} className={cn(refreshing && 'animate-spin motion-reduce:animate-none')} />
          Refresh
        </button>
      </div>

      {tasks.length > 0 && (
        <section aria-label="Needs your attention" className="mb-6">
          <h2 className={cn(heading, 'mb-2')}>Needs your attention</h2>
          {open.length === 0 ? (
            <p className="card px-5 py-4 text-[13px] text-[#1a5c38]">You are all caught up.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
              {open.map((t) => (
                <Link key={t.label} href={t.href} className={cn('card flex items-center gap-3 px-4 py-3.5 border-l-[3px] border-l-[#123d6b]', row)}>
                  <span className="min-w-[32px] text-[24px] font-semibold tabular-nums text-[#123d6b]">
                    {t.failed ? '—' : t.count ?? '…'}
                  </span>
                  <span className="flex-1 min-w-0 text-[13px] font-medium text-[#18273a] leading-snug">
                    {t.label}
                    {t.failed && <span className="block text-[12px] font-normal text-[#8c1f1f]">Could not load</span>}
                  </span>
                  <ChevronRight size={16} className="text-[#7a8fa3] flex-shrink-0" />
                </Link>
              ))}
            </div>
          )}
          {clear.length > 0 && (
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#7a8fa3]">
              <span>Nothing pending in:</span>
              {clear.map((t) => (
                <Link key={t.label} href={t.href} className={cn('underline decoration-[#d5e3ef] hover:text-[#123d6b]', focus)}>{t.label}</Link>
              ))}
            </p>
          )}
        </section>
      )}

      {seesQuotations && (
        <>
          <section className="card overflow-hidden mb-5">
            <div className="card-header gap-3">
              <h2 className={heading}>Quotation pipeline</h2>
              {quotations.isSuccess && <span className="text-[12px] text-[#7a8fa3] tabular-nums">{all.length} in total</span>}
            </div>
            {quotations.isError ? (
              <p role="alert" className="px-5 py-4 text-[13px] text-[#8c1f1f]">Could not load quotations.</p>
            ) : (
              <ul className="grid grid-cols-2 md:grid-cols-4 2xl:grid-cols-7 gap-1 p-3">
                {STAGES.map((s) => {
                  const n = count(s.status)
                  return (
                    <li key={s.status}>
                      <Link href={ROUTES.quotations.list} className={cn('block h-full rounded-md px-2 py-2', row)}>
                        <span className={cn('block text-[20px] font-semibold tabular-nums', n ? 'text-[#18273a]' : 'text-[#9aa3ad]')}>
                          {quotations.data ? n : '…'}
                        </span>
                        <span className="block text-[12px] text-[#3a5068] leading-snug">{s.label}</span>
                        {/* Share of all quotations in this stage */}
                        <span className="block h-1 mt-2 rounded-full bg-[#edf1f5]" aria-hidden="true">
                          <span className="block h-1 rounded-full bg-[#123d6b]" style={{ width: `${all.length ? (n / all.length) * 100 : 0}%` }} />
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="card overflow-hidden mb-5">
            <div className="card-header gap-3">
              <h2 className={heading}>Latest quotations</h2>
              <Link href={ROUTES.quotations.list} className={cn('text-[12px] font-medium text-[#123d6b] hover:underline', focus)}>View all</Link>
            </div>
            {quotations.isLoading && <p role="status" className="px-5 py-4 text-[13px] text-[#7a8fa3]">Loading…</p>}
            {quotations.isError && <p role="alert" className="px-5 py-4 text-[13px] text-[#8c1f1f]">Could not load quotations.</p>}
            {quotations.isSuccess && all.length === 0 && <p className="px-5 py-4 text-[13px] text-[#7a8fa3]">No quotation yet.</p>}
            <div className="divide-y divide-[#f0f4f7]">
              {all.slice(0, 7).map((q) => {
                const stage = STAGES.find((s) => s.status === q.status)
                return (
                  <Link key={q.id} href={ROUTES.quotations.detail(q.id)} className={cn('grid gap-1 md:gap-4 md:grid-cols-[minmax(0,1.6fr)_160px_minmax(0,1fr)] items-center px-5 py-3', row)}>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-[#18273a]">{q.quotationNumber}</span>
                      <span className="block text-[12px] text-[#7a8fa3] truncate">{q.client?.name ?? '—'}</span>
                    </span>
                    <span><Badge variant={QUOTATION_STATUS_BADGE_VARIANT[q.status]} dot>{stage?.label ?? q.status}</Badge></span>
                    <span className="text-[12px] text-[#3a5068]">{stage && stage.next !== 'Done' ? `Next: ${stage.next}` : ''}</span>
                  </Link>
                )
              })}
            </div>
          </section>
        </>
      )}

      {seesFinance && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 items-start">
          {duePanels.map(({ title, q, href, empty, tone }) => (
            <section key={title} className="card overflow-hidden">
              <div className="card-header gap-3">
                <h2 className={heading}>{title}</h2>
                <Link href={href} className={cn('text-[12px] font-medium text-[#123d6b] hover:underline', focus)}>See all</Link>
              </div>
              {q.isLoading && <p role="status" className="px-5 py-4 text-[13px] text-[#7a8fa3]">Loading…</p>}
              {q.isError && <p role="alert" className="px-5 py-4 text-[13px] text-[#8c1f1f]">Could not load payments.</p>}
              {q.data && q.data.items.length === 0 && <p className="px-5 py-4 text-[13px] text-[#7a8fa3]">{empty}</p>}
              <div className="divide-y divide-[#f0f4f7]">
                {q.data?.items.map((i) => {
                  const link = dueItemHref(i)
                  return (
                    <div key={`${i.sourceType}-${i.sourceId}`} className="flex justify-between gap-3 px-5 py-3">
                      <span className="min-w-0 text-[13px] font-medium">
                        {link ? <Link href={link} className={cn('text-[#123d6b] hover:underline', focus)}>{dueItemLabel(i)}</Link> : dueItemLabel(i)}
                        <span className="block text-[12px] font-normal text-[#7a8fa3] truncate">{i.counterparty ?? ''}</span>
                      </span>
                      <span className="text-right whitespace-nowrap">
                        <span className="block text-[13px] font-semibold tabular-nums text-[#18273a]">{money(i.outstanding, i.currency)}</span>
                        <span className={cn('block text-[12px]', tone)}>{formatDate(i.dueDate)}</span>
                      </span>
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {!seesQuotations && !seesFinance && tasks.length === 0 && (
        <p className="text-[13px] text-[#7a8fa3]">There is nothing to summarise for your access. Use the menu to open your work.</p>
      )}
    </div>
  )
}