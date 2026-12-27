'use client'

import Link from 'next/link'
import { Package } from 'lucide-react'
import { formatDateShort } from '@/lib/format'
import type { ColumnDef } from '@/components/table/DataTable'
import type { ShipmentListItem } from '@/types/shipment'
import { TableActions } from '@/components/table/TableActions'
import { ShipmentStatusBadge } from './ShipmentStatusBadge'

const dash = (v?: string) => v || '—'

export function buildShipmentColumns(a: { onView: (row: ShipmentListItem) => void }): ColumnDef<ShipmentListItem>[] {
  return [
    {
      key: 'invoiceNumber', header: 'Invoice', width: 190, sticky: 'left',
      render: (row) => (
        <Link
          href={`/dashboard/invoice/${row.invoiceId}`}
          onClick={(e) => e.stopPropagation()}
          className="flex items-center gap-2 text-[12px] font-semibold text-[#123d6b] font-mono hover:underline"
        >
          <Package size={13} className="text-[#7a8fa3] flex-shrink-0" strokeWidth={1.6} />
          {row.invoiceNumber}
          {row.invoices.length > 1 && <span className="font-sans font-normal text-[11px] text-[#7a8fa3]">+{row.invoices.length - 1} more</span>}
        </Link>
      ),
    },
    { key: 'status', header: 'Status', width: 120, render: (row) => <ShipmentStatusBadge status={row.status} /> },
    { key: 'courier', header: 'Courier', minWidth: 120, render: (row) => <span className="text-[13px] text-[#18273a]">{dash(row.courier)}</span> },
    { key: 'trackingNumber', header: 'Resi / Tracking No.', width: 170, render: (row) => <span className="text-[12px] text-[#3a5068] font-mono">{dash(row.trackingNumber)}</span> },
    { key: 'shipmentDate', header: 'Shipment Date', width: 120, render: (row) => <span className="text-[12px] text-[#7a8fa3]">{formatDateShort(row.shipmentDate)}</span> },
    { key: 'receiver', header: 'Recipient', minWidth: 120, render: (row) => <span className="text-[12px] text-[#3a5068]">{dash(row.receiver)}</span> },
    { key: 'receivedDate', header: 'Received', width: 110, render: (row) => <span className="text-[12px] text-[#7a8fa3]">{formatDateShort(row.receivedDate)}</span> },
    { key: 'actions', header: '', width: 56, sticky: 'right', className: 'bg-white', render: (row) => <TableActions onView={() => a.onView(row)} /> },
  ]
}
