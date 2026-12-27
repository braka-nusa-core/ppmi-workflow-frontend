// FILE: components/quotation-templates/hm/HmContextPanel.tsx
// "Client & insurance type" card — same structure, wording and test ids as the P&I panel
// (PniQuotationContextPanel): Existing/New client toggle, client selector or inline new-client form, stored-client
// summary, and the Insurance type selector. In the H&M workspace the type is H&M: it is pre-selected and the
// other types are listed but disabled (a H&M paper cannot be saved as another type). Fixed once saved.

'use client'

import type { HmClientContext } from '@/lib/quotation-templates/hm/context'
import type { Client } from '@/types/client'
import type { InsuranceType } from '@/types/insuranceTypes'

interface Props {
  ctx: HmClientContext
  onChange: (next: HmClientContext) => void
  clients: Client[] | undefined
  clientsFailed: boolean
  insuranceTypes: InsuranceType[] | undefined
  typesLoading: boolean
  /** The resolved InsuranceType whose code is 'CARGO'. */
  hmType: InsuranceType | undefined
  /** Set once the quotation is saved: client can be changed, insurance type is fixed. */
  saved: { quotationNumber: string; status: string } | null
  /** The client currently selected (existing-client mode) — its stored details are shown read-only. */
  selectedClient?: Client
}

export function HmContextPanel({ ctx, onChange, clients, clientsFailed, insuranceTypes, typesLoading, hmType, saved, selectedClient }: Props) {
  const set = (patch: Partial<HmClientContext>) => onChange({ ...ctx, ...patch })
  const setNew = (patch: Partial<HmClientContext['newClient']>) => onChange({ ...ctx, newClient: { ...ctx.newClient, ...patch } })
  const typeLabel = hmType ? hmType.name : ''

  return (
    <div className="card" data-testid="hm-context-panel">
      <div className="card-body space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold text-[#232b34]">Client &amp; insurance type</h2>
          {saved && <span className="text-[11px] text-gray-500">Saved as <strong>{saved.quotationNumber}</strong> · {saved.status}</span>}
        </div>

        {!saved && (
          <div role="group" aria-label="Client source" className="inline-flex rounded border border-gray-300 overflow-hidden text-xs">
            {(['existing', 'new'] as const).map((mode) => (
              <button key={mode} type="button" data-testid={`ctx-client-mode-${mode}`} aria-pressed={ctx.clientMode === mode}
                className={`px-3 py-1.5 ${ctx.clientMode === mode ? 'bg-navy-600 text-white' : 'bg-white'}`}
                onClick={() => set({ clientMode: mode })}>
                {mode === 'existing' ? 'Existing client' : 'New client'}
              </button>
            ))}
          </div>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          {(saved || ctx.clientMode === 'existing') ? (
            <label className="block text-xs">
              <span className="font-medium text-gray-700">Client</span>
              <select className="form-input w-full mt-1" data-testid="ctx-client-select" value={ctx.clientId} onChange={(e) => set({ clientId: e.target.value })}>
                <option value="">{clientsFailed ? 'Clients could not be loaded' : 'Select a client…'}</option>
                {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name} ({c.clientCode})</option>)}
              </select>
            </label>
          ) : (
            <>
              <label className="block text-xs"><span className="font-medium text-gray-700">Client name *</span>
                <input className="form-input w-full mt-1" data-testid="ctx-new-client-name" value={ctx.newClient.name} onChange={(e) => setNew({ name: e.target.value })} /></label>
              <label className="block text-xs"><span className="font-medium text-gray-700">Contact person</span>
                <input className="form-input w-full mt-1" value={ctx.newClient.contactPerson} onChange={(e) => setNew({ contactPerson: e.target.value })} /></label>
              <label className="block text-xs md:col-span-2"><span className="font-medium text-gray-700">Address</span>
                <input className="form-input w-full mt-1" value={ctx.newClient.address} onChange={(e) => setNew({ address: e.target.value })} /></label>
              <label className="block text-xs"><span className="font-medium text-gray-700">Phone</span>
                <input className="form-input w-full mt-1" value={ctx.newClient.phone} onChange={(e) => setNew({ phone: e.target.value })} /></label>
              <label className="block text-xs"><span className="font-medium text-gray-700">Email</span>
                <input className="form-input w-full mt-1" type="email" value={ctx.newClient.email} onChange={(e) => setNew({ email: e.target.value })} /></label>
            </>
          )}

          {(saved || ctx.clientMode === 'existing') && ctx.clientId && selectedClient && (
            <dl className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 rounded border border-gray-200 bg-gray-50 px-3 py-2 text-xs" data-testid="ctx-client-summary">
              {([['Client name', selectedClient.name], ['Address', selectedClient.address], ['Contact person', selectedClient.contactPerson], ['Phone', selectedClient.phone], ['Email', selectedClient.email]] as const).map(([label, value]) => (
                <div key={label}><dt className="text-[#9aa3ad]">{label}</dt><dd className="break-words">{value || <span className="text-gray-400">—</span>}</dd></div>
              ))}
              <p className="sm:col-span-2 text-[11px] text-gray-500">
                Choosing a client fills “The Insured” and “Address” in the document with these stored details — edit them in the document if the Insured differs from the client. The paper has no place for contact person, phone or email, so those stay on the client record only.
              </p>
            </dl>
          )}

          <label className="block text-xs">
            <span className="font-medium text-gray-700">Insurance type {saved ? '' : '*'}</span>
            {saved ? (
              <input className="form-input w-full mt-1" data-testid="ctx-insurance-type" value={typeLabel} disabled aria-label="Insurance type (fixed once saved)" />
            ) : (
              <select className="form-input w-full mt-1" data-testid="ctx-insurance-type" value={hmType?.id ?? ''} onChange={() => undefined}>
                {!hmType && <option value="">{typesLoading ? 'Loading…' : 'Hull & Machinery (HM) not found'}</option>}
                {(insuranceTypes ?? []).map((t) => <option key={t.id} value={t.id} disabled={t.id !== hmType?.id}>{t.name}</option>)}
              </select>
            )}
            {!saved && <span className="block text-[11px] text-gray-500 mt-0.5">This page creates Hull & Machinery quotations; other types have their own pages.</span>}
            {!typesLoading && !hmType && <span className="block text-[11px] text-[#8c1f1f] mt-0.5">A quotation cannot be created until the HM insurance type exists in the system.</span>}
          </label>
        </div>
      </div>
    </div>
  )
}
