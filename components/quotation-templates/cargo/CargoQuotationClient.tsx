// FILE: components/quotation-templates/cargo/CargoQuotationClient.tsx
// The ONE Cargo quotation editor (create AND edit): client & insurance-type context → TemplateWorkspace
// (editor, paginated A4 preview, PDF), saving through CargoTemplateRepository.
//   /dashboard/quotations/cargo/new            create
//   /dashboard/quotations/cargo/:id/edit       edit (saving PATCHes that quotation; never creates a second one)

'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Pencil, PlusCircle } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ClientPrefillNotice } from '@/components/clients/ClientPrefillNotice'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Button } from '@/components/ui/Button'
import { PageSpinner } from '@/components/ui/Spinner'
import { ROUTES } from '@/config/routes'
import { useAuth } from '@/context/AuthContext'
import { useClientPrefill } from '@/hooks/useClientPrefill'
import { useClients } from '@/hooks/useClients'
import { useInsuranceTypes } from '@/hooks/useInsuranceTypes'
import { quotationKeys, useQuotation } from '@/hooks/useQuotations'
import { emptyCargoContext, type CargoClientContext, type CargoContextBridge } from '@/lib/quotation-templates/cargo/context'
import { isQuotationEditableByUser, isStatusEditable, isTechnicalUnitOwner } from '@/lib/quotationEditability'
import { getQuotationStatusLabel } from '@/lib/quotationStatus'
import type { Client } from '@/types/client'
import { createCargoModule } from './cargoModule'
import { CargoContextPanel } from './CargoContextPanel'
import { TemplateWorkspace, type ClientPrefillRequest } from '../TemplateWorkspace'

