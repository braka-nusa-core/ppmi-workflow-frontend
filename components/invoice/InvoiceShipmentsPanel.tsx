'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Package, Plus } from 'lucide-react'
import { fetchShipmentList } from '@/lib/api/shipment'
import { Button } from '@/components/ui/Button'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ShipmentStatusBadge } from '@/components/shipment/ShipmentStatusBadge'
import { useShipmentPermissions } from '@/hooks/useShipmentPermissions'
import { formatDateShort } from '@/lib/format'
import { ROUTES } from '@/config/routes'

/** Shipments of one invoice (GET /shipments?invoiceId=) with a shortcut to create one. */
export function InvoiceShipmentsPanel({ invoiceId }: { invoiceId: string }) {
  const router = useRouter()
  const { canCreate } = useShipmentPermissions()
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['invoice-shipments', invoiceId],
    queryFn: () => fetchShipmentList({ invoiceId, pageSize: 50 }),
  })
  const rows = data?.data ?? []

  return (
    <section className="card">
      <div className="card-header flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-[#e8f3fb]">
            <Package size={12} className="text-[#123d6b]" strokeWidth={1.8} />
          </div>
          <h3 className="text-[13px] font-semibold text-[#18273a]">Shipments</h3>
        </div>
        {canCreate && (
          <Button size="sm" variant="secondary" icon={<Plus size={12} />} onClick={() => router.push(`${ROUTES.shipment.new}?invoiceId=${invoiceId}`)}>
            Create Shipment
          </Button>
        )}
      </div>
      <div className="card-body">
        {isLoading ? <LoadingSkeleton /> : isError ? (
          <ErrorState message="Failed to load shipments" onRetry={() => refetch()} />
        ) : rows.length === 0 ? (
          <p className="text-center py-6 text-[12px] text-[#7a8fa3]">No shipments recorded for this invoice.</p>
        ) : (
          <ul className="divide-y divide-[#edf1f5]">
            {rows.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <Link href={ROUTES.shipment.detail(s.id)} className="text-[13px] text-[#123d6b] hover:underline">
                  {s.courier ?? 'Shipment'}{s.trackingNumber ? ` · ${s.trackingNumber}` : ''}
                </Link>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] text-[#7a8fa3]">{formatDateShort(s.shipmentDate ?? s.createdAt)}</span>
                  <ShipmentStatusBadge status={s.status} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
