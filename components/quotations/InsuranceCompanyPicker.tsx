// FILE: components/quotations/InsuranceCompanyPicker.tsx
'use client'

import { useState } from 'react'
import { Input } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { useInsuranceCompanies } from '@/hooks/useInsuranceCompanies'
import type { ApiError } from '@/types/api'

interface Props {
  value:    string
  onChange: (insuranceCompanyId: string) => void
}

/** Searchable list of active insurance companies. The user picks by name; the id is what gets sent. */
export function InsuranceCompanyPicker({ value, onChange }: Props) {
  const companies = useInsuranceCompanies()
  const [search, setSearch] = useState('')

  if (companies.isLoading) {
    return <p role="status" className="text-[12px] text-[#7a8fa3]">Loading insurance companies…</p>
  }

  if (companies.isError) {
    return (
      <div role="alert" className="flex items-center justify-between gap-2 text-[12px] text-[#9b2020]">
        <span>Could not load insurance companies: {(companies.error as unknown as ApiError).message}</span>
        <Button variant="secondary" size="sm" onClick={() => companies.refetch()}>Try again</Button>
      </div>
    )
  }

  const active   = (companies.data ?? []).filter((c) => !c.status || c.status === 'ACTIVE')
  const query    = search.trim().toLowerCase()
  const matches  = active.filter((c) => `${c.code} ${c.name}`.toLowerCase().includes(query))
  const selected = active.find((c) => c.id === value)

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="text-[12px] font-semibold text-[#18273a] mb-1">Insurance company</legend>
      <Input
        type="search"
        aria-label="Search insurance company"
        placeholder="Search by name or code"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="max-h-64 overflow-y-auto rounded-md border border-[#dbe4ec] divide-y divide-[#edf1f5]">
        {matches.map((c) => (
          <label
            key={c.id}
            className={`flex items-start gap-3 px-3 py-2 cursor-pointer ${c.id === value ? 'bg-[#eaf2f8]' : 'hover:bg-[#f6f9fb]'}`}
          >
            <input
              type="radio"
              name="insurance-company"
              className="mt-1"
              checked={c.id === value}
              onChange={() => onChange(c.id)}
            />
            <span className="min-w-0">
              <span className="block text-[13px] text-[#18273a]">{c.name}</span>
              <span className="block text-[11px] text-[#7a8fa3]">
                {[c.code, c.contactPerson, c.email].filter(Boolean).join(', ')}
              </span>
            </span>
          </label>
        ))}
        {matches.length === 0 && (
          <p className="px-3 py-3 text-[12px] text-[#7a8fa3]">
            {active.length === 0 ? 'No active insurance companies yet.' : 'No company matches your search.'}
          </p>
        )}
      </div>
      <p className="text-[12px] text-[#7a8fa3]">
        {selected ? `Sending to ${selected.name}` : `${matches.length} of ${active.length} companies`}
      </p>
    </fieldset>
  )
}
