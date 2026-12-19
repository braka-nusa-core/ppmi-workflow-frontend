// FILE: components/quotation-templates/PniQuotationSettingsPanel.tsx
// The P&I quotation settings no insurer paper prints: Our Reference date, Premium Type, Cover Type,
// Vessel Scope (+ declared vessel count for a Fleet) and Voyage Type. Sits under the client panel and is
// saved with the quotation (see lib/quotation-templates/shared/pniSettings.ts for the field mapping).
// Cover Type also loads the club's template for that cover from the backend (GET /pni/clubs/:code/template?coverType=…).
// The paper's own wording does NOT switch by cover type yet — Conditions / Survey Warranty are pending business confirmation.
'use client'

import { usePniClubTemplate } from '@/hooks/usePni'
import {
  COVER_TYPE_LABELS, PREMIUM_TYPE_LABELS, VESSEL_SCOPE_LABELS, VOYAGE_TYPE_LABELS,
  settingsIssues, type PniQuotationSettings,
} from '@/lib/quotation-templates/shared/pniSettings'
import type { PniCoverType } from '@/types/pni'

interface Props {
  clubCode: string
  settings: PniQuotationSettings
  onChange: (next: PniQuotationSettings) => void
}

function Select<T extends string>({ label, testId, value, options, onChange }: {
  label: string; testId: string; value: T | ''; options: Record<T, string>; onChange: (v: T | '') => void
}) {
  return (
    <label className="block text-xs">
      <span className="font-medium text-gray-700">{label}</span>
      <select className="form-input w-full mt-1" data-testid={testId} value={value} onChange={(e) => onChange(e.target.value as T | '')}>
        <option value="">Not set</option>
        {(Object.keys(options) as T[]).map((k) => <option key={k} value={k}>{options[k]}</option>)}
      </select>
    </label>
  )
}

export function PniQuotationSettingsPanel({ clubCode, settings: s, onChange }: Props) {
  const set = (patch: Partial<PniQuotationSettings>) => onChange({ ...s, ...patch })
  const cover: PniCoverType | undefined = s.coverType || undefined
  // Only asks the backend once a cover is chosen (no cover → no request).
  const tplQ = usePniClubTemplate(cover ? clubCode : undefined, cover)
  const issues = settingsIssues(s)
  const first = tplQ.data?.[0]

  return (
    <div className="card" data-testid="pni-settings-panel">
      <div className="card-body space-y-3">
        <h2 className="text-sm font-semibold text-[#232b34]">Quotation settings</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="block text-xs">
            <span className="font-medium text-gray-700">Our Reference date</span>
            <input type="date" className="form-input w-full mt-1" data-testid="set-reference-date" value={s.referenceDate} onChange={(e) => set({ referenceDate: e.target.value })} />
            <span className="text-[10px] text-gray-400">The reference number is entered in the document.</span>
          </label>
          <Select label="Premium Type" testId="set-premium-type" value={s.premiumType} options={PREMIUM_TYPE_LABELS} onChange={(v) => set({ premiumType: v })} />
          <Select label="Voyage Type" testId="set-voyage-type" value={s.voyageType} options={VOYAGE_TYPE_LABELS} onChange={(v) => set({ voyageType: v })} />
          <Select label="Cover Type" testId="set-cover-type" value={s.coverType} options={COVER_TYPE_LABELS} onChange={(v) => set({ coverType: v })} />
          <Select label="Vessel Scope" testId="set-vessel-scope" value={s.vesselScope} options={VESSEL_SCOPE_LABELS}
            onChange={(v) => set({ vesselScope: v, ...(v === 'FLEET' ? {} : { declaredVesselCount: '' }) })} />
          {s.vesselScope === 'FLEET' && (
            <label className="block text-xs">
              <span className="font-medium text-gray-700">Declared vessel count *</span>
              <input type="number" min={1} step={1} inputMode="numeric" className="form-input w-full mt-1" data-testid="set-declared-count"
                value={s.declaredVesselCount} onChange={(e) => set({ declaredVesselCount: e.target.value })} />
            </label>
          )}
        </div>

        {issues.length > 0 && (
          <ul className="text-[11px] text-[#8c1f1f] list-disc pl-4" role="alert" data-testid="set-issues">{issues.map((i) => <li key={i}>{i}</li>)}</ul>
        )}

        <p className="text-[11px] text-gray-500" data-testid="set-template-info" role="status">
          {!cover ? 'Choose a cover type to see the template stored for it.'
            : tplQ.isLoading ? 'Loading the template for this cover…'
            : tplQ.isError ? 'The template for this cover could not be loaded.'
            : first ? <>Template for <strong>{COVER_TYPE_LABELS[cover]}</strong>: <strong>{first.name}</strong>{first.templateVersion ? ` (${first.templateVersion})` : ''} · {first.coverType ? COVER_TYPE_LABELS[first.coverType] : 'generic, fits both covers'}.</>
            : <>No template is stored for <strong>{COVER_TYPE_LABELS[cover]}</strong> yet.</>}
          {' '}The document wording does not switch by cover type yet (pending business confirmation).
        </p>
      </div>
    </div>
  )
}
