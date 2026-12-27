// FILE: components/overview/OverviewSections.tsx
// Presentational blocks for the Overview page. No data fetching here.
import Link from 'next/link'
import type { ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { formatCurrency, formatNumber, formatRelativeTime } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import { QUOTATION_STATUS_LABELS } from '@/lib/quotationStatus'
import { QUOTATION_STATUS_ORDER, type QuotationOverview } from '@/lib/adapters/quotationOverview'
import { Skeleton } from '@/components/feedback/LoadingSkeleton'
import { DataSourceBadge } from '@/components/demo/DataSourceBadge'
import type { DemoOverview } from '@/lib/demo/overviewDemoData'
import type { QuotationStatus } from '@/types/quotation'

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1e5f9e]'
const rowLink = cn('hover:bg-[#f7f9fb] transition-colors duration-100', focusRing)

const STATUS_COLOR: Record<QuotationStatus, string> = {
  DRAFT: '#7a8fa3', WAITING_APPROVAL: '#e0a020', APPROVED: '#3d9a68',
  SENT_TO_INSURANCE: '#2d77ba', REVISION: '#8c1f1f',
  INSURANCE_APPROVED: '#1a5c38', POLICY_ISSUED: '#123d6b',
}

export function Panel({ title, source, href, linkLabel, children }: {
  title: string
  source: 'live' | 'demo'
  href?: string
  linkLabel?: string
  children: ReactNode
}) {
  return (
    <section className="card overflow-hidden">
      <div className="card-header gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-[14px] font-semibold text-[#18273a]">{title}</h2>
          <DataSourceBadge source={source} />
        </div>
        {href && (
          <Link href={href} className={cn('text-[12px] font-medium text-[#123d6b] hover:underline whitespace-nowrap', focusRing)}>
            {linkLabel}
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

// ─── What needs action today ─────────────────────────────────────
export interface AttentionItem {
  label:  string
  count:  number
  href:   string
  source: 'live' | 'demo'
  color:  string
}

export function AttentionBar({ items }: { items: AttentionItem[] }) {
  const open = items.filter((i) => i.count > 0)
  return (
    <section className="mb-5" aria-labelledby="attention-title">
      <h2 id="attention-title" className="text-[14px] font-semibold text-[#18273a] mb-2">Needs your attention</h2>
      {open.length === 0 ? (
        <p className="card px-5 py-4 text-[13px] text-[#1a5c38]">Nothing is waiting for action right now.</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {open.map((i) => (
            <Link
              key={i.label}
              href={i.href}
              className={cn('card flex items-center gap-3 px-4 py-3.5 border-l-[3px] hover:bg-[#f7f9fb]', focusRing)}
              style={{ borderLeftColor: i.color }}
            >
              <span className="text-[24px] font-semibold leading-none tabular-nums" style={{ color: i.color }}>
                {formatNumber(i.count)}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-[13px] font-medium text-[#18273a] leading-snug">{i.label}</span>
                <DataSourceBadge source={i.source} className="mt-1" />
              </span>
              <ChevronRight size={16} className="text-[#7a8fa3] flex-shrink-0" />
            </Link>
          ))}
        </div>
      )}
    </section>
  )
}

// ─── Quotation pipeline (real data) ──────────────────────────────
export function QuotationPipeline({ overview, loading }: { overview: QuotationOverview | null; loading: boolean }) {
  return (
    <Panel title="Quotation pipeline" source="live" href={ROUTES.quotations.list} linkLabel="View quotations">
      {loading || !overview ? (
        <div className="p-5"><Skeleton className="h-24 w-full" /></div>
      ) : (
        <>
          <div className="px-5 pt-4">
            <p className="text-[13px] text-[#3a5068]">
              <span className="text-[24px] font-semibold text-[#18273a] tabular-nums mr-2">{formatNumber(overview.total)}</span>
              quotations in total
            </p>
            {/* Proportional bar; the counts below carry the same information as text */}
            <div className="flex gap-0.5 h-2 mt-3 rounded-full overflow-hidden bg-[#edf1f5]" aria-hidden="true">
              {QUOTATION_STATUS_ORDER.filter((s) => overview.byStatus[s] > 0).map((s) => (
                <div key={s} style={{ flexGrow: overview.byStatus[s], background: STATUS_COLOR[s] }} />
              ))}
            </div>
          </div>
          <ul className="grid grid-cols-2 md:grid-cols-4 2xl:grid-cols-7 gap-1 p-3">
            {QUOTATION_STATUS_ORDER.map((s) => (
              <li key={s}>
                <Link href={ROUTES.quotations.list} className={cn('block h-full rounded-md px-2 py-2', rowLink)}>
                  <span className="block text-[20px] font-semibold text-[#18273a] tabular-nums leading-tight">
                    {formatNumber(overview.byStatus[s])}
                  </span>
                  <span className="flex items-start gap-1.5 mt-1 text-[12px] text-[#3a5068] leading-snug">
                    <span className="w-2 h-2 mt-1 rounded-full flex-shrink-0" style={{ background: STATUS_COLOR[s] }} />
                    {QUOTATION_STATUS_LABELS[s]}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {overview.byInsuranceType.length > 0 && (
            <div className="card-footer flex flex-wrap gap-x-5 gap-y-1">
              {overview.byInsuranceType.map((t) => (
                <span key={t.name} className="text-[12px] text-[#3a5068]">
                  {t.name} <strong className="font-semibold text-[#18273a] tabular-nums">{t.count}</strong>
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </Panel>
  )
}

// ─── Work after policy issuance (demo data) ──────────────────────
export function ModuleTable({ modules }: { modules: DemoOverview['modules'] }) {
  const cols = 'grid grid-cols-[minmax(0,1fr)_64px_64px_64px] gap-2 px-5 items-center'
  const num = 'text-right text-[13px] tabular-nums'
  return (
    <Panel title="After policy issuance" source="demo">
      <div className={cn(cols, 'py-2 bg-[#f7f9fb] text-[12px] text-[#7a8fa3]')}>
        <span>Module</span>
        <span className="text-right">Open</span>
        <span className="text-right">Done</span>
        <span className="text-right">Flagged</span>
      </div>
      {modules.map((m) => {
        // A module with no demo counters (Invoice) shows a dash rather than a misleading 0
        const none = m.inProgress === 0 && m.completed === 0
        return (
          <Link key={m.key} href={m.href} className={cn(cols, 'py-3 border-t border-[#f0f4f7]', rowLink)}>
            <span className="text-[13px] font-medium text-[#18273a] truncate">{m.label}</span>
            <span className={cn(num, 'font-semibold text-[#18273a]')}>{none ? '—' : m.inProgress}</span>
            <span className={cn(num, 'text-[#3a5068]')}>{none ? '—' : m.completed}</span>
            <span className={cn(num, m.attention > 0 ? 'font-semibold text-[#8c1f1f]' : 'text-[#7a8fa3]')}>{m.attention}</span>
          </Link>
        )
      })}
    </Panel>
  )
}

// ─── Payments to watch (demo data) ───────────────────────────────
export function PaymentsPanel({ overdue, upcoming }: {
  overdue: DemoOverview['overdueItems']
  upcoming: DemoOverview['upcomingPayments']
}) {
  const rows = [
    ...overdue.map((p) => ({ ...p, late: true, when: `${p.daysOverdue} days overdue` })),
    ...upcoming.map((p) => ({ ...p, late: false, when: p.daysLeft === 0 ? 'Due today' : `Due in ${p.daysLeft} days` })),
  ].slice(0, 5)

  return (
    <Panel title="Payments to watch" source="demo" href={ROUTES.finance.monitor} linkLabel="Open finance">
      {rows.length === 0 && <p className="px-5 py-4 text-[13px] text-[#7a8fa3]">No overdue or upcoming payments.</p>}
      <div className="divide-y divide-[#f0f4f7]">
        {rows.map((p) => (
          <Link key={p.id} href={p.late ? ROUTES.finance.overdue : ROUTES.finance.monitor} className={cn('flex justify-between gap-3 px-5 py-3', rowLink)}>
            <span className="min-w-0">
              <span className="block text-[13px] font-medium text-[#18273a] truncate">{p.clientName}</span>
              <span className="block text-[12px] text-[#7a8fa3] truncate">{p.docNumber}</span>
            </span>
            <span className="text-right flex-shrink-0">
              <span className="block text-[13px] font-semibold text-[#18273a] tabular-nums">
                {formatCurrency(p.amount, p.currency, { compact: true })}
              </span>
              <span className={cn('block text-[12px]', p.late ? 'text-[#8c1f1f]' : 'text-[#7a5000]')}>{p.when}</span>
            </span>
          </Link>
        ))}
      </div>
    </Panel>
  )
}

export function ActivityList({ items }: { items: DemoOverview['activity'] }) {
  return (
    <Panel title="Recent activity" source="demo">
      <ol className="px-5 py-2">
        {items.slice(0, 5).map((a) => (
          <li key={a.id} className="flex gap-3 py-2.5">
            <span className={cn('w-2 h-2 mt-1.5 rounded-full flex-shrink-0', a.kind === 'overdue' ? 'bg-[#8c1f1f]' : 'bg-[#93c4e5]')} />
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-[#18273a] leading-snug">{a.title}</p>
              <p className="text-[12px] text-[#3a5068] truncate" title={a.description}>{a.description}</p>
              <p className="text-[12px] text-[#7a8fa3]">{formatRelativeTime(a.timestamp)} by {a.actor}</p>
            </div>
          </li>
        ))}
      </ol>
    </Panel>
  )
}
