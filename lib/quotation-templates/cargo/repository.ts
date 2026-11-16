// FILE: lib/quotation-templates/cargo/repository.ts
// Cargo ⇄ backend. Save is a small state machine, because the backend has no single "create everything" endpoint:
//   1. POST|PATCH /quotations            (base fields)
//   2. POST|PATCH /cargo/quotations/:id  (Cargo fields + main clause)
//   3. GET + POST|PATCH|DELETE /quotations/:id/terms   (additional clauses, diff-based)
// Guarantees:
//   • one in-flight save at a time (double click / double Enter share the same request);
//   • the id of a half-created quotation is remembered, so a retry RESUMES it instead of creating a second one;
//   • term sync re-reads the live rows and applies only the difference, so retries never duplicate clauses;
//   • every input is validated BEFORE the first request, and edits the backend cannot store are reported, not ignored.

import { createCargoQuotation, fetchCargoQuotation, updateCargoQuotation } from '@/lib/api/cargo'
import { createQuotation, fetchQuotation, fetchQuotations, quotationTermsApi, updateQuotation } from '@/lib/api/quotations'
import type { SavedTemplateQuotation, TemplateRepository, TemplateSaveInput } from '@/lib/quotation-templates/shared/repositoryTypes'
import type { CargoQuotationDetail } from '@/types/cargo'
import type { Quotation } from '@/types/quotation'
import type { CargoContextBridge } from './context'
import { createBlankCargoData } from './fixtures'
import { cargoFieldErrors } from './format'
import { buildBaseCreatePayload, buildBaseUpdatePayload, buildCargoPayload, buildFormData, CargoMappingError } from './mapping'
import { CARGO_TEMPLATE, CARGO_TEMPLATE_ID } from './template'
import { planTermSync, type TermOp } from './termSync'
import type { CargoFormData, CargoTemplate } from './types'

const errMsg = (e: unknown): string => (e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e))
const isNotFound = (e: unknown): boolean => (e as { status?: number } | null)?.status === 404

/** A save that stopped half-way. The quotation exists (`quotationId`); pressing Save again resumes it. */
export class CargoPartialSaveError extends Error {
  constructor(message: string, public readonly quotationId: string, public readonly quotationNumber: string) {
    super(message)
    this.name = 'CargoPartialSaveError'
  }
}

interface Progress { quotationId: string; quotationNumber: string; original: Quotation; cargoDone: boolean }

export class CargoTemplateRepository implements TemplateRepository<CargoFormData, CargoTemplate> {
  readonly persistence = 'backend' as const
  private inflight: Promise<SavedTemplateQuotation<CargoFormData>> | null = null
  private progress: Progress | null = null
  private cache = new Map<string, { quotation: Quotation; cargo: CargoQuotationDetail }>()

  constructor(private readonly bridge: CargoContextBridge) {}

  /** Forget a half-finished create (the user chose “New blank”). The DRAFT it left behind stays in the quotation list. */
  discardProgress(): void { this.progress = null }

  async getTemplate(_templateId?: string, version?: string): Promise<CargoTemplate | null> {
    if (version && version !== CARGO_TEMPLATE.templateVersion) return null
    return CARGO_TEMPLATE
  }

  async listQuotations(): Promise<SavedTemplateQuotation<CargoFormData>[]> {
    const items = await fetchQuotations()
    return items
      .filter((q) => q.cargoQuotation !== null && q.cargoQuotation !== undefined)
      .map((q) => ({
        id: q.id,
        templateId: CARGO_TEMPLATE_ID,
        templateVersion: q.templateVersion || CARGO_TEMPLATE.templateVersion,
        data: { ...createBlankCargoData(), quotationNumber: q.quotationNumber, insured: q.insured ?? '' },
        savedAt: q.updatedAt ?? q.createdAt,
        quotationNumber: q.quotationNumber,
        status: q.status,
      }))
  }

  async getQuotation(id: string): Promise<SavedTemplateQuotation<CargoFormData> | null> {
    this.progress = null
    try {
      return await this.load(id)
    } catch (e) {
      if (isNotFound(e)) return null // unknown id, or a quotation without Cargo detail (not a Cargo quotation)
      throw e
    }
  }

  saveQuotation(input: TemplateSaveInput<CargoFormData>): Promise<SavedTemplateQuotation<CargoFormData>> {
    if (this.inflight) return this.inflight
    const run = this.doSave(input).finally(() => { this.inflight = null })
    this.inflight = run
    return run
  }

  // ─── internals ───

  private async load(id: string): Promise<SavedTemplateQuotation<CargoFormData>> {
    const [quotation, cargo, terms] = await Promise.all([fetchQuotation(id), fetchCargoQuotation(id), quotationTermsApi.list(id)])
    this.cache.set(id, { quotation, cargo })
    this.bridge.loaded({ quotationId: id, quotationNumber: quotation.quotationNumber, status: quotation.status, clientId: quotation.clientId })
    return {
      id,
      templateId: CARGO_TEMPLATE_ID,
      templateVersion: quotation.templateVersion || CARGO_TEMPLATE.templateVersion,
      data: buildFormData({ quotation, cargo, terms }),
      savedAt: quotation.updatedAt ?? quotation.createdAt,
      quotationNumber: quotation.quotationNumber,
      status: quotation.status,
    }
  }

