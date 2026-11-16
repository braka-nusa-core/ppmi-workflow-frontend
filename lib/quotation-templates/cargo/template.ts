// FILE: lib/quotation-templates/cargo/template.ts
// Static Cargo template definition. The backend template (GET /cargo/template) is "UI-only" and carries no clause
// wording, so the official wording lives in clauses.ts; footer text is transcribed from MASTER - QS CARGO.pdf.

import { ADDITIONAL_CLAUSES, MAIN_CLAUSES } from './clauses'
import type { CargoTemplate } from './types'

export const CARGO_TEMPLATE_ID = 'cargo-standard-2026'
export const CARGO_TEMPLATE_VERSION = '1.0.0'

export const CARGO_TEMPLATE: CargoTemplate = {
  templateId: CARGO_TEMPLATE_ID,
  templateVersion: CARGO_TEMPLATE_VERSION,
  insurerName: 'PT. Pandi Proteksi Marine Indonesia',
  mainClauses: MAIN_CLAUSES,
  additionalClauses: ADDITIONAL_CLAUSES,
  // "(Hastuni)" on the supplied paper. No backend field exists, so it is a template-level, configurable default.
  signatory: 'Hastuni',
  footer: [
    { heading: 'Phone Number', lines: [[{ text: '021-7975163' }], [{ text: '021-7975109' }]] },
    {
      heading: 'Officer Address',
      lines: [
        [{ text: 'MULTIKA BUILDING 2' }, { text: 'nd', sup: true }, { text: ' Floor #206' }],
        [{ text: 'Jl.Mampang Prapatan Raya Kav. 71-73,' }],
        [{ text: 'Jakarta 12790 - Indonesia' }],
      ],
    },
    { heading: 'Mail', lines: [[{ text: 'info@pandiproteksimarine.co.id' }], [{ text: 'www.pandiproteksi.com' }]] },
  ],
  // The official PPMI artwork has not been supplied. Set `logoSrc` / `shipSrc` (a URL or data URI) to replace the
  // neutral placeholders in BOTH the preview and the PDF.
  branding: {},
}
