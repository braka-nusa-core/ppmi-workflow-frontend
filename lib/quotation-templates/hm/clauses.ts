// FILE: lib/quotation-templates/hm/clauses.ts
// OFFICIAL H&M wording — GENERATED VERBATIM from the supplied "QS Kapal Tug & Barge - 280.docx" (source of truth).
// Text, punctuation, capitalisation and spelling are the paper's own (e.g. "lnternusa", "Garv", "Cl. 280" …).
// Only trailing/leading whitespace was trimmed. Nothing was added, reworded or "corrected".
//
// Identity: every entry has a permanent id (HM_MAIN_*, HM_ADD_nn, HM_WAR_*). Ids — never labels — are what the system
// stores, so similar wording never collapses two clauses. Never renumber; append new entries with the next number.
// This file is the clause catalog: the backend seeds none ("Full legal wording clause tidak dibuat oleh API").
// It is never mutated — a quotation that edits a clause keeps its own wording on its own row.

import type { HmAdditionalClauseEntry, HmFirmClauseEntry, HmMainClauseEntry, HmTextWarrantyEntry } from './types'

export const HM_MAIN_CLAUSES: readonly HmMainClauseEntry[] = [
  { id: "HM_MAIN_280", label: "Institute Time Clause – Hulls 1/10/83 (Cl. 280) amended to 4/4ths Collision Liability including Fixed and Floating Objects. Clause 1.2 deleted" },
  { id: "HM_MAIN_284", label: "Institute Time Clause – Hulls 1/10/83 (Cl. 284) amended to 4/4ths Collision Liability including Fixed and Floating Objects. Clause 1.2 deleted" },
  { id: "HM_MAIN_289", label: "Institute Time Clauses Hulls Total Loss Only 1/10/83 (Cl. 289) including Salvage, Salvage Charges, and Sue & Labour and clause 1.2 to be deleted." },
]

/** Paper order; index + 1 is the numeric part of the id. `lettered` clauses print as a./b. sub-items under the clause before them. */
export const HM_ADDITIONAL_CLAUSES: readonly HmAdditionalClauseEntry[] = [
  { id: 'HM_ADD_01', label: "INSTITUTE ADDITIONAL PERILS CLAUSES – HULLS 1/10/83 (Cl. 294)", kind: 'para', align: 'left' },
  { id: 'HM_ADD_02', label: "Payment On Account Clause (Must be recommended by adjuster).", kind: 'para', align: 'left' },
  { id: 'HM_ADD_03', label: "Leased Equipment Clause.", kind: 'para', align: 'left' },
  { id: 'HM_ADD_04', label: "Part Removal Clause.", kind: 'para', align: 'left' },
  { id: 'HM_ADD_05', label: "Pilots Non-Liability Clause.", kind: 'para', align: 'left' },
  { id: 'HM_ADD_06', label: "Agreed Value Clause", kind: 'para', align: 'left' },
  { id: 'HM_ADD_07', label: "Bankers Clause (IF ANY)", kind: 'para', align: 'left' },
  { id: 'HM_ADD_08', label: "Small General Average Clause:", kind: 'para', align: 'left' },
  { id: 'HM_ADD_09', label: "General Average Expenditure up to USD 100,000.00 to be paid in full without recourse to other’s contributory interest. Adjuster’s fees not deemed to be part of the above amount.", kind: 'lettered', align: 'justify' },
  { id: 'HM_ADD_10', label: "General Average to be adjusted in accordance with York Antwerp Rules 1974 or as amended 1990 or 1994 or any subsequent amendments/ revisions thereto at assured’s option.", kind: 'lettered', align: 'justify' },
  { id: 'HM_ADD_11', label: "For the purpose of all contribution to General Average and/or Salvage, Salvage Charges and Sue & Labour Charges Expenses, The Vessel Value is Deemed to be Fully Insured for Her Sound Value at all Times.", kind: 'para', align: 'justify' },
  { id: 'HM_ADD_12', label: "For The Purpose of any Claims Recoverable Under This Policy, It Is Agreed That the Total Sum insured of the Subject Matter Shall be Deemed And/or Considered to Be Her sound Value.", kind: 'para', align: 'justify' },
  { id: 'HM_ADD_13', label: "Ranging damage shall be deemed as damage caused by a single accident or occurrence.", kind: 'para', align: 'left' },
  { id: 'HM_ADD_14', label: "It is noted and agreed that any claim under this policy shall be settled at no longer than 30 (thirty) days after the date of final adjustment report has been agreed by both the Lead Underwriters and the Assured. This Clause is in place in compliance with Article 40 of Regulation of the Financial Services Authority Number 69/POJK.05/2016.", kind: 'para', align: 'justify' },
  { id: 'HM_ADD_15', label: "The cost of temporary repairs, the excess cost of overtime, riding repair teams and generator hire incurred, in connection with repair teams and generator hire incurred in connection with repairs to damage caused by an insured peril shall be deemed to be part of the reasonable cost of repair.", kind: 'para', align: 'justify' },
  { id: 'HM_ADD_16', label: "Held cover during vessel lay-up, whilst shifting by owned power or not or in tow", kind: 'para', align: 'justify' },
]

export const HM_TEXT_WARRANTIES: readonly HmTextWarrantyEntry[] = [
  { id: 'HM_WAR_01', label: "Warranted vessel classed and class maintained.", align: 'justify' },
  { id: 'HM_WAR_02', label: "Warranted availability of valid documents/certificates at the time of accident.", align: 'justify' },
]

/** The two warranty clauses whose firm lists come from the Adjuster / Surveyor master data (backend adjusterIds / surveyorIds). */
export const HM_FIRM_CLAUSES: readonly HmFirmClauseEntry[] = [
  { id: 'HM_WAR_ADJ', kind: 'ADJUSTER', title: "Nominated Adjuster Clause", intro: "It is hereby noted and agreed that in the event of incidents which may give rise to potential claim on policy. The following surveyors to carry out surveys on Underwriter’s behalf :", closing: "It is also agreed hereon that the insured has liberty to appoint surveyors and adjusters.",
    paperFirms: ["PT Global Internusa Adjusting", "PT Radita Hutama lnternusa", "PT Axis International Indonesia"] },
  { id: 'HM_WAR_SUR', kind: 'SURVEYOR', title: "Surveyor Clause", intro: "It is hereby noted and agreed that Insurer has the liberty to appoint one of the following independent surveyors in respect of any claim on the policy.", closing: "It is also agreed hereon that the insured has liberty to appoint surveyors and adjusters.",
    paperFirms: ["PT Garv Marine Indonesia", "PT Riswan Brahmana Mandiri Survei", "PT Asuka Bahari Nusantara"] },
]

// ─── fixed wording on the paper ───
export const HM_TYPE_INSURANCE = "Marine Hull & Machinery Insurance"
export const HM_INSURED_SUFFIX = "as ship owner and/or associated and/or subsidiary companies and/or other companies owned, operated, managed or controlled, for their respective rights and interests."
export const HM_INTEREST = "Hull and Machinery, equipment, outfit, engines etc. and everything\nconnected therewith nothing excluded."
export const HM_DEFAULT_DEDUCTIBLE = "1% of Sum Insured any one accident or occurrence."
export const HM_PREMIUM_HEADING = "4 Times Monthly Installment"
export const HM_BROKERAGE_SUFFIX = 'Exclude VAT'
export const HM_DEFAULT_BROKERAGE_PERCENT = '15'
export const HM_ADDITIONAL_HEADING_ID = 'HM_ADD_01'

