// FILE: lib/quotation-templates/hm/template.ts
import { HM_ADDITIONAL_CLAUSES, HM_FIRM_CLAUSES, HM_MAIN_CLAUSES, HM_TEXT_WARRANTIES } from './clauses'
import type { HmTemplate } from './types'

export const HM_TEMPLATE_ID = 'hm-qs-280'
export const HM_TEMPLATE_VERSION = '1.0.0'

export const HM_TEMPLATE: HmTemplate = {
  templateId: HM_TEMPLATE_ID,
  templateVersion: HM_TEMPLATE_VERSION,
  insurerName: 'PT. Pandi Proteksi Marine Indonesia',
  mainClauses: HM_MAIN_CLAUSES,
  additionalClauses: HM_ADDITIONAL_CLAUSES,
  textWarranties: HM_TEXT_WARRANTIES,
  firmClauses: HM_FIRM_CLAUSES,
  // "( Hastuni )" on the supplied paper. The backend has no signatory field, so it is a template-level default.
  signatory: 'Hastuni',
  // Contact footer is part of the full-page letterhead artwork (the supplied paper's page background). The text is
  // kept here too so a text-only render (no artwork) still shows it.
  footer: [],
  // The letterhead is the page background image embedded in the supplied QS paper itself.
  branding: { letterheadSrc: '/pdf-assets/hm-letterhead.jpg' },
}
