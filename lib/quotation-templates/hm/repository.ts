// FILE: lib/quotation-templates/hm/repository.ts
// H&M ⇄ backend. Save is a resumable state machine (the backend has no single "create everything" endpoint):
//   1. POST|PATCH /quotations                      base fields
//   2. POST|PATCH /hm/quotations/:id               vesselType, tradingWarranty, flags, installments, adjuster/surveyor ids
//   3. GET + POST|PATCH|DELETE /quotations/:id/terms        Institute Time Clause, additional perils, firm-clause wording
//   4. GET + POST|PATCH|DELETE /quotations/:id/warranties   plain warranties
//   5. GET + POST|PATCH|DELETE /quotations/:id/objects      the vessel block
// Guarantees (same strategy as Cargo): one in-flight save; the id of a half-created quotation is remembered so a retry
// RESUMES it; steps 3–5 re-read live rows and apply only the difference (retries never duplicate); every input is
// validated before the first request; edits the backend cannot store are reported, not ignored.

import { fetchHmQuotation, createHmQuotation, updateHmQuotation } from '@/lib/api/hm'
import { createQuotation, fetchQuotation, fetchQuotations, quotationObjectsApi, quotationTermsApi, quotationWarrantiesApi, updateQuotation } from '@/lib/api/quotations'
import type { SavedTemplateQuotation, TemplateRepository, TemplateSaveInput } from '@/lib/quotation-templates/shared/repositoryTypes'
import type { HmQuotationDetail } from '@/types/hm'
import type { Quotation } from '@/types/quotation'
import type { HmContextBridge } from './context'
import { createBlankHmData } from './fixtures'
import { hmFieldErrors } from './format'
import { buildBaseCreatePayload, buildBaseUpdatePayload, buildFormData, buildHmPayload, HmMappingError, HM_VESSEL_OBJECT_TYPE, isVesselEmpty, vesselToObjectData } from './mapping'
import { joinFirmText, planHmTerms, planHmWarranties } from './plan'
import { HM_TEMPLATE, HM_TEMPLATE_ID } from './template'
import type { HmFormData, HmTemplate } from './types'

const errMsg = (e: unknown): string => (e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e))
const isNotFound = (e: unknown): boolean => (e as { status?: number } | null)?.status === 404

/** A save that stopped half-way. The quotation exists (`quotationId`); pressing Save again resumes it. */
export class HmPartialSaveError extends Error {
  constructor(message: string, public readonly quotationId: string, public readonly quotationNumber: string) { super(message); this.name = 'HmPartialSaveError' }
}

interface Progress { quotationId: string; quotationNumber: string; original: Quotation; hmDone: boolean }

/** Firm-clause wording is stored as "intro\nclosing": make sure the editor's text can never contain a newline. */
const normalise = (d: HmFormData): HmFormData => ({ ...d, warranties: d.warranties.map((w) => (w.kind === 'text' ? w : { ...w, intro: joinFirmText(w.intro, w.closing).split('\n')[0], closing: joinFirmText(w.intro, w.closing).split('\n')[1] ?? '' })) })

export class HmTemplateRepository implements TemplateRepository<HmFormData, HmTemplate> {
  readonly persistence = 'backend' as const
  private inflight: Promise<SavedTemplateQuotation<HmFormData>> | null = null
  private progress: Progress | null = null
  private cache = new Map<string, { quotation: Quotation; hm: HmQuotationDetail }>()

  constructor(private readonly bridge: HmContextBridge) {}

  /** Forget a half-finished create (the user chose “New blank”). The DRAFT it left behind stays in the quotation list. */
  discardProgress(): void { this.progress = null }

  async getTemplate(_templateId?: string, version?: string): Promise<HmTemplate | null> {
    if (version && version !== HM_TEMPLATE.templateVersion) return null
    return HM_TEMPLATE
  }

  async listQuotations(): Promise<SavedTemplateQuotation<HmFormData>[]> {
    const items = await fetchQuotations()
    return items.filter((q) => q.hmQuotation !== null && q.hmQuotation !== undefined).map((q) => ({
      id: q.id, templateId: HM_TEMPLATE_ID, templateVersion: q.templateVersion || HM_TEMPLATE.templateVersion,
      data: { ...createBlankHmData(), quotationNumber: q.quotationNumber, insured: q.insured ?? '' },
      savedAt: q.updatedAt ?? q.createdAt, quotationNumber: q.quotationNumber, status: q.status,
    }))
  }

