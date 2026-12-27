// FILE: components/vessels/VesselDetailClient.tsx
// Vessel Master — read-only detail (GET /vessels/:id): vessel fields + the vessel's policy records.
'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Pencil } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { CardSection } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { PageSpinner } from '@/components/ui/Spinner'
import { VesselFormModal } from '@/components/vessels/VesselFormModal'
import { ErrorState } from '@/components/feedback/ErrorState'
import { DataTable, type ColumnDef } from '@/components/table/DataTable'
import { DataSourceBadge } from '@/components/demo/DataSourceBadge'
import { useAuth } from '@/context/AuthContext'
import { useVessel } from '@/hooks/useVessels'
import { clientKeys } from '@/hooks/useClients'
import { fetchClients } from '@/lib/api/clients'
import { formatDate, formatNumber } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import type { VesselPolicySummary } from '@/types/vessel'

const dash = (v: string | number | null | undefined) => (v === null || v === undefined || v === '' ? '—' : String(v))
const label = (s: string) => s.replace(/_/g, ' ')

function BackLink() {
  return (
    <Link href={ROUTES.vessels.list} className="inline-flex items-center gap-1 text-xs text-[#1e4a70] hover:underline mb-3">
      <ArrowLeft size={12} /> Back to Vessel Master
    </Link>
  )
}

export function VesselDetailClient({ id }: { id: string }) {
  const { can, isLoading: authLoading } = useAuth()
  const allowed = can('vessel', 'read')
  const canClient = can('client', 'read')
  const canUpdate = can('vessel', 'update') // UI gating only; the backend enforces vessel:update
  const [editOpen, setEditOpen] = useState(false)

  // Nothing is fetched without vessel:read.
  const vesselQ = useVessel(id, allowed)
  // Policies only carry a clientId; resolve names from the already-cached client list when the user may read clients.
  const clientsQ = useQuery({ queryKey: clientKeys.all, queryFn: fetchClients, enabled: allowed && canClient })
  const clientNames = useMemo(() => new Map((clientsQ.data ?? []).map((c) => [c.id, c.name])), [clientsQ.data])

  const columns = useMemo<ColumnDef<VesselPolicySummary>[]>(() => [
    { key: 'policyNumber', header: 'Policy Number', minWidth: 160,
      render: (r) => <span className="text-xs font-medium text-[#232b34] break-all">{dash(r.policyNumber)}</span> },
    { key: 'period', header: 'Policy Period', minWidth: 190,
      render: (r) => (
        <span className="text-xs text-[#4d5966]">
          {r.periodStart || r.periodEnd ? `${formatDate(r.periodStart)} – ${formatDate(r.periodEnd)}` : '—'}
        </span>
      ) },
    { key: 'clubCode', header: 'Club', minWidth: 100,
      render: (r) => <span className="text-xs text-[#4d5966]">{dash(r.clubCode)}</span> },
    { key: 'status', header: 'Status', minWidth: 110,
      render: (r) => <span className="text-xs text-[#4d5966]">{r.status ? label(r.status) : '—'}</span> },
    { key: 'client', header: 'Client', minWidth: 200,
      render: (r) => {
        const name = clientNames.get(r.clientId)
        if (!canClient || !name) return <span className="text-xs text-[#9aa3ad]">—</span>
        return <Link href={ROUTES.clients.detail(r.clientId)} className="text-xs text-[#1e4a70] hover:underline break-words">{name}</Link>
      } },
  ], [clientNames, canClient])

  if (authLoading || (allowed && vesselQ.isLoading)) return <PageSpinner label="Loading vessel…" />

  const status = (vesselQ.error as { status?: number } | null)?.status
  if (!allowed || (vesselQ.isError && status === 403)) {
    return <><BackLink /><ErrorState message="Access denied" description="You need the vessel:read permission to view vessels." /></>
  }
  if (vesselQ.isError) {
    return status === 404
      ? <><BackLink /><ErrorState message="Vessel not found" description="This vessel does not exist or has been removed." /></>
      : <><BackLink /><ErrorState message="Failed to load vessel" description="Please try again." onRetry={() => vesselQ.refetch()} /></>
  }
  const vessel = vesselQ.data!

  return (
    <>
      <PageHeader
        title={vessel.name}
        breadcrumbs={[{ label: 'Vessel Master', href: ROUTES.vessels.list }, { label: 'Detail' }]}
        actions={(
          <div className="flex items-center gap-2">
            <DataSourceBadge source="live" />
            {canUpdate && <Button type="button" variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => setEditOpen(true)}>Edit</Button>}
          </div>
        )}
      />
      <div className="flex flex-col gap-4">
        <CardSection title="Vessel information" description="Vessel master record (read-only)">
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs" data-testid="vessel-info">
            <div className="sm:col-span-2"><dt className="text-[#9aa3ad]">Vessel name</dt><dd className="text-[13px] text-[#232b34] mt-0.5 break-words">{vessel.name}</dd></div>
            <div><dt className="text-[#9aa3ad]">Vessel type</dt><dd className="mt-0.5">{dash(vessel.vesselType)}</dd></div>
            <div><dt className="text-[#9aa3ad]">Built year</dt><dd className="mt-0.5 tabular-nums">{dash(vessel.builtYear)}</dd></div>
            <div><dt className="text-[#9aa3ad]">GT/GRT</dt>
              <dd className="mt-0.5 tabular-nums">{vessel.grossTonnage === null ? '—' : formatNumber(vessel.grossTonnage, Number.isInteger(vessel.grossTonnage) ? 0 : 2)}</dd></div>
            <div><dt className="text-[#9aa3ad]">Class</dt><dd className="mt-0.5">{dash(vessel.vesselClass)}</dd></div>
          </dl>
        </CardSection>

        <CardSection
          title={`Policies (${vessel.policies.length})`}
          description="Policy records linked to this vessel, newest period first. Status is shown exactly as stored and is not interpreted."
        >
          <div className="data-table-wrapper">
            <DataTable<VesselPolicySummary>
              columns={columns}
              data={vessel.policies}
              rowKey={(r) => r.id}
              emptyMessage="No policies"
              emptyDescription="No policy records are linked to this vessel"
            />
          </div>
        </CardSection>
      </div>
      {canUpdate && <VesselFormModal open={editOpen} vessel={vessel} onClose={() => setEditOpen(false)} />}
    </>
  )
}
