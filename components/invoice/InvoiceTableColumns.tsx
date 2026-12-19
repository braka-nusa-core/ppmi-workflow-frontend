'use client'

import { Receipt, Download } from 'lucide-react'
import { formatCurrency, formatDateShort, daysUntilDue } from '@/lib/format'
import { cn }                      from '@/lib/utils'
import type { ColumnDef }          from '@/components/table/DataTable'
import type { InvoiceListItem }    from '@/types/invoice'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'
import { TableActions }            from '@/components/table/TableActions'

interface InvoiceTableActionsConfig {
  onView:            (row: InvoiceListItem) => void
  onEdit:            (row: InvoiceListItem) => void
  onDownloadPDF:     (row: InvoiceListItem) => void
  canEdit:           boolean
}


export function buildInvoiceColumns(
  actions: InvoiceTableActionsConfig
): ColumnDef<InvoiceListItem>[] {


  return [
    {
      key:      'invoiceNumber',
      header:   'Invoice No.',
      width:    152,
      sortable: true,
      sticky:   'left',
      render:   (row) => (
        <div className="flex items-center gap-2">
          <Receipt size={13} className="text-[#7a8fa3] flex-shrink-0" strokeWidth={1.6} />
          <span className="text-[12px] font-semibold text-[#123d6b] font-mono tracking-tight">
            {row.invoiceNumber}
          </span>
        </div>
      ),
    },
    {
      key:    'requestInvoiceNumber',
      header: 'RFI Ref.',
      width:  132,
      render: (row) => (
        <span className="text-[11px] font-medium text-[#3a5068] font-mono">
          {row.requestInvoiceNumber ?? '—'}
        </span>
      ),
    },
    {
      key:      'billToName',
      header:   'Bill To',
      minWidth: 180,
      sortable: true,
      render:   (row) => (
        <span className="text-[13px] font-medium text-[#18273a]">{row.billToName ?? '—'}</span>
      ),
    },
    {
      key:      'grandTotal',
      header:   'Amount',
      width:    148,
      align:    'right',
      sortable: true,
      render:   (row) => (
        <div className="text-right">
          <span className="text-[12px] font-semibold text-[#18273a] tabular-nums">
            {row.grandTotal ? formatCurrency(parseFloat(row.grandTotal), row.currency) : '—'}
          </span>
          {row.currency === 'USD' && (
            <span className="block text-[10px] text-[#7a8fa3]">USD</span>
          )}
        </div>
      ),
    },
    {
      key:    'dueDate',
      header: 'Due Date',
      width:  112,
      sortable: true,
      render: (row) => {
        if (!row.dueDate) return <span className="text-[12px] text-[#7a8fa3]">—</span>
        const days = daysUntilDue(row.dueDate)
        const isOverdue = (days ?? 0) < 0 && row.status !== 'PAID'
        const isDueSoon = (days ?? 999) <= 7 && (days ?? 0) >= 0 && row.status !== 'PAID'

        return (
          <div>
            <span className={cn(
              'text-[12px]',
              isOverdue  ? 'text-[#8c1f1f] font-semibold' :
              isDueSoon  ? 'text-[#7a5000] font-medium'   : 'text-[#3a5068]'
            )}>
              {formatDateShort(row.dueDate)}
            </span>
            {isOverdue && (
              <span className="block text-[10px] text-[#8c1f1f]">
                {Math.abs(days ?? 0)}d overdue
              </span>
            )}
            {isDueSoon && (
              <span className="block text-[10px] text-[#7a5000]">
                Due in {days}d
              </span>
            )}
          </div>
        )
      },
    },
    {
      key:    'status',
      header: 'Status',
      width:  96,
      render: (row) => <InvoiceStatusBadge status={row.status} />,
    },
    {
      key:      'createdAt',
      header:   'Created',
      width:    96,
      sortable: true,
      render:   (row) => (
        <span className="text-[12px] text-[#7a8fa3]">{formatDateShort(row.createdAt)}</span>
      ),
    },
    {
      key:       'actions',
      header:    '',
      width:     108,
      sticky:    'right',
      className: 'bg-white',
      render:    (row) => (
        <TableActions
          onView={() => actions.onView(row)}
          onEdit={actions.canEdit && row.status === 'UNPAID'
            ? () => actions.onEdit(row)
            : undefined
          }
          extra={[
            {
              label:   'Download PDF',
              icon:    <Download size={13} />,
              onClick: () => actions.onDownloadPDF(row),
            },
          ]}
        />
      ),
    },
  ]
}
