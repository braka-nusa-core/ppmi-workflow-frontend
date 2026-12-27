// FILE: components/quotation-templates/hm/HmEditor.tsx
// H&M editor (left pane of TemplateWorkspace). Same visual pattern as the P&I / Cargo editors: a stack of cards,
// label-left / input-right rows, fixed paper wording as locked read-only rows. Six sections, in paper order:
// General information · Details of vessel · Terms & conditions · Warranties · Financial terms · Confirmation.
// `data-sync` keys match the preview's `data-preview-section` so focusing a field scrolls the document to it.

'use client'

import { Lock } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'
import { useWatch, type UseFormReturn } from 'react-hook-form'
import { useQuotationAdjusters, useQuotationSurveyors } from '@/hooks/useQuotationReferences'
import { useVesselPrefill } from '@/hooks/useVesselPrefill'
import { CargoClauseSelector } from '@/components/quotation-templates/cargo/CargoClauseSelector'
import { HM_BROKERAGE_SUFFIX, HM_DEFAULT_BROKERAGE_PERCENT, HM_INSURED_SUFFIX, HM_INTEREST, HM_TYPE_INSURANCE } from '@/lib/quotation-templates/hm/clauses'
import { hmFieldErrors } from '@/lib/quotation-templates/hm/format'
import { defaultInstallments, HM_INSTALLMENT_COUNT } from '@/lib/quotation-templates/hm/installments'
import type { HmFormData, HmTemplate } from '@/lib/quotation-templates/hm/types'
import { useHmEditorEnv } from './hmEditorContext'
import { HmWarrantyEditor, normFirm } from './HmWarrantyEditor'

function Row({ sync, label, caption, locked, hint, error, children }: { sync?: string; label?: string; caption?: string; locked?: boolean; hint?: string; error?: string; children: ReactNode }) {
  return (
    <div data-sync={sync} className="grid grid-cols-[210px_1fr] gap-3 py-2 border-b border-gray-100 last:border-0">
      <div className="text-xs font-semibold italic text-gray-700 leading-snug">
        {label}
        {(caption || locked) && <div className="not-italic font-normal text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">{locked && <Lock size={9} aria-hidden />} {caption}{locked ? ' · standard wording' : ''}</div>}
      </div>
      <div className="min-w-0">{children}{hint && !error && <p className="text-[11px] text-gray-500 mt-0.5">{hint}</p>}{error && <p className="text-[11px] text-[#8c1f1f] mt-0.5">{error}</p>}</div>
    </div>
  )
}
const Protected = ({ children }: { children: ReactNode }) => <div aria-readonly="true" className="rounded border border-gray-200 bg-gray-50 px-2.5 py-1.5 text-xs text-gray-700 select-text whitespace-pre-line">{children}</div>
const Card = ({ title, note, sync, children }: { title: string; note?: string; sync: string; children: ReactNode }) => (
  <section className="card" data-sync={sync}>
    <div className="card-header"><div><h3 className="text-sm font-semibold text-gray-800">{title}</h3>{note && <p className="text-[11px] text-gray-500 mt-0.5">{note}</p>}</div></div>
    <div className="card-body">{children}</div>
  </section>
)

const CURRENCIES = ['IDR', 'USD', 'SGD']

