'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/context/ToastContext'
import {
  fetchInvoiceNumberSettings, saveInvoiceNumberSetting, type InvoiceNumberSetting,
} from '@/lib/api/invoiceNumberSettings'
import type { ApiError } from '@/types/api'

const KEY = ['invoice-number-settings']
const VALID = /^[A-Z0-9]{1,10}$/ // same rule as the backend

function Row({ setting, canEdit }: { setting: InvoiceNumberSetting; canEdit: boolean }) {
  const queryClient = useQueryClient()
  const { success, error } = useToast()
  const [draft, setDraft] = useState<string | null>(null) // null = untouched
  const value = draft ?? setting.suffix
  const changed = value !== setting.suffix
  const invalid = !VALID.test(value)
  const inputId = `suffix-${setting.insuranceTypeId}`

  const save = useMutation({
    mutationFn: () => saveInvoiceNumberSetting(setting.insuranceTypeId, value),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: KEY })
      setDraft(null)
      success('Suffix saved', `${setting.insuranceTypeName} now uses ${value}.`)
    },
    onError: (e) => error('Could not save', (e as unknown as ApiError).message),
  })

  return (
    <form
      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
      onSubmit={(e) => { e.preventDefault(); if (changed && !invalid && !save.isPending) save.mutate() }}
    >
      <label htmlFor={inputId} className="min-w-0">
        <span className="block text-[13px] font-medium text-[#18273a]">{setting.insuranceTypeName}</span>
        <span className="block text-[12px] text-[#7a8fa3]">
          {setting.insuranceTypeCode}{setting.isDefault && ', using the default suffix'}
        </span>
      </label>
      <div className="flex items-center gap-2">
        <input
          id={inputId}
          value={value}
          maxLength={10}
          disabled={!canEdit || save.isPending}
          aria-invalid={invalid}
          onChange={(e) => setDraft(e.target.value.toUpperCase())}
          className="w-32 h-8 px-2 rounded border border-[#b5cede] text-[13px] font-mono focus:outline-none focus:ring-2 focus:ring-[#1e5f9e] disabled:bg-[#f7f9fb] aria-[invalid=true]:border-[#8c1f1f]"
        />
        {canEdit && (
          <button type="submit" className="btn btn-primary btn-sm" disabled={!changed || invalid || save.isPending}>
            {save.isPending ? 'Saving…' : 'Save'}
          </button>
        )}
      </div>
      {invalid && <p role="alert" className="w-full text-right text-[12px] text-[#8c1f1f]">Use 1 to 10 letters or numbers.</p>}
    </form>
  )
}

export function InvoiceNumberingCard({ canEdit }: { canEdit: boolean }) {
  const query = useQuery({ queryKey: KEY, queryFn: fetchInvoiceNumberSettings })

  return (
    <section className="card overflow-hidden">
      <div className="card-header">
        <div>
          <h2 className="text-[14px] font-semibold text-[#18273a]">Invoice numbering</h2>
          <p className="text-[12px] text-[#7a8fa3]">
            Number suffix per insurance type.{!canEdit && ' You can view but not change these.'}
          </p>
        </div>
      </div>
      {query.isLoading && <p role="status" className="px-5 py-4 text-[13px] text-[#7a8fa3]">Loading…</p>}
      {query.isError && (
        <p role="alert" className="px-5 py-4 text-[13px] text-[#8c1f1f]">
          Could not load invoice numbering.{' '}
          <button type="button" className="underline" onClick={() => { void query.refetch() }}>Try again</button>
        </p>
      )}
      {query.data?.length === 0 && <p className="px-5 py-4 text-[13px] text-[#7a8fa3]">No insurance types yet.</p>}
      <div className="divide-y divide-[#f0f4f7]">
        {query.data?.map((s) => <Row key={s.insuranceTypeId} setting={s} canEdit={canEdit} />)}
      </div>
    </section>
  )
}
