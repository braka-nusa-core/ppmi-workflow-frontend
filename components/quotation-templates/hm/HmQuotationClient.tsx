// FILE: components/quotation-templates/hm/HmQuotationClient.tsx
// The ONE H&M quotation editor (create AND edit): client & insurance-type context → TemplateWorkspace
// (editor, paginated A4 preview, PDF), saving through HmTemplateRepository.
//   /dashboard/quotations/hm/new            create
//   /dashboard/quotations/hm/:id/edit       edit (saving PATCHes that quotation; never creates a second one)

'use client'

import { HmVoyageTypePanel } from '@/components/hm/HmVoyageTypePanel'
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
import { hmKeys } from '@/hooks/useHm'
import { useInsuranceTypes } from '@/hooks/useInsuranceTypes'
import { quotationKeys, useQuotation } from '@/hooks/useQuotations'
import { emptyHmContext, type HmClientContext, type HmContextBridge } from '@/lib/quotation-templates/hm/context'
import { isQuotationEditableByUser, isStatusEditable, isTechnicalUnitOwner } from '@/lib/quotationEditability'
import { getQuotationStatusLabel } from '@/lib/quotationStatus'
import type { Client } from '@/types/client'
import { createHmModule } from './hmModule'
import { HmEditorContext, type HmClientPick } from './hmEditorContext'
import { HmContextPanel } from './HmContextPanel'
import { TemplateWorkspace, type ClientPrefillRequest } from '../TemplateWorkspace'

