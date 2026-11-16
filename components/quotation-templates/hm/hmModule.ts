// FILE: components/quotation-templates/hm/hmModule.ts
// H&M module for the generic TemplateWorkspace. The repository talks to the real backend; the client /
// insurance-type context is supplied by the page through the bridge.

import type { TemplateModule } from '@/components/quotation-templates/templateModule'
import { buildHmDocument } from '@/lib/quotation-templates/hm/buildDocument'
import type { HmContextBridge } from '@/lib/quotation-templates/hm/context'
import { renderHmPdfBlob } from '@/lib/quotation-templates/hm/exportPdf'
import { createBlankHmData } from '@/lib/quotation-templates/hm/fixtures'
import { validateHmData } from '@/lib/quotation-templates/hm/format'
import { HmTemplateRepository } from '@/lib/quotation-templates/hm/repository'
import { HM_TEMPLATE_ID } from '@/lib/quotation-templates/hm/template'
import type { HmDocument, HmFormData, HmTemplate } from '@/lib/quotation-templates/hm/types'
import { HmEditor } from './HmEditor'
import { HmPreview } from './HmPreview'

export type HmModule = TemplateModule<HmFormData, HmTemplate, HmDocument>

export function createHmModule(bridge: HmContextBridge): { module: HmModule; repository: HmTemplateRepository } {
  const repository = new HmTemplateRepository(bridge)
  const hmModule: HmModule = {
    code: 'HM',
    label: 'Hull & Machinery',
    templateId: HM_TEMPLATE_ID,
    repo: () => repository,
    createBlank: createBlankHmData,
    buildDocument: buildHmDocument,
    validate: validateHmData,
    Editor: HmEditor,
    Preview: HmPreview,
    renderPdf: renderHmPdfBlob,
    fileName: (d) => `Quotation-Slip-HM-${(d.quotationNumber || 'draft').replace(/[^A-Za-z0-9._-]+/g, '-')}.pdf`,
    insurerName: (t) => t.insurerName,
    savedLabel: (d) => [d.quotationNumber, d.insured].filter(Boolean).join(' · ') || 'H&M quotation',
    clientFields: { name: { field: 'insured', label: 'The Insured' }, address: { field: 'insuredAddress', label: 'Address' } },
  }
  return { module: hmModule, repository }
}
