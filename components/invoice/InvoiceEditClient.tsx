'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, X, AlertCircle } from 'lucide-react'
import { createInvoiceSchema, type CreateInvoiceFormData } from '@/lib/validations/invoice'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { fetchInvoiceDetail, updateInvoice, previewInvoice } from '@/lib/api/invoice'
import type { InvoicePreview } from '@/types/invoice'
import { cleanInvoiceValues, toDateInput } from '@/lib/invoiceForm'
import { InvoiceFormSections } from './InvoiceFormSections'
import { InvoicePreviewPanel } from './InvoicePreviewPanel'

interface Props {
  id: string
}

export function InvoiceEditClient({ id }: Props) {
  const router = useRouter()
  const qc = useQueryClient()
  const [apiError, setApiError] = useState<string | null>(null)
  const [preview, setPreview] = useState<InvoicePreview | null>(null)

  const [previewError, setPreviewError] = useState(false)

  const form = useForm<CreateInvoiceFormData>({
    resolver: (values, context, options) => zodResolver(createInvoiceSchema)(cleanInvoiceValues(values, null), context, options),
    defaultValues: {
      currency: 'IDR',
      paymentTermDays: 14,
      items: [],
      issueDate: toDateInput(new Date()),
    },
  })

  const { handleSubmit, formState: { errors }, setValue, watch, reset } = form
  const formValues = watch()
  const previewKey = JSON.stringify(formValues)

  // Fetch existing invoice
  const { data: invoice, isLoading } = useQuery({
    queryKey: ['invoice-detail', id],
    queryFn: () => fetchInvoiceDetail(id),
  })

  // Populate form from existing invoice
  useEffect(() => {
    if (!invoice) return
    reset({
      invoiceNumber: invoice.invoiceNumber,
      issueDate: toDateInput(invoice.issueDate ?? new Date()),
      dueDate: toDateInput(invoice.dueDate ?? new Date()),
      paymentTermDays: invoice.paymentTermDays ?? 14,
      currency: invoice.currency,
      insuranceTypeLabel: invoice.insuranceTypeLabel ?? undefined,
      billToName: invoice.billToName ?? '',
      billToAddress: invoice.billToAddress ?? undefined,
      coverName: invoice.coverName ?? undefined,
      items: invoice.items?.map((item) => ({
        description: item.description,
        policyNumber: item.policyNumber ?? undefined,
        voyageFrom: item.voyageFrom ?? undefined,
        voyageTo: item.voyageTo ?? undefined,
        subjectInterest: item.subjectInterest ?? undefined,
        sailingStart: item.sailingStart ? new Date(item.sailingStart) : undefined,
        sailingEnd: item.sailingEnd ? new Date(item.sailingEnd) : undefined,
        sumInsured: item.sumInsured ?? undefined,
        rate: item.rate ?? undefined,
        total: item.total ?? undefined,
      })) ?? [],
      discount: invoice.discount ?? undefined,
      stampDutyPolicyCost: invoice.stampDutyPolicyCost ?? undefined,
      bankId: invoice.bankId ?? undefined,
      paymentDetail: invoice.paymentDetail ?? undefined,
      notes: invoice.notes ?? undefined,
      signerName: invoice.signerName ?? undefined,
      signerTitle: invoice.signerTitle ?? undefined,
    })
    // Set initial preview from existing amounts
    if (invoice.grandTotal) {
      setPreview({
        items: invoice.items ?? [],
        grossPremium: invoice.grossPremium ?? null,
        discount: invoice.discount ?? null,
        nettPremium: invoice.nettPremium ?? null,
        stampDutyPolicyCost: invoice.stampDutyPolicyCost ?? null,
        balanceDue: invoice.balanceDue ?? null,
        amountInWords: invoice.amountInWords ?? '',
      })
    }
  }, [invoice, reset])

  // Live preview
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
  // Keyed on the values: watch() returns a new object every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewKey])

  const updateMutation = useMutation({
    mutationFn: (data: CreateInvoiceFormData) => updateInvoice(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invoice-detail', id] })
      qc.invalidateQueries({ queryKey: ['invoice-list'] })
      router.push(`/dashboard/invoice/${id}`)
    },
    onError: (err: Error) => setApiError(err.message),
  })

  const onSubmit = (data: CreateInvoiceFormData) => {
    setApiError(null)
    updateMutation.mutate(data)
  }

  if (isLoading) {
    return (
      <div className="page-container">
        <p className="text-sm text-gray-500">Loading...</p>
      </div>
    )
  }

  if (!invoice) {
    return (
      <div className="page-container">
        <p className="text-sm text-red-600">Invoice not found</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen">
      <div className="page-container pb-0">
        <PageHeader
          title="Edit Invoice"
          description={invoice.invoiceNumber}
          breadcrumbs={[
            { label: 'Invoice', href: '/dashboard/invoice' },
            { label: invoice.invoiceNumber, href: `/dashboard/invoice/${id}` },
            { label: 'Edit' },
          ]}
        />
      </div>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* LEFT: Form */}
        <div className="flex-1 overflow-y-auto page-container py-6">
          {apiError && (
            <div className="flex items-start gap-2 px-4 py-3 mb-6 rounded-lg bg-red-50 border border-red-200">
              <AlertCircle size={16} className="text-red-600 mt-0.5" />
              <p className="text-sm text-red-800">{apiError}</p>
            </div>
          )}

          {/* Edit blocked warning */}
          {invoice.status !== 'INVOICE_ISSUED' && invoice.status !== 'UNPAID' && (
            <div className="flex items-start gap-2 px-4 py-3 mb-6 rounded-lg bg-yellow-50 border border-yellow-200">
              <AlertCircle size={16} className="text-yellow-600 mt-0.5" />
              <p className="text-sm text-yellow-800">
                Invoice has payments and can no longer be edited.
              </p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <InvoiceFormSections form={form} />

            <div className="flex items-center justify-between pt-6 border-t">
              <Button variant="ghost" icon={<X size={14} />} onClick={() => router.push(`/dashboard/invoice/${id}`)}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                icon={<Save size={14} />}
                loading={updateMutation.isPending}
                disabled={invoice.status !== 'INVOICE_ISSUED' && invoice.status !== 'UNPAID'}
              >
                Save Changes
              </Button>
            </div>
          </form>
        </div>

        {/* RIGHT: Live Preview - stacks below on mobile/tablet */}
        <div className="w-full lg:w-[480px] lg:border-l bg-gray-50 overflow-y-auto">
          {previewError && (
            <p role="status" className="px-6 pt-4 text-xs text-amber-700">Totals are not up to date. Complete the item descriptions and check the amounts.</p>
          )}
          <InvoicePreviewPanel formValues={formValues} preview={preview} vesselName={invoice.vesselName} />
        </div>
      </div>
    </div>
  )
}
