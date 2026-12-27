'use client'

import { formatCurrency, formatDateShort } from '@/lib/format'
import type { ColumnDef } from '@/components/table/DataTable'
import type { OutgoingPaymentItem } from '@/types/outgoingPayment'
import { TableActions } from '@/components/table/TableActions'
import { OutgoingPaymentStatusBadge } from './OutgoingPaymentStatusBadge'

interface OutgoingPaymentTableActionsConfig {
  onView: (row: OutgoingPaymentItem) => void
}

export function buildOutgoingPaymentColumns(
  a: OutgoingPaymentTableActionsConfig
): ColumnDef<OutgoingPaymentItem>[] {
  return [
    {
      key: 'docNumber', header: 'Payment No.', width: 180, sticky: 'left',
      render: (row) => (
        <div className="font-medium">{row.id}</div>
      ),
    },
    {
      key: 'insuranceCompany', header: 'Insurance Company', width: 200,
      render: (row) => (
        <div>{row.participantId}</div>
      ),
    },
    {
      key: 'amount', header: 'Amount', width: 150,
      render: (row) => (
        <div className="font-medium">{formatCurrency(parseFloat(row.amount))}</div>
      ),
    },
    {
      key: 'status', header: 'Status', width: 120,
      render: (row) => (
        <OutgoingPaymentStatusBadge status={row.status} />
      ),
    },
    {
      key: 'actions', header: '', width: 80, sticky: 'right',
      render: (row) => (
        <TableActions
          onView={() => a.onView(row)}
        />
      ),
    },
  ]
}
