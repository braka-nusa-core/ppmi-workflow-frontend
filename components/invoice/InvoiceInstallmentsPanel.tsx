'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { CalendarClock } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/modal/ConfirmDialog'
import { useToast } from '@/context/ToastContext'
import { useAuth } from '@/context/AuthContext'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import {
  fetchInvoiceInstallments, generateInvoiceInstallments, deleteInvoiceInstallments, MAX_INVOICE_INSTALLMENTS,
} from '@/lib/api/invoice'
import { formatCurrency, formatDate } from '@/lib/format'
import type { InvoiceDetail } from '@/types/invoice'

const STATE_CLS: Record<string, string> = {
  PAID:           'bg-[#eaf6f0] text-[#1a5c38] border-[#96d6b4]',
  PARTIALLY_PAID: 'bg-[#e8f3fb] text-[#123d6b] border-[#93c4e5]',
  UNPAID:         'bg-[#fdf7ed] text-[#7a5000] border-[#f0cd7a]',
}

/** Installment schedule of an invoice (max 4, total = balance due). Generate a monthly schedule or remove it. */
export function InvoiceInstallmentsPanel({ invoice }: { invoice: Pick<InvoiceDetail, 'id' | 'currency' | 'policy'> }) {
  const qc = useQueryClient()
  const { success } = useToast()
  const { can } = useAuth()
  const canUpdate = !IS_DEMO_MODE && can('invoice', 'update')
  const [count, setCount] = useState(2)
  const [startDate, setStartDate] = useState('')
  const [confirmClear, setConfirmClear] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const key = ['invoice-installments', invoice.id]

  const { data, isLoading, isError, error: loadError } = useQuery({ queryKey: key, queryFn: () => fetchInvoiceInstallments(invoice.id) })

  const generate = useMutation({
    mutationFn: () => generateInvoiceInstallments(invoice.id, count, startDate || undefined),
    onSuccess: () => { setError(null); qc.invalidateQueries({ queryKey: key }); success('Installments Generated', `${count} installment(s) created.`) },
    onError: (e) => setError(apiErrorMessage(e, 'Could not generate the installments.')),
  })
  const clear = useMutation({
    mutationFn: () => deleteInvoiceInstallments(invoice.id),
    onSuccess: () => { setConfirmClear(false); qc.invalidateQueries({ queryKey: key }); success('Installments Removed', 'The invoice is paid in one go again.') },
    onError: (e) => { setConfirmClear(false); setError(apiErrorMessage(e, 'Could not remove the installments.')) },
  })

  const rows = data?.installments ?? []

  return (
    <section className="card">
      <div className="card-header flex items-center gap-2">
        <div className="flex items-center justify-center w-6 h-6 rounded-md bg-[#e8f3fb]"><CalendarClock size={12} className="text-[#123d6b]" strokeWidth={1.8} /></div>
        <h3 className="text-[13px] font-semibold text-[#18273a]">Installments ({rows.length}/{MAX_INVOICE_INSTALLMENTS})</h3>
      </div>
      <div className="card-body">
        {isLoading ? <p className="text-[12px] text-[#7a8fa3]">Loading…</p>
          : isError ? <p role="alert" className="text-[12px] text-[#8c1f1f]">{apiErrorMessage(loadError, 'Could not load the installments.')}</p>
          : rows.length === 0 ? <p className="text-[12px] text-[#7a8fa3]">Not paid in installments.</p>
          : (
            <>
              <table className="w-full text-[12px]">
                <thead>
                  <tr className="text-left text-[10px] uppercase tracking-wider text-[#7a8fa3]">
                    <th className="py-2 pr-3 font-semibold">#</th><th className="py-2 pr-3 font-semibold">Due</th>
                    <th className="py-2 pr-3 font-semibold text-right">Amount</th><th className="py-2 pr-3 font-semibold text-right">Outstanding</th>
                    <th className="py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t border-[#edf1f5]">
                      <td className="py-2 pr-3">{r.installmentOrder}</td>
                      <td className="py-2 pr-3">{formatDate(r.dueDate)}{r.isOverdue && <span className="ml-1.5 text-[11px] text-[#8c1f1f]">overdue</span>}</td>
                      <td className="py-2 pr-3 text-right">{formatCurrency(Number(r.amount), invoice.currency)}</td>
                      <td className="py-2 pr-3 text-right">{formatCurrency(Number(r.outstanding), invoice.currency)}</td>
                      <td className="py-2"><span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${STATE_CLS[r.status]}`}>{r.status.replace('_', ' ')}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data!.isBalanced && <p role="alert" className="text-[11px] text-[#8c1f1f] mt-2">The scheduled total differs from the balance due.</p>}
            </>
          )}

        {error && <p role="alert" className="text-[12px] text-[#8c1f1f] mt-3">{error}</p>}

        {canUpdate && (
          <div className="flex flex-wrap items-end gap-3 mt-4 pt-4 border-t border-[#edf1f5]">
            <div>
              <label htmlFor="inst-count" className="block text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">Installments</label>
              <select id="inst-count" value={count} onChange={(e) => setCount(Number(e.target.value))} className="rounded border border-[#d5e3ef] px-2 py-1.5 text-[12px]">
                {Array.from({ length: MAX_INVOICE_INSTALLMENTS }, (_, i) => i + 1).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="inst-start" className="block text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">First due date</label>
              <input id="inst-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="rounded border border-[#d5e3ef] px-2 py-1.5 text-[12px]" />
            </div>
            <Button size="sm" variant="secondary" loading={generate.isPending} onClick={() => generate.mutate()}>
              {rows.length ? 'Regenerate schedule' : 'Generate schedule'}
            </Button>
            {rows.length > 0 && <Button size="sm" variant="ghost" onClick={() => setConfirmClear(true)}>Remove schedule</Button>}
            <p className="text-[11px] text-[#7a8fa3] basis-full">
              Empty first due date = policy period start{invoice.policy?.periodStart ? ` (${formatDate(invoice.policy.periodStart)})` : ''}, else the invoice issue date.
            </p>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmClear} onClose={() => setConfirmClear(false)} onConfirm={() => clear.mutate()} loading={clear.isPending}
        title="Remove installment schedule" variant="warning" confirmLabel="Remove"
        message="The installment schedule will be removed. Recorded payments are not affected."
      />
    </section>
  )
}
