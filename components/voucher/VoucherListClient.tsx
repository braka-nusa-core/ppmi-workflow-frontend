'use client'

import { useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { DataTable } from '@/components/table/DataTable'
import { TableFilters } from '@/components/table/TableFilters'
import type { FilterDef } from '@/components/table/TableFilters'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useDataTable } from '@/hooks/useDataTable'
import { useVoucherPermissions } from '@/hooks/useVoucherPermissions'
import { buildVoucherColumns } from './VoucherTableColumns'
import { fetchVoucherList } from '@/lib/api/voucher'
import { VOUCHER_STATUSES, VOUCHER_TYPES, VOUCHER_TYPE_LABELS, type VoucherListItem, type VoucherStatus, type VoucherType } from '@/types/voucher'

const FILTERS: FilterDef[] = [
  { key: 'status', label: 'Status', type: 'select', options: VOUCHER_STATUSES.map((s) => ({ value: s, label: s.replace('_', ' ').toLowerCase().replace(/^./, (c) => c.toUpperCase()) })) },
  { key: 'type', label: 'Type', type: 'select', options: VOUCHER_TYPES.map((t) => ({ value: t, label: VOUCHER_TYPE_LABELS[t] })) },
]

export function VoucherListClient() {
  const router = useRouter()
  const { canRead, canCreate } = useVoucherPermissions()
  const table = useDataTable({ defaultPageSize: 25 })

  const params = {
    page:   table.pagination.page,
    limit:  table.pagination.pageSize,
    q:      table.debouncedSearch || undefined,
    status: (table.activeFilters.status as VoucherStatus | undefined) || undefined,
    type:   (table.activeFilters.type as VoucherType | undefined) || undefined,
  }
  const { data: result, isLoading, isError, refetch } = useQuery({
    queryKey: ['voucher-list', params],
    queryFn: () => fetchVoucherList(params),
    enabled: canRead,
  })
  const columns = useMemo(() => buildVoucherColumns(), [])

  return (
    <>
      <PageHeader
        title="Vouchers"
        description="Payment vouchers: premium from the insured, premium to the insurer, and general Finance payments"
        breadcrumbs={[{ label: 'Voucher' }]}
        actions={canCreate && (
          <Button variant="primary" size="sm" icon={<Plus size={13} />} onClick={() => router.push('/dashboard/voucher/new')}>New Voucher</Button>
        )}
      />
      <div className="data-table-wrapper">
        <TableFilters
          searchValue={table.search} onSearchChange={table.setSearch}
          searchPlaceholder="Search voucher no., payee, description…"
          filters={FILTERS} activeFilters={table.activeFilters}
          onFilterChange={table.onFilterChange} onClearFilters={table.onClearFilters}
        />
        {!canRead ? (
          <p role="alert" className="text-[13px] text-[#8c1f1f] p-6">You do not have permission to view vouchers.</p>
        ) : isError ? (
          <ErrorState message="Failed to load vouchers" description="An error occurred while loading data from the server. Please try again." onRetry={() => refetch()} />
        ) : (
          <DataTable<VoucherListItem>
            columns={columns} data={result?.data ?? []} rowKey={(row) => row.id} loading={isLoading}
            pagination={table.fullPagination(result?.pagination?.total ?? 0)}
            onPageChange={table.onPageChange} onPageSizeChange={table.onPageSizeChange}
            onRowDoubleClick={(row) => router.push(`/dashboard/voucher/${row.id}`)}
            emptyMessage="No vouchers found" emptyDescription="Try adjusting your search or filter criteria"
          />
        )}
      </div>
    </>
  )
}
