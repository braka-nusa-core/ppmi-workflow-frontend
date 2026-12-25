import { get } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'
import type { Bank, BankFilters } from '@/types/bank'

/** Prisma Bank row: `name` (not bankName), nullable account fields, no swiftCode / isActive. */
interface BackendBank {
  id: string; name: string; accountNumber: string | null; accountName: string | null
  branch: string | null; currency: string | null; createdAt: string; updatedAt: string
}

const toBank = (b: BackendBank): Bank => ({
  id: b.id,
  bankName: b.name,
  accountNumber: b.accountNumber ?? '',
  accountName: b.accountName ?? '',
  currency: b.currency === 'USD' ? 'USD' : 'IDR',
  branch: b.branch ?? undefined,
  isActive: true,
  createdAt: b.createdAt,
  updatedAt: b.updatedAt,
})

/**
 * Bank API layer. Endpoint: GET /banks (`{ success, data: Bank[] }`, ids `_id` → `id` via unwrap).
 * Returns the same `{ success, data }` shape the callers already use.
 */
export async function fetchBankList(filters: BankFilters = {}): Promise<{ success: boolean; data: Bank[] }> {
  const params: Record<string, string> = {}
  if (filters.currency) params.currency = filters.currency
  if (filters.q) params.q = filters.q

  const banks = unwrap<BackendBank[] | undefined>(await get<WireEnvelope<BackendBank[]>>('/banks', { params }))
  return { success: true, data: (banks ?? []).map(toBank) }
}
