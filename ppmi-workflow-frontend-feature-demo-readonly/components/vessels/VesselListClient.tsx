// FILE: components/vessels/VesselListClient.tsx
// Vessel Master — list (search by name + server-side pagination) with Add / View / Edit.
// No sorting / extra filters: the backend supports neither. No delete (separate increment).
'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Plus } from 'lucide-react'
import { DataTable, type ColumnDef } from '@/components/table/DataTable'
import { TableFilters } from '@/components/table/TableFilters'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/Button'
import { PageSpinner } from '@/components/ui/Spinner'
import { VesselFormModal } from '@/components/vessels/VesselFormModal'
import { DataSourceBadge } from '@/components/demo/DataSourceBadge'
import { useAuth } from '@/context/AuthContext'
import { useDataTable } from '@/hooks/useDataTable'
import { useVessels } from '@/hooks/useVessels'
import { formatNumber } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import type { Vessel, VesselListQuery } from '@/types/vessel'

const dash = (v: string | number | null) => (v === null || v === '' ? '—' : String(v))

export function VesselListClient() {
  const { can, isLoading: authLoading } = useAuth()
  const allowed = can('vessel', 'read')
  // UI gating only — the backend still enforces vessel:create / vessel:update and may answer 403.
  const canCreate = can('vessel', 'create')
  const canUpdate = can('vessel', 'update')
  const router = useRouter()
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Vessel | null>(null) // kept while the modal fades out
  const table = useDataTable({ defaultPageSize: 25 })

  const query: VesselListQuery = {
    q: table.debouncedSearch.trim() || undefined,
    page: table.pagination.page,
    limit: table.pagination.pageSize,
  }
  const { data, isLoading, isError, error, refetch } = useVessels(query, allowed)
  const forbidden = isError && (error as { status?: number } | null)?.status === 403

  // If the last page disappears (e.g. data changed), fall back to the last existing page.
  const total = data?.total ?? 0
  const lastPage = Math.max(1, Math.ceil(total / table.pagination.pageSize))
  const { onPageChange } = table
  useEffect(() => {
    if (data && data.items.length === 0 && total > 0 && table.pagination.page > lastPage) onPageChange(lastPage)
  }, [data, total, lastPage, table.pagination.page, onPageChange])

  const columns = useMemo<ColumnDef<Vessel>[]>(() => [
    { key: 'name', header: 'Vessel Name', minWidth: 220,
      render: (r) => <span className="text-[13px] font-medium text-[#232b34] break-words">{r.name}</span> },
    { key: 'vesselType', header: 'Vessel Type', minWidth: 140,
      render: (r) => <span className="text-xs text-[#4d5966]">{dash(r.vesselType)}</span> },
    { key: 'builtYear', header: 'Built Year', align: 'right', width: 110,
      render: (r) => <span className="text-xs text-[#4d5966] tabular-nums">{dash(r.builtYear)}</span> },
    { key: 'grossTonnage', header: 'GT/GRT', align: 'right', width: 120,
      render: (r) => <span className="text-xs text-[#4d5966] tabular-nums">{r.grossTonnage === null ? '—' : formatNumber(r.grossTonnage, Number.isInteger(r.grossTonnage) ? 0 : 2)}</span> },
    { key: 'vesselClass', header: 'Class', minWidth: 110,
      render: (r) => <span className="text-xs text-[#4d5966]">{dash(r.vesselClass)}</span> },
    // Actions stay reachable on small screens (sticky right). Clicks here must not also open the row.
    { key: 'actions', header: '', align: 'right', width: canUpdate ? 150 : 90, sticky: 'right',
      render: (r) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <Link href={ROUTES.vessels.detail(r.id)} className="btn btn-ghost btn-sm" aria-label={`View ${r.name}`}>View</Link>
          {canUpdate && (
            <Button type="button" variant="ghost" size="sm" aria-label={`Edit ${r.name}`}
              onClick={(e) => { e.stopPropagation(); setEditing(r); setFormOpen(true) }}>Edit</Button>
          )}
        </div>
      ) },
  ], [canUpdate])

  if (authLoading) return <PageSpinner label="Loading…" />
  if (!allowed || forbidden) {
    return <ErrorState message="Access denied" description="You need the vessel:read permission to view the Vessel Master." />
  }

  const searching = table.debouncedSearch.trim() !== ''

  return (
    <>
      <PageHeader
        title="Vessel Master"
        description="Registered vessels"
        breadcrumbs={[{ label: 'Vessel Master' }]}
        actions={(
          <div className="flex items-center gap-2">
            <DataSourceBadge source="live" />
            {canCreate && (
              <Button type="button" variant="primary" size="sm" icon={<Plus size={14} />}
                onClick={() => { setEditing(null); setFormOpen(true) }}>Add Vessel</Button>
            )}
          </div>
        )}
      />
      <div className="data-table-wrapper">
        <TableFilters
          searchValue={table.search}
          onSearchChange={table.setSearch}
          searchPlaceholder="Search vessel name…"
          activeFilters={table.activeFilters}
          onFilterChange={table.onFilterChange}
          onClearFilters={table.onClearFilters}
          className="flex-wrap"
        />
        {isError ? (
          <ErrorState message="Failed to load vessels" description="Please try again." onRetry={() => refetch()} />
        ) : (
          <DataTable<Vessel>
            columns={columns}
            data={data?.items ?? []}
            rowKey={(r) => r.id}
            loading={isLoading}
            pagination={table.fullPagination(total)}
            onPageChange={table.onPageChange}
            onPageSizeChange={table.onPageSizeChange}
            onRowClick={(r) => router.push(ROUTES.vessels.detail(r.id))}
            emptyMessage={searching ? 'No vessels match your search' : 'No vessels found'}
            emptyDescription={searching ? 'Try a different vessel name' : 'No vessels have been registered yet'}
          />
        )}
      </div>
      {(canCreate || canUpdate) && (
        <VesselFormModal open={formOpen} vessel={editing} onClose={() => setFormOpen(false)} />
      )}
    </>
  )
}