  async getQuotation(id: string): Promise<SavedTemplateQuotation<HmFormData> | null> {
    this.progress = null
    try { return await this.load(id) } catch (e) { if (isNotFound(e)) return null; throw e }
  }

  saveQuotation(input: TemplateSaveInput<HmFormData>): Promise<SavedTemplateQuotation<HmFormData>> {
    if (this.inflight) return this.inflight
    const run = this.doSave(input).finally(() => { this.inflight = null })
    this.inflight = run
    return run
  }

  // ─── internals ───
  private async load(id: string): Promise<SavedTemplateQuotation<HmFormData>> {
    const [quotation, hm, terms, warranties, objects] = await Promise.all([fetchQuotation(id), fetchHmQuotation(id), quotationTermsApi.list(id), quotationWarrantiesApi.list(id), quotationObjectsApi.list(id)])
    this.cache.set(id, { quotation, hm })
    this.bridge.loaded({ quotationId: id, quotationNumber: quotation.quotationNumber, status: quotation.status, clientId: quotation.clientId })
    return {
      id, templateId: HM_TEMPLATE_ID, templateVersion: quotation.templateVersion || HM_TEMPLATE.templateVersion,
      data: buildFormData({ quotation, hm, terms, warranties, objects }),
      savedAt: quotation.updatedAt ?? quotation.createdAt, quotationNumber: quotation.quotationNumber, status: quotation.status,
    }
  }

