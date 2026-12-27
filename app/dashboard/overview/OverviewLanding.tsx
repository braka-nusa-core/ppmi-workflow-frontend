'use client'

// Overview built from existing list endpoints (the backend has no /overview route). Every block is shown
// only when the user has the matching permission, and nothing is calculated from sample data.
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAuth } from '@/context/AuthContext'
import { fetchQuotations } from '@/lib/api/quotations'
import { fetchPolicyList } from '@/lib/api/policy'
import { fetchRfiList } from '@/lib/api/rfi'
import { fetchDuePayments, fetchVerificationQueue } from '@/lib/api/finance'
import { isTechnicalUnitOwner } from '@/lib/quotationEditability'
import { dueItemHref, dueItemLabel, money } from '@/lib/financeMonitor'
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
  const panel = 'card px-4 py-3'
  const heading = 'text-[13px] font-semibold text-[#18273a] mb-2'

  return (
    <div className="page-container">
      <PageHeader title={user?.name ? `Welcome, ${user.name}` : 'Welcome'} description={today} breadcrumbs={[{ label: 'Overview' }]} />

      {tasks.length > 0 && (
        <section aria-label="Needs attention" className="mb-5">
          <h2 className={heading}>Needs attention</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
            {tasks.map((t) => (
              <Link key={t.label} href={t.href} className={`${panel} block hover:border-[#93c4e5] ${t.count ? 'border-l-4 border-l-[#123d6b]' : ''}`}>
                <span className={`block text-[24px] font-semibold tabular-nums ${t.count ? 'text-[#123d6b]' : 'text-[#9aa3ad]'}`}>
                  {t.failed ? '—' : t.count ?? '…'}
                </span>
                <span className="block text-[12px] text-[#3a5068]">{t.label}</span>
                {t.failed && <span className="block text-[11px] text-[#8c1f1f]">Could not load</span>}
              </Link>
            ))}
          </div>
        </section>
      )}

      {seesQuotations && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-5">
          <section className={panel}>
            <h2 className={heading}>Quotations by stage</h2>
            {quotations.isError ? <p role="alert" className="text-[12px] text-[#8c1f1f]">Could not load quotations.</p> : STAGES.map((s) => {
              const n = count(s.status)
              return (
                <div key={s.status} className="py-1.5 text-[12px]">
                  <div className="flex justify-between"><span>{s.label}</span><span className="tabular-nums font-medium">{n}</span></div>
                  <div className="h-1.5 rounded bg-[#edf1f5] mt-1">
                    <div className="h-1.5 rounded bg-[#123d6b]" style={{ width: `${all.length ? (n / all.length) * 100 : 0}%` }} />
                  </div>
                </div>
              )
            })}
          </section>

          <section className={`${panel} xl:col-span-2`}>
            <h2 className={heading}>Latest quotations</h2>
            {quotations.isSuccess && all.length === 0 && <p className="text-[12px] text-[#7a8fa3]">No quotation yet.</p>}
            {all.slice(0, 7).map((q) => {
              const stage = STAGES.find((s) => s.status === q.status)
              return (
                <Link key={q.id} href={ROUTES.quotations.detail(q.id)} className="flex flex-wrap justify-between gap-2 py-2 border-b border-[#f0f4f7] last:border-0 hover:bg-[#f7f9fb] text-[12px]">
                  <span><span className="font-medium text-[#18273a]">{q.quotationNumber}</span> <span className="text-[#7a8fa3]">{q.client?.name}</span></span>
                  <span className="text-[#3a5068]">{stage?.label ?? q.status}{stage && stage.next !== 'Done' ? `. Next: ${stage.next.toLowerCase()}` : ''}</span>
                </Link>
              )
            })}
          </section>
        </div>
      )}

      {seesFinance && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {([['Overdue payments', overdue, ROUTES.finance.overdue, 'Nothing is overdue.'], ['Coming due', upcoming, ROUTES.finance.monitor, 'Nothing is coming due.']] as const).map(([title, q, href, empty]) => (
            <section key={title} className={panel}>
              <div className="flex justify-between items-baseline">
                <h2 className={heading}>{title}</h2>
                <Link href={href} className="text-[11px] underline text-[#123d6b]">See all</Link>
              </div>
              {q.isLoading && <p role="status" className="text-[12px] text-[#7a8fa3]">Loading…</p>}
              {q.isError && <p role="alert" className="text-[12px] text-[#8c1f1f]">Could not load payments.</p>}
              {q.data && q.data.items.length === 0 && <p className="text-[12px] text-[#7a8fa3]">{empty}</p>}
              {q.data?.items.map((i) => {
                const link = dueItemHref(i)
                return (
                  <div key={`${i.sourceType}-${i.sourceId}`} className="flex justify-between gap-3 py-2 border-b border-[#f0f4f7] last:border-0 text-[12px]">
                    <span className="min-w-0">
                      {link ? <Link href={link} className="text-[#123d6b] hover:underline">{dueItemLabel(i)}</Link> : dueItemLabel(i)}
                      <span className="block text-[11px] text-[#7a8fa3]">{i.counterparty ?? ''} {formatDate(i.dueDate)}</span>
                    </span>
                    <span className="tabular-nums font-medium whitespace-nowrap">{money(i.outstanding, i.currency)}</span>
                  </div>
                )
              })}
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