export function HmQuotationClient({ initialId }: { initialId?: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const { can, user, technicalDepartment, isLoading: authLoading } = useAuth()
  const editing = Boolean(initialId)
  const canCreate = can('quotation', 'create') && (Boolean(user?.isSuperAdmin) || technicalDepartment() === 'H&M')

  const [ctx, setCtx] = useState<HmClientContext>(emptyHmContext)
  const [saved, setSaved] = useState<{ id: string; quotationNumber: string; status: string } | null>(null)
  const [prefill, setPrefill] = useState<ClientPrefillRequest | null>(null)
  const prefillSeq = useRef(0)
  const [pick, setPick] = useState<HmClientPick | null>(null)

  const clientsQ = useClients()
  const typesQ = useInsuranceTypes()
  const target = useQuotation(initialId)
  // The saved quotation (also right after the first save), for fields that live outside the paper.
  const savedQ = useQuotation(saved?.id)
  const hmType = typesQ.data?.find((t) => t.code === 'HM' && !t.deletedAt)

  const ctxRef = useRef(ctx); ctxRef.current = ctx
  const typeIdRef = useRef<string | null>(null); typeIdRef.current = hmType?.id ?? null

  const requestPrefill = (client: Client | undefined) => {
    if (!client) return
    const seq = ++prefillSeq.current
    setPrefill({ seq, name: client.name, address: client.address })
    setPick({ seq, name: client.name, contactPerson: client.contactPerson })
  }
  const prefillState = useClientPrefill(clientsQ.data, (id) => {
    if (initialId) return
    setCtx((c) => ({ ...c, clientMode: 'existing', clientId: id }))
    requestPrefill(clientsQ.data?.find((c) => c.id === id))
  }, undefined, clientsQ.isError)

  const bridge = useMemo<HmContextBridge>(() => ({
    get: () => ({ ...ctxRef.current, insuranceTypeId: typeIdRef.current }),
    loaded: (info) => {
      setCtx((c) => ({ ...c, clientMode: 'existing', clientId: info.clientId }))
      setSaved({ id: info.quotationId, quotationNumber: info.quotationNumber, status: info.status })
    },
  }), [])
  const { module, repository } = useMemo(() => createHmModule(bridge), [bridge])

  const onCtxChange = (next: HmClientContext) => {
    if (next.clientMode === 'existing' && next.clientId && next.clientId !== ctx.clientId) requestPrefill(clientsQ.data?.find((c) => c.id === next.clientId))
    setCtx(next)
  }
  const startOver = () => { repository.discardProgress(); setCtx(emptyHmContext()); setSaved(null); setPrefill(null); setPick(null); window.history.replaceState(null, '', ROUTES.quotations.hmNew) }
  const onSaved = (rec: { id: string; quotationNumber?: string; status?: string }) => {
    setSaved({ id: rec.id, quotationNumber: rec.quotationNumber ?? '', status: rec.status ?? '' })
    window.history.replaceState(null, '', ROUTES.quotations.hmEdit(rec.id))
    qc.invalidateQueries({ queryKey: quotationKeys.detail(rec.id) })
    qc.invalidateQueries({ queryKey: quotationKeys.terms(rec.id) })
    qc.invalidateQueries({ queryKey: quotationKeys.warranties(rec.id) })
    qc.invalidateQueries({ queryKey: quotationKeys.objects(rec.id) })
    qc.invalidateQueries({ queryKey: quotationKeys.lists() })
    qc.invalidateQueries({ queryKey: hmKeys.all })
  }

  if (authLoading) return <PageSpinner label="Loading…" />
  if (!editing && !canCreate) return <ErrorState message="Access denied" description="You don't have permission to create H&M quotations." />

  if (editing) {
    const back = <div className="mt-4"><Button variant="secondary" onClick={() => router.push(ROUTES.quotations.detail(initialId as string))}>Back to quotation</Button></div>
    if (target.isError) return <><ErrorState message="Cannot open this quotation" description={(target.error as { status?: number })?.status === 404 ? 'This quotation was not found.' : 'The quotation could not be loaded.'} />{back}</>
    if (!target.data) return <PageSpinner label="Loading H&M quotation…" />
    const q = target.data
    if (q.insuranceType.code !== 'HM') return <><ErrorState message="Not a H&M quotation" description={`This quotation is ${q.insuranceType.name}; open it from its own editor.`} />{back}</>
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
      <div data-testid="hm-mode-banner" data-mode={saved ? 'edit' : 'create'} role="status"
        className={`flex flex-wrap items-center gap-2 rounded border px-3 py-2 text-xs ${saved ? 'border-[#93c4e5] bg-[#e8f4fd] text-[#123d6b]' : 'border-gray-200 bg-gray-50 text-gray-700'}`}>
        {saved ? <Pencil size={13} aria-hidden /> : <PlusCircle size={13} aria-hidden />}
        {saved
          ? <span><strong>Editing {saved.quotationNumber || 'saved quotation'}</strong>{saved.status ? ` · ${getQuotationStatusLabel(saved.status as never)}` : ''} — “Save changes” updates this quotation; no new quotation is created.</span>
          : <span><strong>New H&M quotation</strong> — nothing is saved until you press “Save quotation”.</span>}
        {saved && <Link href={ROUTES.quotations.detail(saved.id)} className="ml-auto inline-flex items-center gap-1 font-semibold underline"><ArrowLeft size={12} aria-hidden /> Back to quotation</Link>}
      </div>

      <ClientPrefillNotice state={prefillState} />
      <HmContextPanel ctx={ctx} onChange={onCtxChange} saved={saved} clients={clientsQ.data} clientsFailed={clientsQ.isError}
        insuranceTypes={typesQ.data?.filter((t) => !t.deletedAt)} typesLoading={typesQ.isLoading} hmType={hmType} selectedClient={selectedClient} />

      {savedQ.data
        ? <HmVoyageTypePanel quotation={savedQ.data} canEdit={can('quotation', 'update') && isStatusEditable(savedQ.data.status)} />
        : <p className="text-xs text-gray-500">Voyage Type can be set after the quotation is saved.</p>}

      <HmEditorContext.Provider value={{ clientId: ctx.clientId, pick }}>
        <TemplateWorkspace module={module} initialId={initialId} clientPrefill={prefill} onSaved={onSaved} onNew={startOver} />
      </HmEditorContext.Provider>
    </div>
  )
}
