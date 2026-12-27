import { useQuery } from '@tanstack/react-query'
import { fetchBankList } from '@/lib/api/bank'

export function useInvoiceBanks() {
  return useQuery({ queryKey: ['bank-list'], queryFn: async () => (await fetchBankList()).data })
}
