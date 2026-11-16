// FILE: components/quotation-templates/cargo/CargoEditor.tsx
// Cargo editor (left pane of TemplateWorkspace). Same visual pattern as the P&I editors: a stack of cards (header +
// body), label-left / input-right rows, fixed paper wording shown as locked read-only rows. Sections follow the paper
// top-to-bottom; `data-sync` keys match the preview's `data-preview-section` so focusing a field scrolls the document.

'use client'

import { Lock } from 'lucide-react'
import type { ReactNode } from 'react'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import { INSURED_SUFFIX } from '@/lib/quotation-templates/cargo/buildDocument'
import { DEFAULT_BROKERAGE_PERCENT } from '@/lib/quotation-templates/cargo/fixtures'
import { cargoFieldErrors } from '@/lib/quotation-templates/cargo/format'
import type { CargoFormData, CargoInstituteClause, CargoTemplate } from '@/lib/quotation-templates/cargo/types'
import { CargoClauseSelector } from './CargoClauseSelector'

/** One editor row: paper label (+ the printed paper caption underneath) on the left, input on the right. */
function Row({ sync, label, caption, locked, hint, error, children }: { sync?: string; label?: string; caption?: string; locked?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div data-sync={sync} className="grid grid-cols-[210px_1fr] gap-3 py-2 border-b border-gray-100 last:border-0">
      <div className="text-xs font-semibold italic text-gray-700 leading-snug">
        {label}
        {(caption || locked) && (
          <div className="not-italic font-normal text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
            {locked && <Lock size={9} aria-hidden />} {caption}{locked ? ' · standard wording' : ''}
          </div>
        )}
      </div>
      <div className="min-w-0">
        {children}
        {hint && !error && <p className="text-[11px] text-gray-500 mt-0.5">{hint}</p>}
        {error && <p className="text-[11px] text-[#8c1f1f] mt-0.5">{error}</p>}
      </div>
    </div>
  )
}

const Protected = ({ children }: { children: ReactNode }) => (
  <div aria-readonly="true" className="rounded border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs text-gray-700 select-text">{children}</div>
)

const Card = ({ title, note, sync, children }: { title: string; note?: string; sync: string; children: ReactNode }) => (
  <section className="card" data-sync={sync}>
    <div className="card-header">
      <div>
        <h3 className="text-sm font-semibold text-gray-800">{title}</h3>
        {note && <p className="text-[11px] text-gray-500 mt-0.5">{note}</p>}
      </div>
    </div>
    <div className="card-body">{children}</div>
  </section>
)