export function CargoQuotationClient({ initialId }: { initialId?: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const { can, user, technicalDepartment, isLoading: authLoading } = useAuth()
  const editing = Boolean(initialId)
  const canCreate = can('quotation', 'create') && (Boolean(user?.isSuperAdmin) || technicalDepartment() === 'Cargo')

  const [ctx, setCtx] = useState<CargoClientContext>(emptyCargoContext)
  const [saved, setSaved] = useState<{ id: string; quotationNumber: string; status: string } | null>(null)
  const [prefill, setPrefill] = useState<ClientPrefillRequest | null>(null)
  const prefillSeq = useRef(0)

  const clientsQ = useClients()
  const typesQ = useInsuranceTypes()
  const target = useQuotation(initialId)
  const cargoType = typesQ.data?.find((t) => t.code === 'CARGO' && !t.deletedAt)

  const ctxRef = useRef(ctx); ctxRef.current = ctx
  const typeIdRef = useRef<string | null>(null); typeIdRef.current = cargoType?.id ?? null

  const requestPrefill = (client: Client | undefined) => { if (client) setPrefill({ seq: ++prefillSeq.current, name: client.name, address: client.address }) }
  const prefillState = useClientPrefill(clientsQ.data, (id) => {
    if (initialId) return
    setCtx((c) => ({ ...c, clientMode: 'existing', clientId: id }))
    requestPrefill(clientsQ.data?.find((c) => c.id === id))
  }, undefined, clientsQ.isError)

  const bridge = useMemo<CargoContextBridge>(() => ({
    get: () => ({ ...ctxRef.current, insuranceTypeId: typeIdRef.current }),
    loaded: (info) => {
      setCtx((c) => ({ ...c, clientMode: 'existing', clientId: info.clientId }))
      setSaved({ id: info.quotationId, quotationNumber: info.quotationNumber, status: info.status })
    },
  }), [])
  const { module, repository } = useMemo(() => createCargoModule(bridge), [bridge])

  const onCtxChange = (next: CargoClientContext) => {
    if (next.clientMode === 'existing' && next.clientId && next.clientId !== ctx.clientId) requestPrefill(clientsQ.data?.find((c) => c.id === next.clientId))
    setCtx(next)
  }
  const startOver = () => { repository.discardProgress(); setCtx(emptyCargoContext()); setSaved(null); setPrefill(null); window.history.replaceState(null, '', ROUTES.quotations.cargoNew) }
  const onSaved = (rec: { id: string; quotationNumber?: string; status?: string }) => {
    setSaved({ id: rec.id, quotationNumber: rec.quotationNumber ?? '', status: rec.status ?? '' })
    window.history.replaceState(null, '', ROUTES.quotations.cargoEdit(rec.id))
    qc.invalidateQueries({ queryKey: quotationKeys.detail(rec.id) })
    qc.invalidateQueries({ queryKey: quotationKeys.terms(rec.id) })
    qc.invalidateQueries({ queryKey: quotationKeys.lists() })
    qc.invalidateQueries({ queryKey: ['cargo'] })
  }

  if (authLoading) return <PageSpinner label="Loading…" />
  if (!editing && !canCreate) return <ErrorState message="Access denied" description="You don't have permission to create Cargo quotations." />

  if (editing) {
    const back = <div className="mt-4"><Button variant="secondary" onClick={() => router.push(ROUTES.quotations.detail(initialId as string))}>Back to quotation</Button></div>
    if (target.isError) return <><ErrorState message="Cannot open this quotation" description={(target.error as { status?: number })?.status === 404 ? 'This quotation was not found.' : 'The quotation could not be loaded.'} />{back}</>
    if (!target.data) return <PageSpinner label="Loading Cargo quotation…" />
    const q = target.data
    if (q.insuranceType.code !== 'CARGO') return <><ErrorState message="Not a Cargo quotation" description={`This quotation is ${q.insuranceType.name}; open it from its own editor.`} />{back}</>
    const mayEdit = can('quotation', 'update') && isQuotationEditableByUser({ status: q.status, technicalUnit: q.technicalUnit }, user)
    if (!mayEdit) {
      const reason = !isStatusEditable(q.status)
        ? `This quotation is ${getQuotationStatusLabel(q.status)} and can no longer be edited.`
        : !isTechnicalUnitOwner({ technicalUnit: q.technicalUnit }, user)
          ? 'This quotation belongs to a different technical unit than yours.'
          : "You don't have permission to edit quotations."
      return <><ErrorState message="Editing unavailable" description={reason} />{back}</>
    }
  }

  const selectedClient = clientsQ.data?.find((c) => c.id === ctx.clientId)

  return (
    <div className="space-y-4 min-w-0">
      <div data-testid="cargo-mode-banner" data-mode={saved ? 'edit' : 'create'} role="status"
        className={`flex flex-wrap items-center gap-2 rounded border px-3 py-2 text-xs ${saved ? 'border-[#93c4e5] bg-[#e8f4fd] text-[#123d6b]' : 'border-gray-200 bg-gray-50 text-gray-700'}`}>
        {saved ? <Pencil size={13} aria-hidden /> : <PlusCircle size={13} aria-hidden />}
        {saved
          ? <span><strong>Editing {saved.quotationNumber || 'saved quotation'}</strong>{saved.status ? ` · ${getQuotationStatusLabel(saved.status as never)}` : ''} — “Save changes” updates this quotation; no new quotation is created.</span>
          : <span><strong>New Cargo quotation</strong> — nothing is saved until you press “Save quotation”.</span>}
        {saved && <Link href={ROUTES.quotations.detail(saved.id)} className="ml-auto inline-flex items-center gap-1 font-semibold underline"><ArrowLeft size={12} aria-hidden /> Back to quotation</Link>}
      </div>

      <ClientPrefillNotice state={prefillState} />
      <CargoContextPanel ctx={ctx} onChange={onCtxChange} saved={saved} clients={clientsQ.data} clientsFailed={clientsQ.isError}
        insuranceTypes={typesQ.data?.filter((t) => !t.deletedAt)} typesLoading={typesQ.isLoading} cargoType={cargoType} selectedClient={selectedClient} />

      <TemplateWorkspace module={module} initialId={initialId} clientPrefill={prefill} onSaved={onSaved} onNew={startOver} />
    </div>
  )
}
