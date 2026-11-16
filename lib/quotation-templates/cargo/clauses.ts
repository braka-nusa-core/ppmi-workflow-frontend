// FILE: lib/quotation-templates/cargo/clauses.ts
// OFFICIAL clause wording, transcribed from the supplied "MASTER - QS CARGO.pdf" (source of truth).
// Original wording, punctuation, capitalisation and spelling are preserved on purpose — including the paper's
// own irregularities ("Japaneseamendment", "Electronic Date Recognition", mixed-case "Terrorism exclusion Clause",
// "(A)/(B)/(C)" singular vs "Clauses (Air)" plural). Near-duplicates stay separate entries.
//
// Identity: every entry has a permanent id (CARGO_ADD_01 … CARGO_ADD_39, in paper order). Ids are what the system
// stores to recognise a clause — never the label — so two clauses with identical text still have different ids.
// Never renumber or reuse an id; append new clauses with the next number.
//
// The backend has NO seeded clause catalog (TermsCondition is empty and the Cargo template is "UI-only"), so this
// file is the catalog. It is never mutated: a quotation that edits a clause stores its own wording on its own term.

import type { AdditionalClauseEntry, MainClauseEntry } from './types'

export const MAIN_CLAUSES: readonly MainClauseEntry[] = [
  { id: 'CARGO_MAIN_A',    code: 'INSTITUTE_CARGO_A',   label: 'Institute Cargo Clause (A)' },
  { id: 'CARGO_MAIN_B',    code: 'INSTITUTE_CARGO_B',   label: 'Institute Cargo Clause (B)' },
  { id: 'CARGO_MAIN_C',    code: 'INSTITUTE_CARGO_C',   label: 'Institute Cargo Clause (C)' },
  { id: 'CARGO_MAIN_BULK', code: 'INSTITUTE_BULK_OIL',  label: 'Institute Bulk Oil Clauses' },
  { id: 'CARGO_MAIN_COAL', code: 'INSTITUTE_COAL',      label: 'Institute Coal Clauses' },
  { id: 'CARGO_MAIN_AIR',  code: 'INSTITUTE_CARGO_AIR', label: 'Institute Cargo Clauses (Air)' },
]

/** Paper order. Index + 1 is the numeric part of the id. */
const ADDITIONAL_CLAUSE_TEXT: readonly string[] = [
  // ── paper page 1 ──
  'Institute Time Clauses Freight',
  'Nuclear energy risk exclusion clause 1994 – NMA 1975A',
  'Loading and Unloading Clause',
  'Electronic Date Recognition Clause',
  'U. S. A. & Canada Endorsement for The Institute Radioactive Contamination, Chemical, Biological, Bio-Chemical and Electromagnetic Weapons Exclusion Clause 10.11.03 (USCAN B) 29.01.04',
  // ── paper page 2 ──
  'Institute Strikes Cancellation Clause',
  'Contracts (Rights to Third Parties) Act. 2001',
  'Sanction Limitation Exclusion Clause',
  'Terrorism Exclusion Clause',
  'Information Technology Hazards Clarification Clause (NMA 2912)- 12/11/01',
  'Important Notice',
  'Warranty Premium Clause 14 days',
  'Indonesia Jurisdiction Clause',
  'Termination Of Transit Clause (Terrorism)',
  'Transmission and Distribution Line Exclusion Clause',
  'Terrorism exclusion Clause',
  'Institute Radioactive Contamination, Chemical, Biological, Bio-Chemical, Electromagnetic Weapons Exclusion Clause',
  'Dispute Clause',
  'Computer Millennium Clauses (Cargo)',
  'Cargo Termination of Storage in Transit Clause',
  'Cyber Exclusion Clause - NMA 2915',
  'Institute Classification Clause 1/1/01, amended to include BKI (Biro Klasifikasi Indonesia) classed vessel with maximum 25 years of age. Subject to the classification of vessel must be active and class maintained during voyage',
  'War and Civil War Exclusion Clause - NMA 464',
  'Communicable Disease Exclusion Clause (Cargo)',
  'Port to Port',
  'Warehouse to Warehouse',
  'Non-Marine Liability Exclusion Clause',
  'Nuclear Energy Risks Exclusion Clause NEREC (01.01.89) with Japaneseamendment (01.04.89) – inclusion of nuclear fuels in transit',
  'Institute Replacement Clause (for New Machinery)',
  'marine cyber endorsement LMA5403',
  'Total Asbestos Exclusions Clause',
  'Cargo Termination of Transit Clause (Terrorism) JC2001/056',
  'Political Risk, Financial Guarantee and Credit Risk Exclusion Clause 1995',
  'Extra Contractual Obligations Exclusion Endorsement',
  'Loss Notification Clause (14 days)',
  'Paramount war clause 5/10/77',
  'LMA5395 (Coronavirus Exclusion)',
  'Seepage And Pollution Exclusion Clause',
  'Cyber Aggregation Clause (NMA 2915)',
]

export const ADDITIONAL_CLAUSES: readonly AdditionalClauseEntry[] = ADDITIONAL_CLAUSE_TEXT.map((label, i) => ({
  id: `CARGO_ADD_${String(i + 1).padStart(2, '0')}`,
  label,
}))

const BY_ID = new Map(ADDITIONAL_CLAUSES.map((c) => [c.id, c]))
export const findAdditionalClause = (id: string | null | undefined): AdditionalClauseEntry | undefined => (id ? BY_ID.get(id) : undefined)
export const findMainClause = (code: string | null | undefined): MainClauseEntry | undefined => MAIN_CLAUSES.find((c) => c.code === code)
