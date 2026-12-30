'use client'

import { isFullyInvoiced, isSlotTakenError } from '@/lib/invoiceSlots'
import { useState, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, X, AlertCircle } from 'lucide-react'
import { createInvoiceSchema, type CreateInvoiceFormData } from '@/lib/validations/invoice'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { fetchInvoiceDraft, createInvoice, previewInvoice } from '@/lib/api/invoice'
import { fetchRfiDetail } from '@/lib/api/rfi'
import { InvoiceRfiPicker } from './InvoiceRfiPicker'
import type { InvoicePreview } from '@/types/invoice'
import { cleanInvoiceValues, toDateInput } from '@/lib/invoiceForm'
import { InvoiceFormSections } from './InvoiceFormSections'
import { InvoicePreviewPanel } from './InvoicePreviewPanel'

export function InvoiceCreateClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const qc = useQueryClient()
  const requestInvoiceId = searchParams.get('requestInvoiceId') ?? ''
  // One invoice per vessel: null = let the backend choose (first vessel without an invoice); '' = invoice without a vessel.
  const [vesselChoice, setVesselChoice] = useState<string | null>(null)

  const [apiError, setApiError] = useState<string | null>(null)
  const [preview, setPreview] = useState<InvoicePreview | null>(null)

  const [previewError, setPreviewError] = useState(false)

  const form = useForm<CreateInvoiceFormData>({
    resolver: (values, context, options) => zodResolver(createInvoiceSchema)(cleanInvoiceValues(values), context, options),
    defaultValues: {
      currency: 'IDR',
      paymentTermDays: 14,
      items: [],
      issueDate: toDateInput(new Date()),
    },
  })

  const { handleSubmit, formState: { errors }, setValue, watch } = form
  const formValues = watch()
  const previewKey = JSON.stringify(formValues)

  // Fetch RFI detail
  const { data: rfi } = useQuery({
    queryKey: ['rfi-detail', requestInvoiceId],
    queryFn: () => fetchRfiDetail(requestInvoiceId),
    enabled: !!requestInvoiceId,
  })

  // Fetch draft (prefilled from backend)
  const { data: draft, isLoading: loadingDraft, error: draftError } = useQuery({
    queryKey: ['invoice-draft', requestInvoiceId, vesselChoice],
    queryFn: () => fetchInvoiceDraft(requestInvoiceId, vesselChoice || undefined),
    enabled: !!requestInvoiceId,
  })

  // Auto-fill form from draft
  useEffect(() => {
    if (!draft) return
    setValue('invoiceNumber', draft.invoiceNumber)
    setValue('issueDate', toDateInput(draft.issueDate))
    setValue('dueDate', toDateInput(draft.dueDate))
    setValue('paymentTermDays', draft.paymentTermDays ?? 14)
    setValue('currency', draft.currency)
    setValue('insuranceTypeLabel', draft.insuranceTypeLabel ?? '')
    setValue('billToName', draft.billToName ?? '')
    setValue('billToAddress', draft.billToAddress ?? '')
    setValue('coverName', draft.coverName ?? '')
    setValue('items', (draft.items ?? []) as any)
    setValue('discount', draft.discount ?? undefined)
    setValue('stampDutyPolicyCost', draft.stampDutyPolicyCost ?? undefined)
    setValue('bankId', draft.bankId ?? undefined)
    setValue('paymentDetail', draft.paymentDetail ?? '')
    // Set initial preview from draft
    setPreview({
      items: draft.items,
      grossPremium: draft.grossPremium,
      discount: draft.discount,
      nettPremium: draft.nettPremium,
      stampDutyPolicyCost: draft.stampDutyPolicyCost,
      balanceDue: draft.balanceDue,
      amountInWords: draft.amountInWords,
    })
  }, [draft, setValue])

  // Live preview: debounced preview API call
  useEffect(() => {
    const timer = setTimeout(async () => {
      if (!formValues.items?.length || !formValues.billToName || !formValues.currency) return
      try {
        const result = await previewInvoice(cleanInvoiceValues({
          ...formValues,
          issueDate: formValues.issueDate || new Date(),
        }))
        setPreview(result)
        setPreviewError(false)
      } catch {
        setPreviewError(true)
      }
    }, 500)
    return () => clearTimeout(timer)
    // Keyed on the values, not the object identity, so an unchanged form does not call the preview again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey])

  const createMutation = useMutation({
    // vesselId/vesselName come from the draft (backend copies the printed name from the vessel master when vesselId is set).
    mutationFn: (data: CreateInvoiceFormData) => createInvoice(requestInvoiceId, {
      ...data,
      ...(draft?.vesselId ? { vesselId: draft.vesselId } : { vesselId: null, vesselName: draft?.vesselName ?? undefined }),
    }),
    onSuccess: (invoice) => {
      qc.invalidateQueries({ queryKey: ['invoice-list'] })
      qc.invalidateQueries({ queryKey: ['rfi-detail', requestInvoiceId] })
      qc.invalidateQueries({ queryKey: ['invoice-draft', requestInvoiceId] })
      router.push(`/dashboard/invoice/${invoice.id}`)
    },
    onError: (err: Error) => setApiError(err.message),
  })

  const onSubmit = (data: CreateInvoiceFormData) => {
    setApiError(null)
    createMutation.mutate(data)
  }

  // Opened directly for a request whose vessels are all invoiced: offer no second form.
  if (requestInvoiceId && ((draft && isFullyInvoiced(draft)) || isSlotTakenError(draftError))) {
    return (
      <div className="page-container">
        <PageHeader title="New Invoice" breadcrumbs={[{ label: 'Invoice', href: '/dashboard/invoice' }, { label: 'New' }]} />
        <p className="text-sm text-[#4a5a6a]">This request for invoice already has its invoice.</p>
        <Button variant="secondary" className="mt-3" onClick={() => router.push('/dashboard/invoice/new')}>Choose another request</Button>
      </div>
    )
  }

  if (!requestInvoiceId) {
    return (
      <div className="page-container">
        <PageHeader title="New Invoice" breadcrumbs={[{ label: 'Invoice', href: '/dashboard/invoice' }, { label: 'New' }]} />
        <InvoiceRfiPicker />
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen">
      <div className="page-container pb-0">
        <PageHeader
          title="New Invoice"
          description={rfi ? `Creating invoice from RFI ${rfi.requestNumber}` : 'Create invoice from Request for Invoice'}
          breadcrumbs={[{ label: 'Invoice', href: '/dashboard/invoice' }, { label: 'New' }]}
        />
      </div>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* LEFT: Form */}
        <div className="flex-1 overflow-y-auto page-container py-6">
          {loadingDraft && <p className="text-sm text-gray-600">Loading draft...</p>}

          {apiError && (
            <div className="flex items-start gap-2 px-4 py-3 mb-6 rounded-lg bg-red-50 border border-red-200">
              <AlertCircle size={16} className="text-red-600 mt-0.5" />
              <p className="text-sm text-red-800">{apiError}</p>
            </div>
          )}

          {draft && draft.vessels.length > 0 && (
            <div className="mb-6 p-4 rounded-lg border border-[#d5e3ef] bg-white">
              <label htmlFor="invoice-vessel" className="block text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">
                Vessel (one invoice per vessel)
              </label>
              <select
                id="invoice-vessel"
                value={draft.vesselId ?? ''}
                onChange={(e) => setVesselChoice(e.target.value || null)}
                className="w-full rounded border border-[#d5e3ef] px-3 py-2 text-[13px] text-[#18273a]"
              >
                {!draft.vesselId && <option value="">{draft.vesselName ?? 'Invoice without a vessel'}</option>}
                {draft.vessels.map((v) => (
                  <option key={v.vesselId ?? v.name} value={v.vesselId ?? ''} disabled={!v.vesselId || !!v.invoiceId}>
                    {v.name}{v.invoiceNumber ? ` — invoice ${v.invoiceNumber} already issued` : ''}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[#7a8fa3] mt-1">Vessels that already have an invoice are disabled. The printed vessel name is copied from the vessel master.</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit, () => setApiError('Some fields are missing or invalid. Check the highlighted fields and the items.'))} className="space-y-6">
            <InvoiceFormSections form={form} />

            {/* Footer */}
            <div className="flex items-center justify-between pt-6 border-t">
              <Button variant="ghost" icon={<X size={14} />} onClick={() => router.push('/dashboard/invoice')}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                icon={<Save size={14} />}
                loading={createMutation.isPending}
              >
                Issue Invoice
              </Button>
            </div>
          </form>
        </div>

        {/* RIGHT: Live Preview - stacks below on mobile/tablet */}
        <div className="w-full lg:w-[480px] lg:border-l bg-gray-50 overflow-y-auto">
          {previewError && (
            <p role="status" className="px-6 pt-4 text-xs text-amber-700">Totals are not up to date. Complete the item descriptions and check the amounts.</p>
          )}
          <InvoicePreviewPanel
            formValues={formValues}
            preview={preview}
            vesselName={draft?.vesselName}
          />
        </div>
      </div>
    </div>
  )
}
