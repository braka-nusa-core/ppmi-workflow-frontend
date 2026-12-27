'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { DataTable } from '@/components/table/DataTable'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Input'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useShipmentPermissions } from '@/hooks/useShipmentPermissions'
import { buildShipmentColumns } from './ShipmentTableColumns'
import { fetchShipmentList } from '@/lib/api/shipment'
import { ROUTES } from '@/config/routes'
import type { ShipmentListItem, ShipmentStatus } from '@/types/shipment'

const STATUS_OPTIONS = [
  { value: '',          label: 'All statuses' },
  { value: 'SHIPPED',   label: 'Shipped' },
  { value: 'DELIVERED', label: 'Delivered' },
  { value: 'COMPLETED', label: 'Completed' },
]

export function ShipmentListClient() {
  const router = useRouter()
  const { canCreate } = useShipmentPermissions()
  const [status, setStatus] = useState<ShipmentStatus | ''>('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)

  // The backend list filters by status / invoiceId and paginates; it has no search or sort.
  const params = { status: status || undefined, page, pageSize }
  const { data: result, isLoading, isError, refetch } = useQuery({
    queryKey: ['shipment-list', params],
    queryFn: () => fetchShipmentList(params),
  })

  const columns = useMemo(() => buildShipmentColumns({ onView: (row) => router.push(ROUTES.shipment.detail(row.id)) }), [router])

  return (
    <>
      <PageHeader
        title="Shipments"
        description="Policy document shipments and receipts, linked to invoices"
        breadcrumbs={[{ label: 'Shipment' }]}
        actions={canCreate && (
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => router.push(ROUTES.shipment.new)}>
            New Shipment
          </Button>
        )}
      />
      <div className="data-table-wrapper">
        <div className="flex flex-wrap items-center gap-3 px-4 py-3">
          <div className="w-48">
            <Select
              aria-label="Filter by status"
              value={status}
              options={STATUS_OPTIONS}
              onChange={(e) => { setStatus(e.target.value as ShipmentStatus | ''); setPage(1) }}
            />
          </div>
        </div>
        {isError ? (
          <ErrorState message="Failed to load shipments" description="An error occurred while loading data from the server. Please try again." onRetry={() => refetch()} />
        ) : (
          <DataTable<ShipmentListItem>
            columns={columns}
            data={result?.data ?? []}
            rowKey={(row) => row.id}
            loading={isLoading}
            pagination={{ page, pageSize, total: result?.pagination.total ?? 0 }}
            onPageChange={setPage}
            onPageSizeChange={(s) => { setPageSize(s); setPage(1) }}
            onRowDoubleClick={(row) => router.push(ROUTES.shipment.detail(row.id))}
            emptyMessage="No shipments found"
            emptyDescription={status ? 'No shipment has this status.' : 'Create a shipment from an invoice.'}
          />
        )}
      </div>
    </>
  )
}
