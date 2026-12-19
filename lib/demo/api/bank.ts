import type { Bank } from '@/types/bank'

// Demo bank accounts for testing
const DEMO_BANKS: Bank[] = [
  {
    id:            'bank-1',
    bankName:      'Bank Mandiri',
    accountNumber: '1234-5678-9012',
    accountName:   'PT PPMI Indonesia',
    currency:      'IDR',
    swiftCode:     'BMRIIDJA',
    branch:        'Jakarta Pusat',
    isActive:      true,
    createdAt:     '2024-01-01T00:00:00Z',
    updatedAt:     '2024-01-01T00:00:00Z',
  },
  {
    id:            'bank-2',
    bankName:      'Bank Central Asia',
    accountNumber: '9876-5432-1098',
    accountName:   'PT PPMI Indonesia',
    currency:      'IDR',
    swiftCode:     'CENAIDJA',
    branch:        'Jakarta Selatan',
    isActive:      true,
    createdAt:     '2024-01-01T00:00:00Z',
    updatedAt:     '2024-01-01T00:00:00Z',
  },
  {
    id:            'bank-3',
    bankName:      'Bank DBS Indonesia',
    accountNumber: '0001-2345-6789',
    accountName:   'PT PPMI Indonesia',
    currency:      'USD',
    swiftCode:     'DBSBIDJA',
    branch:        'Jakarta',
    isActive:      true,
    createdAt:     '2024-01-01T00:00:00Z',
    updatedAt:     '2024-01-01T00:00:00Z',
  },
]

export async function demoBankList(filters?: { currency?: 'IDR' | 'USD'; q?: string }): Promise<{ success: boolean; data: Bank[] }> {
  let filtered = DEMO_BANKS.filter(b => b.isActive)

  if (filters?.currency) {
    filtered = filtered.filter(b => b.currency === filters.currency)
  }

  if (filters?.q) {
    const q = filters.q.toLowerCase()
    filtered = filtered.filter(b =>
      b.bankName.toLowerCase().includes(q) ||
      b.accountNumber.includes(q) ||
      b.accountName.toLowerCase().includes(q)
    )
  }

  return { success: true, data: filtered }
}
