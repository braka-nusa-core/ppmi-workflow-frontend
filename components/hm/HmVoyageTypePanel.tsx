'use client'

// Voyage category of an H&M quotation (brief 18 Nov 2026 §2: Under Voyage / Single Voyage). The backend stores it on the
// quotation row and accepts it on PATCH /quotations/:id (DRAFT / REVISION only — enforced server-side). The H&M create DTO has no
// such field, so it is set here after the quotation exists. No business flow is attached to the value (not defined yet).
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { updateQuotation } from '@/lib/api/quotations'
import { quotationKeys } from '@/hooks/useQuotations'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { VOYAGE_TYPE_LABELS } from '@/lib/quotation-templates/shared/pniSettings'
import { useToast } from '@/context/ToastContext'
import type { Quotation, QuotationVoyageType } from '@/types/quotation'

export function voyageTypePayload(value: string): { voyageType: QuotationVoyageType | null } {
  return { voyageType: value === 'UNDER_VOYAGE' || value === 'SINGLE_VOYAGE' ? value : null }
}

export function HmVoyageTypePanel({ quotation, canEdit }: { quotation: Pick<Quotation, 'id' | 'voyageType'>; canEdit: boolean }) {
  const qc = useQueryClient()
  const { success, error: toastError } = useToast()
  const save = useMutation({
    mutationFn: (value: string) => updateQuotation(quotation.id, voyageTypePayload(value)),
    onSuccess: () => { qc.invalidateQueries({ queryKey: quotationKeys.detail(quotation.id) }); success('Voyage Type Saved', 'The voyage type was updated.') },
    onError: (e) => toastError('Could not save the voyage type', apiErrorMessage(e, 'Voyage type can only be changed while the quotation is a draft or in revision.')),
  })
  const current = quotation.voyageType ?? ''

  return (
    <section className="card" aria-label="Voyage type">
      <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Voyage Type</h3></div>
      <div className="card-body">
        {canEdit ? (
          <>
            <label htmlFor="hm-voyage-type" className="sr-only">Voyage type</label>
            <select id="hm-voyage-type" className="form-input w-full max-w-xs" value={current} disabled={save.isPending}
              onChange={(e) => save.mutate(e.target.value)}>
              <option value="">Not set</option>
              <option value="UNDER_VOYAGE">{VOYAGE_TYPE_LABELS.UNDER_VOYAGE}</option>
              <option value="SINGLE_VOYAGE">{VOYAGE_TYPE_LABELS.SINGLE_VOYAGE}</option>
            </select>
          </>
        ) : (
          <p className="text-[13px] text-[#18273a]">{current ? VOYAGE_TYPE_LABELS[current as QuotationVoyageType] : 'Not set'}</p>
        )}
      </div>
    </section>
  )
}
