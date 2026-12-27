'use client'

import {
  Pencil, Download, XCircle, Clock, ArrowRight, AlertTriangle,
} from 'lucide-react'
import Link from 'next/link'
import { cn }                    from '@/lib/utils'
import { formatDateTime, formatCurrency, formatDate } from '@/lib/format'
import type { InvoiceDetail }  from '@/types/invoice'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'
import { Button }                from '@/components/ui/Button'

interface InvoiceDetailSidebarProps {
  invoice:     InvoiceDetail
  canEdit:     boolean
  onDownload?: () => void
  onEdit?:     () => void
}

function daysUntilDue(dueDate: string | null): number | null {
  if (!dueDate) return null
  const due = new Date(dueDate)
  const now = new Date()
  const diff = due.getTime() - now.getTime()
  return Math.ceil(diff / (1000 * 60 * 60 * 24))
}

export function InvoiceDetailSidebar({
  invoice,
  canEdit,
  onDownload,
  onEdit,
}: InvoiceDetailSidebarProps) {
  const days      = daysUntilDue(invoice.dueDate)
  const isPaid    = invoice.status === 'PAID'
  const isOverdue = (days ?? 0) < 0 && !isPaid
  const isDueSoon = (days ?? 999) <= 7 && (days ?? 0) >= 0 && !isPaid

  const grandTotal = parseFloat(invoice.grandTotal ?? '0')
  const paidAmount = parseFloat(invoice.paymentSummary?.paidAmount ?? '0')
  const paidPct    = grandTotal > 0 ? Math.min(Math.round((paidAmount / grandTotal) * 100), 100) : 0

  const showEdit    = canEdit && !invoice.paymentSummary?.paidAmount

  return (
    <aside className="flex flex-col gap-4 w-[264px] flex-shrink-0">

      {/* Status card */}
      <div className="card card-body flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Status</p>
          <InvoiceStatusBadge status={invoice.status} />
        </div>

        {/* Due date info */}
        {!isPaid && invoice.dueDate && (
          <div className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-md',
            isOverdue  ? 'bg-[#fdecea]' :
            isDueSoon  ? 'bg-[#fdf7ed]' : 'bg-[#f0f4f7]'
          )}>
            <AlertTriangle
              size={13}
              className={isOverdue ? 'text-[#8c1f1f]' : isDueSoon ? 'text-[#7a5000]' : 'text-[#7a8fa3]'}
              strokeWidth={1.8}
            />
            <div>
              <p className={cn(
                'text-[11px] font-semibold',
                isOverdue ? 'text-[#8c1f1f]' : isDueSoon ? 'text-[#7a5000]' : 'text-[#3a5068]'
              )}>
                {isOverdue
                  ? `${Math.abs(days ?? 0)} days overdue`
                  : isDueSoon
                    ? `Due in ${days} days`
                    : `Due ${formatDate(invoice.dueDate)}`
                }
              </p>
              {!isOverdue && <p className="text-[10px] text-[#7a8fa3]">{formatDate(invoice.dueDate)}</p>}
            </div>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      {showEdit && (
        <div className="card">
          <div className="px-4 py-3" style={{ borderBottom: '1px solid #f0f4f7' }}>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Actions</p>
          </div>
          <div className="p-3 flex flex-col gap-1.5">
            <Button variant="secondary" size="sm" icon={<Pencil size={12} />} className="w-full justify-start" onClick={onEdit}>
              Edit Invoice
            </Button>
            <Button variant="ghost" size="sm" icon={<Download size={12} />} className="w-full justify-start text-[#7a8fa3]" onClick={onDownload}>
              Print / Save PDF
            </Button>
          </div>
        </div>
      )}

      {/* Finance Summary */}
      <div className="card card-body">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-3">Finance Summary</p>

        {/* Mini progress bar */}
        <div className="h-1.5 bg-[#edf1f5] rounded-full overflow-hidden mb-3">
          <div
            className="h-full rounded-full"
            style={{
              width: `${paidPct}%`,
              background: isPaid ? '#1a5c38' : isOverdue ? '#8c1f1f' : '#123d6b',
            }}
          />
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-[#7a8fa3]">Total</span>
            <span className="text-[12px] font-semibold text-[#18273a] tabular-nums">
              {formatCurrency(parseFloat(invoice.grandTotal ?? '0'), invoice.currency)}
            </span>
          </div>
          {paidAmount > 0 && (
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#7a8fa3]">Paid</span>
              <span className="text-[12px] font-semibold text-[#1a5c38] tabular-nums">
                {formatCurrency(paidAmount, invoice.currency)}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between border-t border-[#f0f4f7] pt-2">
            <span className="text-[11px] text-[#7a8fa3]">Balance Due</span>
            <span className={cn(
              'text-[13px] font-bold tabular-nums',
              parseFloat(invoice.balanceDue ?? '0') > 0
                ? (isOverdue ? 'text-[#8c1f1f]' : 'text-[#18273a]')
                : 'text-[#1a5c38]'
            )}>
              {formatCurrency(parseFloat(invoice.balanceDue ?? '0'), invoice.currency)}
            </span>
          </div>
        </div>
      </div>

      {/* Linked RFI */}
      {invoice.requestInvoiceId && (
        <div className="card card-body">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-3">Linked Documents</p>
          <Link
            href={`/dashboard/rfi/${invoice.requestInvoiceId}`}
            className="flex items-center gap-2.5 p-2.5 rounded-md border border-[#d5e3ef] hover:border-[#93c4e5] hover:bg-[#f7f9fb] transition-colors duration-100"
          >
            <div className="flex items-center justify-center w-6 h-6 rounded bg-[#e8f3fb] flex-shrink-0">
              <ArrowRight size={11} className="text-[#123d6b]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-semibold text-[#18273a]">{invoice.requestInvoiceNumber ?? 'RFI'}</p>
              <p className="text-[10px] text-[#123d6b]">Request for Invoice · Origin</p>
            </div>
            <ArrowRight size={11} className="text-[#7a8fa3]" />
          </Link>
        </div>
      )}

      {/* Record Info */}
      <div className="card card-body flex flex-col gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Record</p>
        <div className="flex flex-col gap-2.5">
          <div className="flex items-start gap-2">
            <Clock size={12} className="text-[#7a8fa3] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[10px] text-[#7a8fa3]">Created</p>
              <p className="text-[10px] text-[#7a8fa3]">{formatDateTime(invoice.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Clock size={12} className="text-[#7a8fa3] mt-0.5 flex-shrink-0" />
            <div>
              <p className="text-[10px] text-[#7a8fa3]">Last updated</p>
              <p className="text-[10px] text-[#7a8fa3]">{formatDateTime(invoice.updatedAt)}</p>
            </div>
          </div>
        </div>
      </div>
    </aside>
  )
}