  private async doSave(input: TemplateSaveInput<HmFormData>): Promise<SavedTemplateQuotation<HmFormData>> {
    const data = normalise(input.data)
    const fieldErrors = Object.values(hmFieldErrors(data))
    if (fieldErrors.length) throw new Error(`Fix before saving: ${fieldErrors.join(' ')}`)
    const ctx = this.bridge.get()
    const resumed = input.id ? null : this.progress
    const version = input.templateVersion || HM_TEMPLATE.templateVersion
    const existingId = input.id ?? resumed?.quotationId
    let original: Quotation | undefined = input.id ? this.cache.get(input.id)?.quotation : resumed?.original
    if (existingId && !original) original = (await fetchQuotation(existingId)) as Quotation

    // all payloads are built (and validated) before the first request
    let createPayload: ReturnType<typeof buildBaseCreatePayload> | null = null
    let updatePayload: ReturnType<typeof buildBaseUpdatePayload> | null = null
    try {
      if (!existingId) {
        if (!ctx.insuranceTypeId) throw new HmMappingError(['The Hull & Machinery insurance type (code HM) could not be found, so a quotation cannot be created yet.'])
        createPayload = buildBaseCreatePayload(data, ctx, ctx.insuranceTypeId, version)
      } else updatePayload = buildBaseUpdatePayload(data, ctx, version, original as Quotation)
    } catch (e) { if (e instanceof HmMappingError) throw new Error(e.messages.join(' ')); throw e }

    // 1. base quotation
    let id = existingId
    let number = original?.quotationNumber ?? ''
    if (createPayload) {
      const created = await createQuotation(createPayload)
      id = created.id; number = created.quotationNumber; original = created
      this.progress = { quotationId: id, quotationNumber: number, original: created, hmDone: false }
      this.bridge.loaded({ quotationId: id, quotationNumber: number, status: created.status, clientId: created.clientId })
    } else if (updatePayload && Object.keys(updatePayload).length) {
      try { await updateQuotation(id as string, updatePayload) } catch (e) { throw input.id ? new Error(errMsg(e)) : this.partial(id as string, number, 'the quotation details', e, true) }
    }
    const quotationId = id as string

    // 2. H&M detail
    try {
      const exists = Boolean(input.id) || (this.progress?.hmDone ?? false) || (resumed ? await this.hmExists(quotationId) : false)
      if (exists) {
        const cur = this.cache.get(quotationId)?.hm ?? (await fetchHmQuotation(quotationId))
        const payload = buildHmPayload(data, cur)
        if (Object.keys(payload).length) await updateHmQuotation(quotationId, payload)
      } else await createHmQuotation(quotationId, buildHmPayload(data, null))
      if (this.progress) this.progress.hmDone = true
    } catch (e) {
      if (e instanceof HmMappingError) throw new Error(e.messages.join(' '))
      throw this.partial(quotationId, number, 'the H&M details', e, !input.id)
    }

    // 3–5. clauses, warranties, vessel — each re-reads live rows and applies only the difference
    const failures: string[] = []; let total = 0
    const run = async (label: string, work: () => Promise<{ ops: number; failed: string[] }>) => {
      try { const r = await work(); total += r.ops; failures.push(...r.failed.map((f) => `${label}: ${f}`)) } catch (e) { total += 1; failures.push(`${label}: ${errMsg(e)}`) }
    }
    await run('clauses', async () => {
      const ops = planHmTerms({ mainClause: data.mainClause, clauses: data.clauses, warranties: data.warranties }, await quotationTermsApi.list(quotationId))
      const failed: string[] = []
      for (const op of ops) {
        try {
          if (op.kind === 'create') await quotationTermsApi.create(quotationId, op.payload)
          else if (op.kind === 'update') await quotationTermsApi.update(quotationId, op.id, op.payload)
          else await quotationTermsApi.remove(quotationId, op.id)
        } catch (e) { failed.push(errMsg(e)) }
      }
      return { ops: ops.length, failed }
    })
    await run('warranties', async () => {
      const ops = planHmWarranties(data.warranties, await quotationWarrantiesApi.list(quotationId))
      const failed: string[] = []
      for (const op of ops) {
        try {
          if (op.kind === 'create') await quotationWarrantiesApi.create(quotationId, op.payload)
          else if (op.kind === 'update') await quotationWarrantiesApi.update(quotationId, op.id, op.payload)
          else await quotationWarrantiesApi.remove(quotationId, op.id)
        } catch (e) { failed.push(errMsg(e)) }
      }
      return { ops: ops.length, failed }
    })
    await run('vessel', async () => {
      const live = (await quotationObjectsApi.list(quotationId)).filter((o) => o.objectType === HM_VESSEL_OBJECT_TYPE)
      const [current, ...extra] = live
      const failed: string[] = []; let ops = 0
      const attempt = async (fn: () => Promise<unknown>) => { ops += 1; try { await fn() } catch (e) { failed.push(errMsg(e)) } }
      if (isVesselEmpty(data.vessel)) { for (const o of live) await attempt(() => quotationObjectsApi.remove(quotationId, o.id)) }
      else {
        const desired = vesselToObjectData(data.vessel)
        if (!current) await attempt(() => quotationObjectsApi.create(quotationId, { objectType: HM_VESSEL_OBJECT_TYPE, data: desired }))
        else if (JSON.stringify(sortKeys(current.data)) !== JSON.stringify(sortKeys(desired))) await attempt(() => quotationObjectsApi.update(quotationId, current.id, { data: desired }))
        for (const o of extra) await attempt(() => quotationObjectsApi.remove(quotationId, o.id))
      }
      return { ops, failed }
    })
    if (failures.length) throw this.partial(quotationId, number, `${failures.length} of ${total} change${total > 1 ? 's' : ''} (${failures[0]})`, new Error(failures.join('; ')), !input.id, true)

    this.progress = null
    return this.load(quotationId)
  }

  private async hmExists(quotationId: string): Promise<boolean> {
    try { await fetchHmQuotation(quotationId); return true } catch (e) { if (isNotFound(e)) return false; throw e }
  }

  private partial(quotationId: string, number: string, what: string, cause: unknown, creating: boolean, detailed = false): HmPartialSaveError {
    const label = number ? `Quotation ${number}` : 'The quotation'
    const tail = creating ? 'Press Save again to continue — it will finish this same quotation, not create another.' : 'Press Save again to retry; nothing will be duplicated.'
    const why = detailed ? `these could not be saved: ${what}` : `${what} could not be saved: ${errMsg(cause)}`
    return new HmPartialSaveError(`${label} was saved, but ${why}. ${tail}`, quotationId, number)
  }
}

function sortKeys(v: unknown): unknown {
  if (!v || typeof v !== 'object') return v
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
}