  private async doSave(input: TemplateSaveInput<CargoFormData>): Promise<SavedTemplateQuotation<CargoFormData>> {
    const { data } = input
    const fieldErrors = Object.values(cargoFieldErrors(data))
    if (fieldErrors.length) throw new Error(`Fix before saving: ${fieldErrors.join(' ')}`)
    const ctx = this.bridge.get()
    const resumed = input.id ? null : this.progress

    // ── payloads are all built (and validated) before the first request ──
    const existingId = input.id ?? resumed?.quotationId
    let original: Quotation | undefined = input.id ? this.cache.get(input.id)?.quotation : resumed?.original
    if (existingId && !original) original = (await fetchQuotation(existingId)) as Quotation

    let createPayload: ReturnType<typeof buildBaseCreatePayload> | null = null
    let updatePayload: ReturnType<typeof buildBaseUpdatePayload> | null = null
    try {
      if (!existingId) {
        if (!ctx.insuranceTypeId) throw new CargoMappingError(['The Marine Cargo insurance type (code CARGO) could not be found, so a quotation cannot be created yet.'])
        createPayload = buildBaseCreatePayload(data, ctx, ctx.insuranceTypeId, input.templateVersion || CARGO_TEMPLATE.templateVersion)
      } else {
        updatePayload = buildBaseUpdatePayload(data, ctx, input.templateVersion || CARGO_TEMPLATE.templateVersion, original as Quotation)
      }
    } catch (e) {
      if (e instanceof CargoMappingError) throw new Error(e.messages.join(' '))
      throw e
    }

    // ── 1. base quotation ──
    let id = existingId
    let number = original?.quotationNumber ?? ''
    if (createPayload) {
      const created = await createQuotation(createPayload)
      id = created.id
      number = created.quotationNumber
      original = created
      this.progress = { quotationId: id, quotationNumber: number, original: created, cargoDone: false }
      this.bridge.loaded({ quotationId: id, quotationNumber: number, status: created.status, clientId: created.clientId })
    } else if (updatePayload && Object.keys(updatePayload).length) {
      try { await updateQuotation(id as string, updatePayload) } catch (e) { throw input.id ? new Error(errMsg(e)) : this.partial(id as string, number, 'the quotation details', e, true) }
    }
    const quotationId = id as string

    // ── 2. cargo detail ──
    try {
      const alreadyExists = Boolean(input.id) || (this.progress?.cargoDone ?? false) || (resumed ? await this.cargoExists(quotationId) : false)
      if (alreadyExists) {
        const cur = this.cache.get(quotationId)?.cargo ?? (await fetchCargoQuotation(quotationId))
        const payload = buildCargoPayload(data, cur)
        if (Object.keys(payload).length) await updateCargoQuotation(quotationId, payload)
      } else {
        await createCargoQuotation(quotationId, buildCargoPayload(data, null))
      }
      if (this.progress) this.progress.cargoDone = true
    } catch (e) {
      if (e instanceof CargoMappingError) throw new Error(e.messages.join(' '))
      throw this.partial(quotationId, number, 'the Cargo details', e, !input.id)
    }

    // ── 3. additional clauses ──
    try {
      const live = await quotationTermsApi.list(quotationId)
      const ops = planTermSync(data.clauses, live)
      const failures = await this.applyOps(quotationId, ops)
      if (failures.length) {
        throw new Error(`${failures.length} of ${ops.length} clause change${ops.length > 1 ? 's' : ''} failed (first: ${failures[0]})`)
      }
    } catch (e) {
      throw this.partial(quotationId, number, 'the clauses', e, !input.id)
    }

    // ── done: read back what is really stored ──
    this.progress = null
    return this.load(quotationId)
  }

  private async cargoExists(quotationId: string): Promise<boolean> {
    try { await fetchCargoQuotation(quotationId); return true } catch (e) { if (isNotFound(e)) return false; throw e }
  }

  /** Sequential on purpose (keeps sortOrder deterministic); a failed op does not stop the rest. Returns failure messages. */
  private async applyOps(quotationId: string, ops: TermOp[]): Promise<string[]> {
    const failures: string[] = []
    for (const op of ops) {
      try {
        if (op.kind === 'create') await quotationTermsApi.create(quotationId, op.payload)
        else if (op.kind === 'update') await quotationTermsApi.update(quotationId, op.id, op.payload)
        else await quotationTermsApi.remove(quotationId, op.id)
      } catch (e) { failures.push(errMsg(e)) }
    }
    return failures
  }

  private partial(quotationId: string, number: string, what: string, cause: unknown, creating: boolean): CargoPartialSaveError {
    const label = number ? `Quotation ${number}` : 'The quotation'
    const tail = creating
      ? 'Press Save again to continue — it will finish this same quotation, not create another.'
      : 'Press Save again to retry; nothing will be duplicated.'
    return new CargoPartialSaveError(`${label} was saved, but ${what} could not be saved: ${errMsg(cause)}. ${tail}`, quotationId, number)
  }
}