export function CargoEditor({ template, form }: { template: CargoTemplate; form: UseFormReturn<CargoFormData> }) {
  const { register, setValue, control } = form
  const v = useWatch({ control }) as CargoFormData
  const err = cargoFieldErrors(v)
  const set = <K extends keyof CargoFormData>(k: K, val: CargoFormData[K]) => setValue(k as never, val as never, { shouldDirty: true, shouldValidate: false })
  const cls = (e?: string) => `form-input ${e ? 'error' : ''}`

  return (
    <div className="space-y-4">
      <Card title="Quotation slip" sync="toAttn">
        <Row label="Quotation No." caption="No" hint="Assigned by the system when the quotation is first saved.">
          <input className="form-input bg-gray-50" aria-label="Quotation No." {...register('quotationNumber')} readOnly placeholder="Generated on save" />
        </Row>
        <Row label="Date" caption="Date" error={err.quotationDate}><input type="date" className={`${cls(err.quotationDate)} w-44`} aria-label="Date" {...register('quotationDate')} /></Row>
        <Row label="To" caption="To"><input className="form-input" aria-label="To" {...register('recipient')} /></Row>
        <Row label="Attn" caption="Attn"><input className="form-input" aria-label="Attn" {...register('attentionTo')} /></Row>
      </Card>

      <Card title="Insurance information" sync="info">
        <Row label="Type insurance" caption="TYPE INSURANCE" locked><Protected>Marine Cargo Insurance</Protected></Row>
        <Row label="The Insured" caption="THE INSURED">
          <input className="form-input" aria-label="The Insured" {...register('insured')} />
          <p className="text-[11px] text-gray-500 mt-1">Printed followed by “{INSURED_SUFFIX}”.</p>
        </Row>
        <Row label="Address" caption="ADDRESS"><textarea className="form-input" rows={2} aria-label="Address" {...register('insuredAddress')} /></Row>
        <Row label="Interest Insured" caption="INTEREST INSURED"><textarea className="form-input" rows={2} aria-label="Interest Insured" {...register('interestInsured')} /></Row>
        <Row label="Sum Insured" caption="SUM INSURED" error={err.sumInsured ?? err.sumInsuredCurrency} hint="Plain number, up to 2 decimals (e.g. 1250000.50).">
          <div className="flex items-start gap-2">
            <input className={`${cls(err.sumInsuredCurrency)} w-20 uppercase`} maxLength={3} aria-label="Currency" {...register('sumInsuredCurrency')} />
            <input className={`${cls(err.sumInsured)} text-right`} inputMode="decimal" aria-label="Sum insured amount" {...register('sumInsured')} />
          </div>
        </Row>
        <Row label="Voyage — From (area)" caption="VOYAGE · FROM"><input className="form-input" aria-label="Voyage from" {...register('voyageFrom')} /></Row>
        <Row label="Voyage — To (area)" caption="VOYAGE · TO"><input className="form-input" aria-label="Voyage to" {...register('voyageTo')} /></Row>
        <Row label="ETD" caption="SAILING DATE · ETD" error={err.etd}><input type="date" className={`${cls(err.etd)} w-44`} aria-label="ETD" {...register('etd')} /></Row>
        <Row label="ETA" caption="SAILING DATE · ETA" error={err.eta}><input type="date" className={`${cls(err.eta)} w-44`} aria-label="ETA" {...register('eta')} /></Row>
        <Row label="Conveyance" caption="CONVEYANCE"><input className="form-input" aria-label="Conveyance" {...register('conveyance')} /></Row>
        <Row label="Rate (%)" caption="Rate" error={err.rate} hint="Percent with up to 2 decimals, e.g. 0.75 or 1.25.">
          <div className="w-44"><input className={`${cls(err.rate)} text-right`} inputMode="decimal" aria-label="Rate (%)" {...register('rate')} /></div>
        </Row>
        <Row label="Deductible" caption="Deductible" hint="Printed as typed, e.g. “1% of claim amount”."><input className="form-input" aria-label="Deductible" {...register('deductibleText')} /></Row>
      </Card>

      <Card title="Terms & conditions" sync="terms" note="Choose one Institute Cargo Clause (required before submitting), then the additional clauses that print under it.">
        <Row label="Institute Cargo Clause" caption="TERMS & CONDITIONS">
          <fieldset className="space-y-1.5">
            <legend className="sr-only">Institute Cargo Clause</legend>
            {template.mainClauses.map((m) => (
              <label key={m.code} className="flex items-center gap-2 text-xs">
                <input type="radio" name="cargo-main-clause" checked={v.instituteCargoClause === m.code} onChange={() => set('instituteCargoClause', m.code as CargoInstituteClause)} />
                {m.label}
              </label>
            ))}
          </fieldset>
        </Row>
        <div className="py-2">
          <div className="text-xs font-semibold italic text-gray-700 mb-1.5">Additional clauses <span className="not-italic font-normal text-[10px] text-gray-400">list · removable / editable</span></div>
          <CargoClauseSelector catalog={template.additionalClauses} items={v.clauses ?? []} onChange={(next) => set('clauses', next)} error={err.clauses} />
        </div>
      </Card>

      <Card title="Brokerage, insurance line & confirmation" sync="brokerage">
        <Row label="Brokerage" caption="Brokerage" sync="brokerage" error={err.brokerage}>
          <label className="flex items-center gap-2 text-xs mb-1.5">
            <input type="checkbox" checked={Boolean(v.brokerageVisible)} onChange={(e) => { set('brokerageVisible', e.target.checked); if (e.target.checked && !v.brokerage?.trim()) set('brokerage', DEFAULT_BROKERAGE_PERCENT) }} />
            Print the Brokerage line (“… (Exclude VAT)”)
          </label>
          {v.brokerageVisible && <div className="flex items-center gap-2"><div className="w-32"><input className={`${cls(err.brokerage)} text-right`} inputMode="decimal" aria-label="Brokerage (%)" {...register('brokerage')} /></div><span className="text-xs text-gray-600">% (Exclude VAT)</span></div>}
        </Row>
        <Row label="Insurance line (optional)" caption="Insurance" sync="insurance" hint="Printed as “Insurance …” above CONFIRMATION. Leave empty to omit.">
          <input className="form-input" aria-label="Insurance line" {...register('insuranceLabelValue')} />
        </Row>
        <Row label="Confirmed & Accepted by (customer name)" caption="CONFIRMATION" sync="confirmation" hint="Leave empty to print the blank signature line.">
          <input className="form-input" aria-label="Confirmed and accepted by" {...register('confirmedAcceptedBy')} />
        </Row>
        <Row label="Signed for PPMI by" caption="CONFIRMATION" sync="confirmation" locked><Protected>{template.signatory}</Protected></Row>
      </Card>
    </div>
  )
}