export function HmEditor({ template, form }: { template: HmTemplate; form: UseFormReturn<HmFormData> }) {
  const { register, setValue, control } = form
  const v = useWatch({ control }) as HmFormData
  const err = hmFieldErrors(v)
  const { clientId, pick } = useHmEditorEnv()
  const set = <K extends keyof HmFormData>(k: K, val: HmFormData[K]) => setValue(k as never, val as never, { shouldDirty: true, shouldValidate: false })
  const cls = (e?: string) => `form-input ${e ? 'error' : ''}`
  const vessel = v.vessel ?? {}
  const setVessel = (patch: Partial<HmFormData['vessel']>) => set('vessel', { ...vessel, ...patch } as HmFormData['vessel'])

  // The paper's default adjusters / surveyors are firms named on the paper; on a NEW quotation they are pre-selected
  // from the master data when found there (by name). Nothing is selected that does not exist in the master data.
  const adjQ = useQuotationAdjusters(); const surQ = useQuotationSurveyors()
  const applied = useRef(false)
  useEffect(() => {
    if (applied.current || !adjQ.data || !surQ.data || v.quotationNumber) return
    applied.current = true
    if ((v.adjusters ?? []).length || (v.surveyors ?? []).length) return
    const pick = (kind: 'ADJUSTER' | 'SURVEYOR', master: { id: string; name: string; deletedAt: string | null }[]) => {
      const paper = template.firmClauses.find((f) => f.kind === kind)?.paperFirms ?? []
      return paper.map((p) => master.find((m) => !m.deletedAt && normFirm(m.name) === normFirm(p))).filter((m): m is NonNullable<typeof m> => Boolean(m)).map((m) => ({ id: m.id, name: m.name }))
    }
    const a = pick('ADJUSTER', adjQ.data); const s = pick('SURVEYOR', surQ.data)
    if (a.length) set('adjusters', a)
    if (s.length) set('surveyors', s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [adjQ.data, surQ.data])

  // Choosing an existing client fills the paper's To / Attn (client name / contact person) — only fields that are still
  // empty are filled, so nothing the user typed is overwritten. (The Insured + Address are filled by the workspace.)
  const pickSeq = useRef(0)
  useEffect(() => {
    if (!pick || pick.seq === pickSeq.current) return
    pickSeq.current = pick.seq
    if (!form.getValues('recipient')) set('recipient', pick.name)
    if (!form.getValues('attentionTo') && pick.contactPerson) set('attentionTo', pick.contactPerson)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pick])

  // Client's existing vessels ("MANUAL / PILIHAN" on the paper): choosing one fills the vessel fields; all stay editable.
  const vesselPrefill = useVesselPrefill(clientId || undefined)

  const setInstallment = (i: number, patch: Partial<{ percentage: string; dueAfterDays: string }>) => set('installments', (v.installments ?? []).map((r, k) => (k === i ? { ...r, ...patch } : r)))
  const total = (v.installments ?? []).reduce((a, r) => a + (Number.isFinite(Number(r.percentage)) ? Number(r.percentage) : 0), 0)

  return (
    <div className="space-y-4">
      <Card title="1. General information" sync="general">
        <Row label="Quotation No." caption="No" hint="Assigned by the system when the quotation is first saved."><input className="form-input bg-gray-50" aria-label="Quotation No." {...register('quotationNumber')} readOnly placeholder="Generated on save" /></Row>
        <Row label="Date" caption="Date" error={err.quotationDate}><input type="date" className={`${cls(err.quotationDate)} w-44`} aria-label="Date" {...register('quotationDate')} /></Row>
        <Row label="To" caption="To"><input className="form-input" aria-label="To" {...register('recipient')} /></Row>
        <Row label="Attn" caption="Attn" hint="Printed after “Mr. / Ms”-style wording as you type it, e.g. “Mr. Budi Santoso”."><input className="form-input" aria-label="Attn" {...register('attentionTo')} /></Row>
        <Row label="Type insurance" caption="TYPE INSURANCE" locked><Protected>{HM_TYPE_INSURANCE}</Protected></Row>
        <Row label="The Insured" caption="THE INSURED"><input className="form-input" aria-label="The Insured" {...register('insured')} /><p className="text-[11px] text-gray-500 mt-1">Printed followed by “{HM_INSURED_SUFFIX}”</p></Row>
        <Row label="Address" caption="ADDRESS"><textarea className="form-input" rows={2} aria-label="Address" {...register('insuredAddress')} /></Row>
        <Row label="Sum Insured" caption="SUM INSURED" error={err.sumInsured ?? err.sumInsuredCurrency} hint="Plain number, up to 2 decimals (e.g. 25000000000).">
          <div className="flex items-start gap-2">
            <select className="form-input w-24" aria-label="Currency" value={CURRENCIES.includes(v.sumInsuredCurrency) ? v.sumInsuredCurrency : '__other'} onChange={(e) => set('sumInsuredCurrency', e.target.value === '__other' ? '' : e.target.value)}>
              {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}<option value="__other">Other…</option>
            </select>
            {!CURRENCIES.includes(v.sumInsuredCurrency) && <input className={`${cls(err.sumInsuredCurrency)} w-20 uppercase`} maxLength={3} aria-label="Other currency code" placeholder="e.g. EUR" {...register('sumInsuredCurrency')} />}
            <input className={`${cls(err.sumInsured)} text-right`} inputMode="decimal" aria-label="Sum insured amount" {...register('sumInsured')} />
          </div>
        </Row>
        <Row label="Interest" caption="INTEREST" locked><Protected>{HM_INTEREST.replace('\n', ' ')}</Protected></Row>
        <Row label="Periode" caption="PERIODE" hint="Printed as typed, e.g. “12 (twelve) months”."><input className="form-input" aria-label="Period" {...register('periodText')} /></Row>
        <Row label="Trading Warranty" caption="TRADING WARRANTY"><textarea className="form-input" rows={2} aria-label="Trading warranty" {...register('tradingWarranty')} /></Row>
      </Card>

      <Card title="2. Details of vessel" sync="vessel" note="Choose one of the client’s vessels, or type the details manually.">
        <Row label="Choose a vessel" caption="MANUAL / PILIHAN" hint={vesselPrefill.error ?? (clientId ? undefined : 'Select an existing client above to choose from its vessels.')}>
          <select className="form-input" aria-label="Choose a vessel" disabled={!clientId || vesselPrefill.loading} value={vessel.vesselId ?? ''}
            onChange={(e) => {
              const c = vesselPrefill.candidates.find((x) => x.vessel.id === e.target.value)
              if (!c) { setVessel({ vesselId: '' }); return }
              setVessel({ vesselId: c.vessel.id, name: c.vessel.name ?? '', type: c.vessel.vesselType ?? '', vesselClass: c.vessel.vesselClass ?? '', grossTonnage: c.vessel.grossTonnage?.toString() ?? '', yearOfBuild: c.vessel.builtYear?.toString() ?? '' })
            }}>
            <option value="">{vesselPrefill.loading ? 'Loading vessels…' : clientId ? (vesselPrefill.candidates.length ? 'Type manually / choose a vessel…' : 'No vessels found for this client') : 'Select a client first'}</option>
            {vesselPrefill.candidates.map((c) => <option key={c.vessel.id} value={c.vessel.id}>{c.vessel.name} · {c.statusLabel}</option>)}
          </select>
        </Row>
        <Row label="Name of Vessel" caption="Name of Vessel"><input className="form-input" aria-label="Name of Vessel" value={vessel.name ?? ''} onChange={(e) => setVessel({ name: e.target.value })} /></Row>
        <Row label="Type" caption="Type"><input className="form-input" aria-label="Vessel type" value={vessel.type ?? ''} onChange={(e) => setVessel({ type: e.target.value })} /></Row>
        <Row label="Class" caption="Class"><input className="form-input" aria-label="Class" value={vessel.vesselClass ?? ''} onChange={(e) => setVessel({ vesselClass: e.target.value })} /></Row>
        <Row label="GT" caption="GT" error={err.grossTonnage}><input className={cls(err.grossTonnage)} inputMode="decimal" aria-label="GT" value={vessel.grossTonnage ?? ''} onChange={(e) => setVessel({ grossTonnage: e.target.value })} /></Row>
        <Row label="Flag" caption="Flag"><input className="form-input" aria-label="Flag" value={vessel.flag ?? ''} onChange={(e) => setVessel({ flag: e.target.value })} /></Row>
        <Row label="YOB" caption="YOB" error={err.yearOfBuild}><input className={`${cls(err.yearOfBuild)} w-28`} inputMode="numeric" maxLength={4} aria-label="YOB" value={vessel.yearOfBuild ?? ''} onChange={(e) => setVessel({ yearOfBuild: e.target.value })} /></Row>
        <Row label="Construction" caption="Construction"><input className="form-input" aria-label="Construction" value={vessel.construction ?? ''} onChange={(e) => setVessel({ construction: e.target.value })} /></Row>
      </Card>

      <Card title="3. Terms & conditions" sync="terms" note="Choose one Institute Time Clause, then the additional perils clauses that print under it.">
        <Row label="Institute Time Clause" caption="TERMS & CONDITIONS · choose one">
          <fieldset className="space-y-2">
            <legend className="sr-only">Institute Time Clause</legend>
            {template.mainClauses.map((m) => (
              <label key={m.id} className="flex items-start gap-2 text-xs">
                <input type="radio" name="hm-main-clause" className="mt-0.5" checked={v.mainClause === m.id} onChange={() => set('mainClause', m.id)} />
                <span>{m.label}</span>
              </label>
            ))}
          </fieldset>
        </Row>
        <div className="py-2">
          <div className="text-xs font-semibold italic text-gray-700 mb-1.5">Additional perils clauses <span className="not-italic font-normal text-[10px] text-gray-400">list · editable / removable / replaceable</span></div>
          <CargoClauseSelector catalog={template.additionalClauses} items={v.clauses ?? []} onChange={(next) => set('clauses', next)} error={err.clauses} />
        </div>
      </Card>

      <Card title="4. Warranties" sync="warranties" note="The list can be replaced, extended or reduced. Adjuster and Surveyor firms come from the master data.">
        <HmWarrantyEditor template={template} items={v.warranties ?? []} adjusters={v.adjusters ?? []} surveyors={v.surveyors ?? []} error={err.warranties}
          onChange={(next) => set('warranties', next)} onFirms={(kind, next) => set(kind === 'ADJUSTER' ? 'adjusters' : 'surveyors', next)} />
      </Card>

      <Card title="5. Financial terms" sync="financial">
        <Row label="Deductible" caption="Deductible"><input className="form-input" aria-label="Deductible" {...register('deductibleText')} /></Row>
        <Row label="Premium Payment" caption="Premium Payment" error={err.installments}>
          <label className="flex items-center gap-2 text-xs mb-2"><input type="checkbox" checked={Boolean(v.premiumPaymentEnabled)} onChange={(e) => set('premiumPaymentEnabled', e.target.checked)} /> Print the premium payment installments (“4 Times Monthly Installment”)</label>
          {v.premiumPaymentEnabled && (
            <div className="space-y-1.5" data-testid="hm-installments">
              <table className="w-full text-xs">
                <thead><tr className="text-left text-gray-500"><th className="font-medium py-1 w-20">Installment</th><th className="font-medium py-1">Due after (days)</th><th className="font-medium py-1">Percentage (%)</th></tr></thead>
                <tbody>
                  {(v.installments ?? []).map((r, i) => (
                    <tr key={i}>
                      <td className="py-0.5">{i + 1}</td>
                      <td className="py-0.5 pr-2"><input className="form-input w-28 text-right" inputMode="numeric" aria-label={`Installment ${i + 1} due days`} value={r.dueAfterDays} onChange={(e) => setInstallment(i, { dueAfterDays: e.target.value })} /></td>
                      <td className="py-0.5"><input className="form-input w-28 text-right" inputMode="decimal" aria-label={`Installment ${i + 1} percentage`} value={r.percentage} onChange={(e) => setInstallment(i, { percentage: e.target.value })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="flex items-center gap-3 text-[11px]">
                <span className={Math.round(total * 100) === 10000 ? 'text-gray-600' : 'text-[#8c1f1f] font-semibold'}>Total {Number.isFinite(total) ? +total.toFixed(2) : '—'}% {Math.round(total * 100) === 10000 ? '' : '(must be 100%)'}</span>
                {(v.installments ?? []).length !== HM_INSTALLMENT_COUNT && <span className="text-[#8c1f1f]">Exactly {HM_INSTALLMENT_COUNT} installments are required.</span>}
                <button type="button" className="underline text-navy-600" onClick={() => set('installments', defaultInstallments())}>Reset to the paper’s default (4 × 25%)</button>
              </div>
            </div>
          )}
        </Row>
        <Row label="Rate (%)" caption="Rate" error={err.rate} hint="Percent with up to 2 decimals, e.g. 0.35 or 1.25."><div className="w-44"><input className={`${cls(err.rate)} text-right`} inputMode="decimal" aria-label="Rate (%)" {...register('rate')} /></div></Row>
        <Row label="Brokerage" caption="Brokerage" error={err.brokerage}>
          <label className="flex items-center gap-2 text-xs mb-1.5"><input type="checkbox" checked={Boolean(v.brokerageEnabled)} onChange={(e) => { set('brokerageEnabled', e.target.checked); if (e.target.checked && !v.brokerage?.trim()) set('brokerage', HM_DEFAULT_BROKERAGE_PERCENT) }} /> Print the Brokerage line</label>
          {v.brokerageEnabled && <div className="flex items-center gap-2"><div className="w-32"><input className={`${cls(err.brokerage)} text-right`} inputMode="decimal" aria-label="Brokerage (%)" {...register('brokerage')} /></div><span className="text-xs text-gray-600">% {HM_BROKERAGE_SUFFIX}</span></div>}
        </Row>
      </Card>

      <Card title="6. Confirmation and signatory" sync="confirmation">
        <Row label="Signed for and on behalf of" caption="CONFIRMATION" locked><Protected>PT. Pandi Proteksi Marine Indonesia</Protected></Row>
        <Row label="Signatory (PPMI)" caption="CONFIRMATION" locked><Protected>{template.signatory}</Protected></Row>
        <Row label="Confirmed & Accepted by (customer name)" caption="CONFIRMATION" hint="Leave empty to print the blank signature line."><input className="form-input" aria-label="Confirmed and accepted by" {...register('confirmedAcceptedBy')} /></Row>
      </Card>
    </div>
  )
}
