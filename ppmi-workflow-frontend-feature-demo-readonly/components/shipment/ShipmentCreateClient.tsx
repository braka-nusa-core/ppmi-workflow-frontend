'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, X } from 'lucide-react'
import { createShipmentSchema, type CreateShipmentFormData } from '@/lib/validations/shipment'
import { createShipment } from '@/lib/api/shipment'
import { fetchInvoiceList, fetchInvoiceDetail } from '@/lib/api/invoice'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { FormField, FormSection } from '@/components/form/FormField'
import { Input, Textarea } from '@/components/ui/Input'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useShipmentPermissions } from '@/hooks/useShipmentPermissions'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'

export function ShipmentCreateClient() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const { canCreate } = useShipmentPermissions()
  const invoiceIdParam = useSearchParams().get('invoiceId') ?? ''

  const form = useForm<CreateShipmentFormData>({
    resolver: zodResolver(createShipmentSchema),
    defaultValues: { invoiceIds: invoiceIdParam ? [invoiceIdParam] : [], courier: '', trackingNumber: '', shipmentDate: '', receiver: '', notes: '' },
  })
  const { register, handleSubmit, watch, setValue, formState: { errors } } = form
  const selected = watch('invoiceIds')
  const toggleInvoice = (invoiceId: string) =>
    setValue('invoiceIds', selected.includes(invoiceId) ? selected.filter((i) => i !== invoiceId) : [...selected, invoiceId], { shouldValidate: true })

  // Linked invoice (from the Invoice page) or a picker of invoices.
  const { data: linked } = useQuery({
    queryKey: ['invoice-detail', invoiceIdParam],
    queryFn: () => fetchInvoiceDetail(invoiceIdParam),
    enabled: !!invoiceIdParam,
  })
  const { data: invoices, isLoading: invoicesLoading, isError: invoicesError, refetch } = useQuery({
    queryKey: ['invoice-list', { picker: true }],
    queryFn: () => fetchInvoiceList({ limit: 100 }),
    enabled: !invoiceIdParam,
  })

  const mutation = useMutation({
    mutationFn: (payload: CreateShipmentFormData) => createShipment(payload),
    onSuccess: (result, vars) => {
      queryClient.invalidateQueries({ queryKey: ['shipment-list'] })
      vars.invoiceIds.forEach((invoiceId) => queryClient.invalidateQueries({ queryKey: ['invoice-shipments', invoiceId] }))
      success('Shipment Created', 'The shipment has been recorded with status Shipped.')
      router.push(ROUTES.shipment.detail(result.id))
    },
    onError: (err) => toastError('Save failed', apiErrorMessage(err, 'Could not create the shipment.')),
  })

  const backHref = invoiceIdParam ? `/dashboard/invoice/${invoiceIdParam}` : ROUTES.shipment.list

  if (!canCreate) {
    return (
      <div className="page-container">
        <ErrorState message="You cannot create shipments" description="Creating a shipment requires the shipment:create permission." />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="New Shipment"
        description={linked ? `For invoice ${linked.invoiceNumber}` : 'Record the dispatch of policy documents'}
        breadcrumbs={[{ label: 'Shipment', href: ROUTES.shipment.list }, { label: 'New Shipment' }]}
        actions={
          <>
            <Button variant="ghost" size="sm" icon={<X size={13} />} onClick={() => router.push(backHref)}>Cancel</Button>
            <Button variant="primary" size="sm" icon={<Save size={13} />} loading={mutation.isPending} onClick={handleSubmit((d) => mutation.mutate(d))}>
              Create Shipment
            </Button>
          </>
        }
      />
      <div className="page-container">
        <form onSubmit={handleSubmit((d) => mutation.mutate(d))} noValidate className="max-w-3xl">
          <FormSection title="Shipment Details" columns={2}>
            <FormField label="Invoices" required className="col-span-2" error={errors.invoiceIds?.message as string | undefined}
              hint={invoicesError ? undefined : 'One shipment can cover several invoices. Completion needs every invoice to be PAID; creating does not.'}>
              {invoiceIdParam ? (
                <Input value={linked?.invoiceNumber ?? invoiceIdParam} readOnly disabled />
              ) : invoicesError ? (
                <p role="alert" className="text-[12px] text-[#d93025]">
                  Could not load invoices. <button type="button" className="underline" onClick={() => refetch()}>Retry</button>
                </p>
              ) : invoicesLoading ? (
                <p className="text-[12px] text-[#7a8fa3]">Loading invoices…</p>
              ) : (invoices?.items ?? []).length === 0 ? (
                <p className="text-[12px] text-[#7a8fa3]">No invoice yet. Create an invoice first.</p>
              ) : (
                <ul className="max-h-56 overflow-y-auto rounded border border-[#d5e3ef] divide-y divide-[#edf1f5]" aria-label="Invoices">
                  {(invoices?.items ?? []).map((i) => (
                    <li key={i.id}>
                      <label className="flex items-center gap-2 px-3 py-2 text-[13px] cursor-pointer hover:bg-[#f7f9fb]">
                        <input type="checkbox" checked={selected.includes(i.id)} onChange={() => toggleInvoice(i.id)} />
                        <span className="font-mono">{i.invoiceNumber}</span>
                        {i.vesselName && <span className="text-[11px] text-[#7a8fa3]">{i.vesselName}</span>}
                        <span className="ml-auto text-[11px] text-[#7a8fa3]">{i.status.replace('_', ' ').toLowerCase()}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </FormField>
            <FormField label="Courier" error={errors.courier?.message}>
              <Input placeholder="e.g. JNE, DHL" {...register('courier')} />
            </FormField>
            <FormField label="Resi / Tracking Number" error={errors.trackingNumber?.message}>
              <Input placeholder="Receipt (resi) number" {...register('trackingNumber')} />
            </FormField>
            <FormField label="Shipment Date" error={errors.shipmentDate?.message}>
              <Input type="date" {...register('shipmentDate')} />
            </FormField>
            <FormField label="Recipient Name" error={errors.receiver?.message}>
              <Input {...register('receiver')} />
            </FormField>
            <FormField label="Notes" className="col-span-2" error={errors.notes?.message}>
              <Textarea rows={3} {...register('notes')} />
            </FormField>
          </FormSection>
        </form>
      </div>
    </>
  )
}
