// FILE: components/quotation-templates/__tests__/pniSettingsRoundTrip.test.ts
// Create → save → reopen → edit for MSIG and Eagle through the REAL repository + codecs
// (createPniBackendModules). Only the HTTP layer is replaced by an in-memory FAKE backend that applies the
// documented P&I contract (docs/module-pni.md): null clears, declaredVesselCount only for FLEET (else 400),
// leaving FLEET clears the count. THIS IS A MOCK — it is not verification against the real API.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PniQuotationDetail } from '@/types/pni'

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- loosely-typed fake server rows
type Loose = Record<string, any>
const server = { seq: 0, rows: new Map<string, Loose>(), creates: [] as Loose[], updates: [] as Loose[] }

function backendError(message: string) { return Object.assign(new Error(message), { status: 400 }) }
function applyPni(row: Loose, pni: Loose = {}) {
  const scope = pni.vesselScope !== undefined ? pni.vesselScope : row.vesselScope
  if (pni.declaredVesselCount != null && scope !== 'FLEET') throw backendError('declaredVesselCount is only allowed when vesselScope is FLEET')
  for (const [k, v] of Object.entries(pni)) {
    if (k === 'clubCode') continue
    row[k] = k === 'referenceDate' && v ? `${v}T00:00:00.000Z` : v
  }
  if (pni.vesselScope !== undefined && pni.vesselScope !== 'FLEET' && pni.declaredVesselCount === undefined) row.declaredVesselCount = null
}
const blockDefaults = { inheritsFromBlockId: null, security: null, policyWordingReference: null, tradingArea: null, paymentWarrantyText: null, currency: 'USD', premiumBasis: 'PER_ANNUM', sortOrder: 0, details: null, deductibles: [], provisions: [], coverRestrictions: [] }
const vesselDefaults = { vesselType: null, imoNumber: null, vesselClass: null, classNotApplicable: false, grossTonnage: null, builtYear: null, flag: null, portOfRegistry: null, details: null, coverages: [] }

vi.mock('@/lib/api/pni', () => ({
  fetchPniQuotations: async () => [],
  fetchPniQuotation: async (id: string) => structuredClone(server.rows.get(id)),
  createPniQuotation: async (payload: Loose) => {
    server.creates.push(structuredClone(payload))
    const n = ++server.seq
    const row: Loose = {
      id: `pni-${n}`, quotationId: `q-${n}`, club: { id: 'c', code: payload.pni.clubCode, name: '' }, qsTemplate: null,
      referenceNumber: null, referenceDate: null, vesselScope: null, declaredVesselCount: null, coverType: null, premiumType: null,
      validityDays: null, assuredDomicile: null, broker: null, paymentTermsText: null, subjectivities: null, importantInformation: null,
      signatureName: null, signatureCity: null, signatureDate: null, details: null,
      quotation: { id: `q-${n}`, quotationNumber: `Q-${n}`, status: 'DRAFT', clientId: payload.quotation.clientId, insuranceTypeId: payload.quotation.insuranceTypeId, insured: payload.quotation.insured ?? null, templateVersion: payload.quotation.templateVersion, voyageType: payload.quotation.voyageType ?? null, client: { id: 'c1', name: 'Client' } },
      vessels: (payload.vessels ?? []).map((v: Loose, i: number) => ({ ...vesselDefaults, ...v, id: `v-${n}-${i}` })),
      insuranceBlocks: (payload.insuranceBlocks ?? []).map((b: Loose, i: number) => ({ ...blockDefaults, ...b, id: `b-${n}-${i}`, maximumInsured: b.maximumInsured == null ? null : String(b.maximumInsured), premium: String(b.premium ?? '0') })),
      provisions: [], installments: [], requiredDocuments: [], organizationRoles: [], coverRestrictions: [],
    }
    applyPni(row, payload.pni)
    server.rows.set(row.quotationId, row)
    return row
  },
  updatePniQuotation: async (id: string, payload: Loose) => {
    server.updates.push(structuredClone(payload))
    const row = server.rows.get(id)!
    applyPni(row, payload.pni)
    if (payload.quotation) for (const [k, v] of Object.entries(payload.quotation)) row.quotation[k] = v
    return row
  },
}))
vi.mock('@/lib/api/quotations', () => ({ updateQuotation: async () => ({}) }))

import { createPniBackendModules } from '../pniBackendModules'
import { createEagleSampleData } from '@/lib/quotation-templates/eagle/fixtures'
import { createMsigSampleData } from '@/lib/quotation-templates/msig/fixtures'
import { emptyClientContext, PniSaveError, type PniClientContext } from '@/lib/quotation-templates/shared/toPni'
import { emptySettings, settingsFromDetail, type PniQuotationSettings } from '@/lib/quotation-templates/shared/pniSettings'

// The "UI": the repository reads the context at save time and reports what it loaded — as TemplatePrototypeClient does.
let ctx: PniClientContext
const bridge = {
  get: () => ctx,
  loaded: (d: PniQuotationDetail) => { ctx = { ...ctx, clientId: 'c1', clientMode: 'existing', insuranceTypeId: 't1', settings: settingsFromDetail(d) } },
}
const modules = createPniBackendModules(bridge)
const fresh = (settings?: PniQuotationSettings): PniClientContext => ({ ...emptyClientContext(), clientId: 'c1', insuranceTypeId: 't1', ...(settings ? { settings } : { settings: undefined }) })
const FULL_SETTINGS: PniQuotationSettings = { referenceDate: '2026-11-18', premiumType: 'MUTUAL', coverType: 'FULL', vesselScope: 'FLEET', declaredVesselCount: '5', voyageType: 'SINGLE_VOYAGE' }

