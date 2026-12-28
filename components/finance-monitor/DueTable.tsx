'use client'

import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { fetchPolicyList } from '@/lib/api/policy'
import { dueItemHref, dueItemLabel, money, KIND_LABEL } from '@/lib/financeMonitor'
import { formatDate } from '@/lib/format'
import type { DueItem } from '@/types/finance'

/** Rows of GET /finance/due-payments. Amounts are the backend's exact strings (never rounded here). */
export function DueTable({ items, today }: { items: DueItem[]; today?: string }) {
  const policies = useQuery({ queryKey: ['policy-list', 'due-links'], queryFn: () => fetchPolicyList({ pageSize: 100 }), enabled: items.some((i) => i.kind === 'OUTGOING') })
  const policyIds = Object.fromEntries((policies.data?.data ?? []).map((p) => [p.policyNumber, p.id]))
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12px]">
        <thead>
          <tr className="text-left text-[10px] uppercase tracking-wider text-[#7a8fa3]">
            <th className="py-2 pr-3 font-semibold">Due</th>
            <th className="py-2 pr-3 font-semibold">Type</th>
            <th className="py-2 pr-3 font-semibold">Reference</th>
            <th className="py-2 pr-3 font-semibold">Counterparty</th>
            <th className="py-2 pr-3 font-semibold text-right">Amount</th>
            <th className="py-2 font-semibold text-right">Outstanding</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => {
            const href = dueItemHref(i, policyIds)
            return (
              <tr key={`${i.sourceType}-${i.sourceId}`} className="border-t border-[#edf1f5] align-top">
                <td className="py-2 pr-3 whitespace-nowrap">
                  {formatDate(i.dueDate)}
                  {i.isOverdue && <span className="block text-[11px] text-[#8c1f1f]">{i.daysOverdue} day{i.daysOverdue === 1 ? '' : 's'} overdue</span>}
                  {!!today && i.dueDate.slice(0, 10) === today && <span className="block text-[11px] text-[#7a5000]">Due today</span>}
                </td>
                <td className="py-2 pr-3">{KIND_LABEL[i.kind]}</td>
                <td className="py-2 pr-3">{href ? <Link href={href} className="text-[#123d6b] hover:underline">{dueItemLabel(i)}</Link> : dueItemLabel(i)}</td>
                <td className="py-2 pr-3">{i.counterparty ?? '—'}</td>
                <td className="py-2 pr-3 text-right tabular-nums">{money(i.amount, i.currency)}</td>
                <td className="py-2 text-right tabular-nums font-medium">{money(i.outstanding, i.currency)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

export function Pager({ page, limit, total, onPage }: { page: number; limit: number; total: number; onPage: (p: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / limit))
  if (pages <= 1) return null
  return (
    <div className="flex items-center justify-between pt-3 text-[12px] text-[#7a8fa3]">
      <span>Page {page} of {pages} · {total} rows</span>
      <div className="flex gap-2">
        <button type="button" className="px-2 py-1 border rounded disabled:opacity-40" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
        <button type="button" className="px-2 py-1 border rounded disabled:opacity-40" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  )
}
