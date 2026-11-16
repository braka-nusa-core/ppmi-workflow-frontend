// FILE: components/quotation-templates/cargo/cargoModule.ts
// Cargo module for the generic TemplateWorkspace. The repository talks to the real backend; the client /
// insurance-type context is supplied by the page through the bridge.

import type { TemplateModule } from '@/components/quotation-templates/templateModule'
import type { CargoContextBridge } from '@/lib/quotation-templates/cargo/context'
import { buildCargoDocument } from '@/lib/quotation-templates/cargo/buildDocument'
import { renderCargoPdfBlob } from '@/lib/quotation-templates/cargo/exportPdf'
import { createBlankCargoData } from '@/lib/quotation-templates/cargo/fixtures'
import { validateCargoData } from '@/lib/quotation-templates/cargo/format'
import { CargoTemplateRepository } from '@/lib/quotation-templates/cargo/repository'
import { CARGO_TEMPLATE_ID } from '@/lib/quotation-templates/cargo/template'
import type { CargoDocument, CargoFormData, CargoTemplate } from '@/lib/quotation-templates/cargo/types'
import { CargoEditor } from './CargoEditor'
import { CargoPreview } from './CargoPreview'

export type CargoModule = TemplateModule<CargoFormData, CargoTemplate, CargoDocument>

export function createCargoModule(bridge: CargoContextBridge): { module: CargoModule; repository: CargoTemplateRepository } {
  const repository = new CargoTemplateRepository(bridge)
  const cargoModule: CargoModule = {
    code: 'CARGO',
    label: 'Marine Cargo',
    templateId: CARGO_TEMPLATE_ID,
    repo: () => repository,
    createBlank: createBlankCargoData,
    buildDocument: buildCargoDocument,
    validate: validateCargoData,
    Editor: CargoEditor,
    Preview: CargoPreview,
    renderPdf: renderCargoPdfBlob,
    fileName: (d) => `Quotation-Slip-Cargo-${(d.quotationNumber || 'draft').replace(/[^A-Za-z0-9._-]+/g, '-')}.pdf`,
    insurerName: (t) => t.insurerName,
    savedLabel: (d) => [d.quotationNumber, d.insured].filter(Boolean).join(' · ') || 'Cargo quotation',
    clientFields: { name: { field: 'insured', label: 'The Insured' }, address: { field: 'insuredAddress', label: 'Address' } },
  }
  return { module: cargoModule, repository }
}
