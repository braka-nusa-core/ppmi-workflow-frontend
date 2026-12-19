// FILE: lib/finance-documents/types.ts
// ═══════════════════════════════════════════════════════════════
// FINANCE DOCUMENT PREVIEW — MODEL (PROVISIONAL)
//
// Phase 1 live preview for Create Invoice / Voucher / Payment. A pure
// builder (invoice.ts / voucher.ts / payment.ts) turns the CURRENT form
// values into this model; ONE renderer (components/finance-documents/
// FinanceDocumentPreview.tsx) draws it. The layout is NOT an approved PPMI
// template — no official wording, company details or signatures.
// A value the form does not hold is printed as a dash, never invented.
// ═══════════════════════════════════════════════════════════════

export interface DocField { label: string; value: string }

export interface DocSection {
  /** Matches a `data-sync` key on the editor side (usePreviewSync). */
  id: string
  title: string
  fields: DocField[]
  /** Short remark printed under the section (e.g. "not captured by this form"). */
  note?: string
}

export interface FinanceDocument {
  title: string
  sections: DocSection[]
  /** Summary lines printed right-aligned at the end (e.g. Subtotal / Tax / Total). */
  totals?: DocField[]
}
