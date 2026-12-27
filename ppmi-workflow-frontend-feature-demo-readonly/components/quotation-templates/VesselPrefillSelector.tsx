// FILE: components/quotation-templates/VesselPrefillSelector.tsx
// Vessel picker for the P&I template editors (MSIG / Eagle) — hybrid of the multi-select list and H&M's detail form.
//   1. Pick one or more of the client's registered vessels (multi-select, already-added ones are locked).
//   2. Each picked vessel opens an editable detail card (pre-filled, same fields as the quotation vessel).
//   3. "Enter vessel manually" opens a blank card for a vessel not registered under the client.
//   4. "Add to quotation" copies the reviewed values into the quotation as a snapshot (the client's vessel record is not changed).
// Only fields that exist on the P&I quotation vessel are shown (see VesselDraft).

'use client'

import { AlertCircle, CheckCircle2, PencilLine, Plus, X } from 'lucide-react'
import type { VesselCandidate } from '@/hooks/useVesselPrefill'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Spinner } from '@/components/ui/Spinner'
import type { VesselDraft, VesselDraftErrors } from '@/lib/quotation-templates/shared/vesselPrefill'

interface Props {
  candidates: VesselCandidate[]
  loading: boolean
  error: string | null
  selected: Set<string>
  addedVesselIds: Set<string>
  onSelectionChange: (ids: Set<string>) => void
  /** Editable drafts keyed by registered vessel id or manual-… id. */
  drafts: Record<string, VesselDraft>
  errors: Record<string, VesselDraftErrors>
  manualIds: string[]
  /** Eagle's paper has no port-of-registry column. */
  showPortOfRegistry: boolean
  onDraftChange: (id: string, patch: Partial<VesselDraft>) => void
  onAddManual: () => void
  onRemoveManual: (id: string) => void
  onAppend: () => void
}

const statusColor = (isActive: boolean): string =>
  isActive ? 'bg-green-100 text-green-700 border-green-200' : 'bg-yellow-100 text-yellow-700 border-yellow-200'

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="text-[11px] font-medium text-gray-600">{label}</span>
      {children}
      {error && <span className="block text-[11px] text-red-600 mt-0.5">{error}</span>}
    </label>
  )
}

function DraftCard({ id, title, badge, draft, errors, showPort, onChange, onRemove }: {
  id: string; title: string; badge: string; draft: VesselDraft; errors: VesselDraftErrors; showPort: boolean
  onChange: (id: string, patch: Partial<VesselDraft>) => void; onRemove?: () => void
}) {
  const input = (key: keyof VesselDraft, extra = '') => (
    <input
      className={`form-input mt-0.5 ${errors[key] ? 'border-red-400' : ''} ${extra}`}
      aria-label={`${title} ${key}`} value={draft[key]} onChange={(e) => onChange(id, { [key]: e.target.value })}
    />
  )
  return (
    <div className="rounded border border-blue-200 bg-blue-50/40 p-3" data-testid="vessel-draft-card" data-vessel-id={id}>
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 min-w-0">
          <PencilLine size={14} className="text-blue-600 flex-shrink-0" aria-hidden />
          <span className="text-sm font-medium text-gray-800 truncate">{draft.name.trim() || title}</span>
          <Badge variant="pending" className="text-[10px] px-1.5 py-0.5">{badge}</Badge>
        </div>
        {onRemove && (
          <Button type="button" size="sm" variant="ghost" icon={<X size={12} />} onClick={onRemove} aria-label={`Remove ${title}`}>Remove</Button>
        )}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-2">
        <Field label="Name of vessel *" error={errors.name}>{input('name')}</Field>
        <Field label="Type">{input('vesselType')}</Field>
        <Field label="Class">{input('vesselClass')}</Field>
        <Field label="GT" error={errors.grossTonnage}>{input('grossTonnage')}</Field>
        <Field label="Year built" error={errors.builtYear}>{input('builtYear')}</Field>
        <Field label="IMO number">{input('imoNumber')}</Field>
        <Field label="Flag">{input('flag')}</Field>
        {showPort && <Field label="Port of registry">{input('portOfRegistry')}</Field>}
      </div>
    </div>
  )
}

