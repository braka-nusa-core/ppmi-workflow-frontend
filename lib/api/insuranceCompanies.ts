// FILE: lib/api/insuranceCompanies.ts
// GET /insurance-companies — Permission: insurance-company:read (Teknik has it in the seed).
// Query: q, page, limit (max 200). Response: { items, total, page, limit }, ordered by name.
// Used by the placement editor to offer real companies instead of a raw id field.
import { get } from '@/lib/api/client'
import { fromWire } from '@/lib/api/wireMapper'
import { mapInsuranceCompany } from '@/lib/adapters/policy'
import type { BackendEnvelope, BackendInsuranceCompanyListData } from '@/types/backend/policy'
import type { InsuranceCompanyOption } from '@/types/policy'

const PAGE = 200      // backend maximum
const MAX_PAGES = 10  // safety stop

/** Every insurance company, following the pages until `total` is reached. */
export async function fetchInsuranceCompanies(): Promise<InsuranceCompanyOption[]> {
  const out: InsuranceCompanyOption[] = []
  for (let page = 1; page <= MAX_PAGES; page++) {
    const res  = await get<BackendEnvelope<unknown>>('/insurance-companies', { params: { page, limit: PAGE } })
    const data = fromWire<BackendInsuranceCompanyListData>(res.data)
    out.push(...data.items.map(mapInsuranceCompany))
    if (out.length >= data.total || data.items.length === 0) break
  }
  return out
}