/** The only parts of a template module these tests use (MSIG and Eagle differ in their form-data type). */
interface TestModule {
  templateId: string
  repo(): {
    saveQuotation(i: { id?: string; templateId: string; templateVersion: string; data: unknown }): Promise<{ id: string }>
    getQuotation(id: string): Promise<{ data: unknown } | null>
  }
}
const cases: { name: string; mod: TestModule; data: () => unknown; reference: (d: unknown) => string; club: string }[] = [
  { name: 'MSIG', mod: modules.msig as unknown as TestModule, data: () => createMsigSampleData(), reference: (d) => (d as { reference: string }).reference, club: 'MSIG' },
  { name: 'Eagle', mod: modules.eagle as unknown as TestModule, data: () => createEagleSampleData(), reference: (d) => (d as { reference: string }).reference, club: 'EOM' },
]

beforeEach(() => { server.seq = 0; server.rows.clear(); server.creates = []; server.updates = [] })

describe.each(cases)('$name — create → save → reopen → edit (fake backend)', ({ mod, data, reference, club }) => {
  const repo = () => mod.repo()
  const save = (id: string | undefined, d: unknown) => repo().saveQuotation({ id, templateId: mod.templateId, templateVersion: '1', data: d })

  it('create sends the new fields in the contract positions; premiumType is not premiumBasis', async () => {
    ctx = fresh(FULL_SETTINGS)
    const saved = await save(undefined, data())
    const payload = server.creates[0]
    expect(payload.pni).toMatchObject({ clubCode: club, referenceDate: '2026-11-18', premiumType: 'MUTUAL', coverType: 'FULL', vesselScope: 'FLEET', declaredVesselCount: 5 })
    expect(payload.quotation.voyageType).toBe('SINGLE_VOYAGE')
    expect(payload.pni).not.toHaveProperty('premiumBasis')
    expect(JSON.stringify(payload.insuranceBlocks)).not.toContain('MUTUAL')
    expect(saved.id).toBe('q-1')
  })

  it('reopen shows the saved settings and keeps the paper data (incl. the reference NUMBER) unchanged', async () => {
    ctx = fresh(FULL_SETTINGS)
    const original = data()
    const saved = await save(undefined, original)
    ctx = fresh() // a fresh page: nothing in memory
    const reopened = await repo().getQuotation(saved.id)
    expect(ctx.settings).toEqual({ ...FULL_SETTINGS })
    expect(reference(reopened!.data)).toBe(reference(original))
  })

  it('edit: cover FULL→LIMITED and Fleet→Single patch exactly those fields; the count is not sent', async () => {
    ctx = fresh(FULL_SETTINGS)
    const saved = await save(undefined, data())
    const opened = (await repo().getQuotation(saved.id))!.data // opening loads the form data AND the settings
    ctx = { ...ctx, settings: { ...ctx.settings!, coverType: 'LIMITED', vesselScope: 'SINGLE', declaredVesselCount: '' } } // then the user edits
    await save(saved.id, opened)
    const patch = server.updates[0]
    expect(patch.pni).toMatchObject({ coverType: 'LIMITED', vesselScope: 'SINGLE', referenceDate: '2026-11-18', premiumType: 'MUTUAL' })
    expect(patch.pni).not.toHaveProperty('declaredVesselCount')
    expect(server.rows.get(saved.id)!.declaredVesselCount).toBeNull() // server cleared it
    expect(ctx.settings).toMatchObject({ coverType: 'LIMITED', vesselScope: 'SINGLE', declaredVesselCount: '' })
  })

  it('edit: clearing a saved value sends null for it (and only for it)', async () => {
    ctx = fresh(FULL_SETTINGS)
    const saved = await save(undefined, data())
    const opened = (await repo().getQuotation(saved.id))!.data
    ctx = { ...ctx, settings: { ...ctx.settings!, premiumType: '', voyageType: '' } }
    await save(saved.id, opened)
    expect(server.updates[0].pni.premiumType).toBeNull()
    expect(server.updates[0].quotation.voyageType).toBeNull()
    expect(server.updates[0].pni.coverType).toBe('FULL')
  })

  it('OLD quotation (saved without settings): payloads add nothing, reopen is empty, editing it keeps it that way', async () => {
    ctx = fresh(undefined) // a context from before these fields existed
    const saved = await save(undefined, data())
    for (const k of ['referenceDate', 'premiumType', 'coverType', 'vesselScope', 'declaredVesselCount']) expect(server.creates[0].pni).not.toHaveProperty(k)
    expect(server.creates[0].quotation).not.toHaveProperty('voyageType')

    ctx = fresh()
    await repo().getQuotation(saved.id)
    expect(ctx.settings).toEqual(emptySettings())
    await save(saved.id, (await repo().getQuotation(saved.id))!.data)
    for (const k of ['referenceDate', 'premiumType', 'coverType', 'vesselScope', 'declaredVesselCount']) expect(server.updates[0].pni).not.toHaveProperty(k)
    expect(server.updates[0].quotation).not.toHaveProperty('voyageType')
  })

  it('Fleet without a count is rejected before any request; a count without Fleet too', async () => {
    ctx = fresh({ ...emptySettings(), vesselScope: 'FLEET' })
    await expect(save(undefined, data())).rejects.toBeInstanceOf(PniSaveError)
    ctx = fresh({ ...emptySettings(), vesselScope: 'SINGLE', declaredVesselCount: '4' })
    await expect(save(undefined, data())).rejects.toBeInstanceOf(PniSaveError)
    expect(server.creates).toHaveLength(0)
  })
})
