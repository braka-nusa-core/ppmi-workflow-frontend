'use client'

import { useEffect, useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Landmark } from 'lucide-react'
import { fetchBankList } from '@/lib/api/bank'
import { demoBankList } from '@/lib/demo/api/bank'
import { IS_DEMO_MODE } from '@/lib/demo/demoMode'
import type { Bank } from '@/types/bank'

interface BankSelectorProps {
  value?: string
  onChange: (bankId: string) => void
  currency?: 'IDR' | 'USD'
  error?: boolean
  disabled?: boolean
  placeholder?: string
}

export function BankSelector({
  value,
  onChange,
  currency,
  error,
  disabled,
  placeholder = 'Select bank account',
}: BankSelectorProps) {
  // Real GET /banks unless the explicit demo switch (NEXT_PUBLIC_DEMO_MODE=true) is on.
  const isDemo = IS_DEMO_MODE

  const { data: result, isLoading } = useQuery({
    queryKey: ['bank-list', currency],
    queryFn: () => isDemo ? demoBankList() : fetchBankList({ currency }),
  })

  const banks = useMemo(() => result?.data ?? [], [result])

  useEffect(() => {
    // Auto-select first bank if only one available and no value set
    if (!value && banks.length === 1 && !disabled) {
      onChange(banks[0].id)
    }
  }, [banks, value, disabled, onChange])

  return (
    <div className="relative">
      <select
        value={value ?? ''}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || isLoading}
        className={`
          w-full h-[38px] px-3 pr-10 text-[13px] rounded-md border
          bg-white appearance-none cursor-pointer
          transition-colors duration-100
          ${error ? 'border-[#d93025]' : 'border-[#d5e3ef] hover:border-[#93c4e5]'}
          ${disabled ? 'bg-[#f7f9fb] cursor-not-allowed opacity-60' : 'focus:outline-none focus:border-[#123d6b] focus:ring-2 focus:ring-[#123d6b]/10'}
        `}
      >
        <option value="" disabled>
          {isLoading ? 'Loading banks...' : placeholder}
        </option>
        {banks.map((bank) => (
          <option key={bank.id} value={bank.id}>
            {bank.bankName} — {bank.accountNumber}
          </option>
        ))}
      </select>
      <Landmark
        size={14}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7a8fa3] pointer-events-none"
      />
    </div>
  )
}
