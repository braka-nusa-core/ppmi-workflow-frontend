// FILE: hooks/useInsuranceCompanies.ts
import { useQuery } from '@tanstack/react-query'
import { fetchInsuranceCompanies } from '@/lib/api/insuranceCompanies'

/** Insurance companies for the placement editor. Master data — cached for a few minutes. */
export function useInsuranceCompanies(enabled = true) {
  return useQuery({
    queryKey: ['insurance-companies'],
    queryFn:  fetchInsuranceCompanies,
    enabled,
    staleTime: 5 * 60_000,
  })
}
