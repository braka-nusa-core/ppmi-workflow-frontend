// FILE: lib/quotation-templates/hm/types.ts
// H&M quotation shapes — form state, template metadata and the rendered document model.
// Form state holds what the user TYPES (strings for numbers, YYYY-MM-DD for dates); conversion to the backend's types
// happens in one place (mapping.ts, using the shared decimal helpers).

import type { FieldValues } from 'react-hook-form'
import type { PdfFooterColumn } from '@/lib/quotation-templates/shared/types'

export interface HmMainClauseEntry { id: string; label: string }
export interface HmAdditionalClauseEntry { id: string; label: string; kind: 'para' | 'lettered'; align: 'left' | 'justify' }
export interface HmTextWarrantyEntry { id: string; label: string; align: 'left' | 'justify' }
export type HmFirmKind = 'ADJUSTER' | 'SURVEYOR'
export interface HmFirmClauseEntry { id: string; kind: HmFirmKind; title: string; intro: string; closing: string; paperFirms: readonly string[] }

/** One line of the additional-perils list for ONE quotation (persisted as a QuotationTerm). */
export interface HmClauseItem {
  key: string
  catalogId: string | null
  text: string
  selected: boolean
  termId?: string
}

/**
 * One warranty on the paper. `text` warranties are QuotationWarranty rows. `firm` warranties (Nominated Adjuster /
 * Surveyor) keep their wording on a QuotationTerm (section ADJUSTER_SURVEYOR) and their firm list on the
 * quotation's adjusterIds / surveyorIds. Presence in the list = selected (removing = deleting the row).
 */
export interface HmWarrantyItem {
  key: string
  catalogId: string | null
  kind: 'text' | HmFirmKind
  /** text warranties: the wording. firm warranties: unused. */
  text: string
  /** firm warranties: editable wording around the firm list. */
  intro: string
  closing: string
  /** persisted row ids (warranty row id for text, term row id for firm) */
  rowId?: string
}

export interface HmFirmRef { id: string; name: string }

export interface HmVesselForm {
  vesselId: string          // optional link to the Vessel master (client's vessels), '' when typed manually
  name: string
  type: string
  vesselClass: string
  grossTonnage: string
  flag: string
  yearOfBuild: string
  construction: string
}

export interface HmInstallmentRow { installmentNo: number; percentage: string; dueAfterDays: string }

export interface HmFormData extends FieldValues {
  // header
  quotationNumber: string
  quotationDate: string
  recipient: string
  attentionTo: string
  // insurance information
  insured: string
  insuredAddress: string
  vessel: HmVesselForm
  sumInsuredCurrency: string
  sumInsured: string
  periodText: string
  tradingWarranty: string
  // terms & conditions
  mainClause: string                 // HM_MAIN_* id or ''
  clauses: HmClauseItem[]
  warranties: HmWarrantyItem[]
  adjusters: HmFirmRef[]
  surveyors: HmFirmRef[]
  // financial terms
  deductibleText: string
  premiumPaymentEnabled: boolean
  installments: HmInstallmentRow[]
  rate: string                       // PERCENT as typed
  brokerageEnabled: boolean
  brokerage: string                  // PERCENT as typed
  // confirmation
  confirmedAcceptedBy: string
}

export interface HmBranding {
  /** Full-page letterhead artwork (logo + footer contact + ship) taken from the supplied QS paper. */
  letterheadSrc?: string
}

export interface HmTemplate {
  templateId: string
  templateVersion: string
  insurerName: string
  mainClauses: readonly HmMainClauseEntry[]
  additionalClauses: readonly HmAdditionalClauseEntry[]
  textWarranties: readonly HmTextWarrantyEntry[]
  firmClauses: readonly HmFirmClauseEntry[]
  signatory: string
  footer: PdfFooterColumn[]
  branding: HmBranding
}

// ─── Document model (read by BOTH the HTML preview and the PDF renderer) ───

export interface HmInfoRow {
  id: string
  label: string
  /** printed lines; `bold` for the vessel block / sum insured (bold on the paper) */
  lines: string[]
  bold?: boolean
  placeholder?: boolean
  /** vertically centre the label (multi-line rows on the paper) */
  center?: boolean
  /** vessel rows: label/value pairs aligned on a tab stop */
  pairs?: { label: string; value: string; inline?: boolean }[]
}

export type HmBlock =
  | { id: 'toAttn'; to: string; attn: string }
  | { id: 'heading'; text: string; section: string; leadingSpace?: boolean }
  | { id: 'infoRow'; row: HmInfoRow }
  | { id: 'mainClause'; options: { id: string; label: string; selected: boolean }[] }
  | { id: 'para'; text: string; align: 'left' | 'justify'; bold?: boolean; tight?: boolean; section: string; letter?: string }
  | { id: 'firmList'; names: string[] }
  | { id: 'finRow'; label: string; lines: string[]; bold?: boolean; dash?: boolean }
  | { id: 'confirmation'; signatory: string; customerName: string }

/** `after` = vertical space (pt) below the block; `ruleAfter` draws the paper's grey horizontal rule right below it. */
export type HmDocBlock = HmBlock & { after: number; ruleAfter?: number; keepWithNext?: boolean }

export interface HmDocument {
  template: HmTemplate
  header: { title: string; numberLine: string; dateLine: string }
  blocks: HmDocBlock[]
  footer: PdfFooterColumn[]
  branding: HmBranding
}