export function VesselPrefillSelector({
  candidates, loading, error, selected, addedVesselIds, onSelectionChange,
  drafts, errors, manualIds, showPortOfRegistry, onDraftChange, onAddManual, onRemoveManual, onAppend,
}: Props) {
  if (error) {
    return (
      <div className="card border-red-200 bg-red-50">
        <div className="card-body flex items-center gap-2 text-sm text-red-700">
          <AlertCircle size={16} className="flex-shrink-0" />
          {error}
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="card">
        <div className="card-body flex items-center justify-center gap-2 py-6">
          <Spinner size="sm" />
          <span className="text-sm text-gray-600">Loading vessel candidates…</span>
        </div>
      </div>
    )
  }

  const toggle = (id: string) => {
    if (addedVesselIds.has(id)) return // already in the quotation
    const next = new Set(selected)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    onSelectionChange(next)
  }

  const added = candidates.filter((c) => addedVesselIds.has(c.vessel.id))
  const available = candidates.filter((c) => !addedVesselIds.has(c.vessel.id))
  const pending = candidates.filter((c) => selected.has(c.vessel.id))
  const pendingCount = pending.length + manualIds.length

  return (
    <div className="card" data-testid="pni-vessel-selector">
      <div className="card-header flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-gray-800">Vessels</h3>
          <p className="text-xs text-gray-500 mt-0.5">Choose the client’s vessels, review their details, or enter a vessel manually. Nothing is saved until you save the quotation.</p>
        </div>
        <Button type="button" size="sm" variant="secondary" icon={<Plus size={12} />} onClick={onAddManual}>Enter vessel manually</Button>
      </div>

      <div className="card-body space-y-3">
        {added.length > 0 && (
          <div data-testid="vessels-added">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-1">In this quotation ({added.length})</div>
            <div className="flex flex-wrap gap-1.5">
              {added.map((c) => (
                <span key={c.vessel.id} className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-xs text-green-800">
                  <CheckCircle2 size={12} aria-hidden /> {c.vessel.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div data-testid="vessels-available">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500 mb-1">Available vessels ({available.length})</div>
          {candidates.length === 0 ? (
            <p className="text-sm text-gray-600 rounded bg-gray-50 px-3 py-2">No registered vessels found for this client — use “Enter vessel manually”.</p>
          ) : available.length === 0 ? (
            <p className="text-sm text-gray-600 rounded bg-gray-50 px-3 py-2">All of the client’s vessels are already in this quotation.</p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {available.map((c) => {
                const isSelected = selected.has(c.vessel.id)
                return (
                  <button
                    key={c.vessel.id} type="button" onClick={() => toggle(c.vessel.id)} aria-pressed={isSelected}
                    className={`flex items-start gap-2.5 p-2.5 rounded border text-left transition-colors ${isSelected ? 'bg-blue-50 border-blue-300' : 'bg-white border-gray-200 hover:bg-gray-50'}`}
                  >
                    <div className="flex-shrink-0 pt-0.5">
                      {isSelected ? <CheckCircle2 size={16} className="text-blue-600" /> : <div className="w-4 h-4 rounded-full border-2 border-gray-300" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-gray-800 truncate">{c.vessel.name}</div>
                      <div className="text-xs text-gray-500 truncate">
                        {[c.vessel.vesselType, c.vessel.builtYear && `Built ${c.vessel.builtYear}`, c.vessel.grossTonnage && `GT ${c.vessel.grossTonnage}`, c.policy.policyNumber && `Policy ${c.policy.policyNumber}`].filter(Boolean).join(' · ')}
                      </div>
                    </div>
                    <div className={`flex-shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded border ${statusColor(c.isLikelyActive)}`}>{c.statusLabel}</div>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {pendingCount > 0 && (
          <div className="space-y-2" data-testid="vessels-review">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-gray-500">Review before adding ({pendingCount})</div>
            {pending.map((c) => (
              <DraftCard
                key={c.vessel.id} id={c.vessel.id} title={c.vessel.name ?? 'Vessel'} badge="Registered"
                draft={drafts[c.vessel.id]} errors={errors[c.vessel.id] ?? {}} showPort={showPortOfRegistry} onChange={onDraftChange}
                onRemove={() => toggle(c.vessel.id)}
              />
            ))}
            {manualIds.map((id, i) => (
              <DraftCard
                key={id} id={id} title={`Manual vessel ${i + 1}`} badge="Manual"
                draft={drafts[id]} errors={errors[id] ?? {}} showPort={showPortOfRegistry} onChange={onDraftChange}
                onRemove={() => onRemoveManual(id)}
              />
            ))}
          </div>
        )}
      </div>

      {pendingCount > 0 && (
        <div className="border-t border-gray-200 px-4 py-3 bg-gray-50 rounded-b flex items-center justify-between">
          <span className="text-xs text-gray-600">{pendingCount} vessel{pendingCount !== 1 ? 's' : ''} to add</span>
          <Button type="button" size="sm" onClick={onAppend} className="bg-blue-600 hover:bg-blue-700 text-white">Add to quotation</Button>
        </div>
      )}
    </div>
  )
}
