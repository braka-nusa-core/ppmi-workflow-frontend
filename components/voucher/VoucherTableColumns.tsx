'use client'

import { Wallet } from 'lucide-react'
import { formatDateShort } from '@/lib/format'
import { exactAmount } from '@/lib/finance-documents/papers'
import type { ColumnDef } from '@/components/table/DataTable'
import type { VoucherListItem } from '@/types/voucher'
import { VoucherStatusBadge, VoucherTypeBadge } from './VoucherStatusBadge'

export function buildVoucherColumns(): ColumnDef<VoucherListItem>[] {
  return [
    {
      key: 'voucherNumber', header: 'Voucher No.', width: 170, sticky: 'left',
      render: (row) => (
        <div className="flex items-center gap-2">
          <Wallet size={13} className="text-[#7a8fa3] flex-shrink-0" strokeWidth={1.6} />
          <span className="text-[12px] font-semibold text-[#123d6b] font-mono tracking-tight">{row.voucherNumber}</span>
        </div>
      ),
    },
    { key: 'type', header: 'Type', width: 170, render: (row) => <VoucherTypeBadge type={row.type} /> },
    {
      key: 'payee', header: 'Payee / Reference', width: 220,
      render: (row) => (
        <span className="text-[12px] text-[#18273a]">
          {row.payee ?? row.invoice?.billToName ?? row.outgoingPayment?.insurerName ?? '—'}
          {row.invoice?.invoiceNumber && <span className="block text-[11px] text-[#7a8fa3] font-mono">{row.invoice.invoiceNumber}</span>}
        </span>
      ),
    },
    { key: 'voucherDate', header: 'Date', width: 110, render: (row) => <span className="text-[12px]">{row.voucherDate ? formatDateShort(row.voucherDate) : '—'}</span> },
    {
      key: 'amount', header: 'Amount', width: 160, align: 'right',
      render: (row) => <span className="text-[12px] font-medium">{exactAmount(row.amount, row.currency)}</span>,
    },
    { key: 'status', header: 'Status', width: 150, render: (row) => <VoucherStatusBadge status={row.status} /> },
  ]
}
