import { get } from '@/lib/api/client'
import type { Bank, BankFilters } from '@/types/bank'

/**
 * Bank API layer.
 * Endpoint: GET /banks
 */

export async function fetchBankList(filters: BankFilters = {}): Promise<{ success: boolean; data: Bank[] }> {
  const params: Record<string, string> = {}
  if (filters.currency) params.currency = filters.currency
  if (filters.q) params.q = filters.q

  return get<{ success: boolean; data: Bank[] }>('/banks', { params })
}
