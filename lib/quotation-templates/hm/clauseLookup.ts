// FILE: lib/quotation-templates/hm/clauseLookup.ts
import { HM_ADDITIONAL_CLAUSES, HM_FIRM_CLAUSES, HM_MAIN_CLAUSES, HM_TEXT_WARRANTIES } from './clauses'

const ADD = new Map(HM_ADDITIONAL_CLAUSES.map((c) => [c.id, c]))
export const findAdditionalClause = (id: string | null | undefined) => (id ? ADD.get(id) : undefined)
export const findMainClause = (id: string | null | undefined) => HM_MAIN_CLAUSES.find((c) => c.id === id)
export const findTextWarranty = (id: string | null | undefined) => HM_TEXT_WARRANTIES.find((c) => c.id === id)
export const findFirmClause = (id: string | null | undefined) => HM_FIRM_CLAUSES.find((c) => c.id === id)
