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
import { Input, Select, Textarea } from '@/components/ui/Input'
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
    defaultValues: { invoiceId: invoiceIdParam, courier: '', trackingNumber: '', shipmentDate: '', receiver: '', notes: '' },
  })
  const { register, handleSubmit, formState: { errors } } = form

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
    mutationFn: ({ invoiceId, ...payload }: CreateShipmentFormData) => createShipment(invoiceId, payload),
    onSuccess: (result, vars) => {
      queryClient.invalidateQueries({ queryKey: ['shipment-list'] })
      queryClient.invalidateQueries({ queryKey: ['invoice-shipments', vars.invoiceId] })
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
            <FormField label="Invoice" required className="col-span-2" error={errors.invoiceId?.message}
              hint={invoicesError ? undefined : 'A shipment belongs to one invoice. The backend does not require the invoice to be paid to create it; completion does.'}>
              {invoiceIdParam ? (
                <>
                  <Input value={linked?.invoiceNumber ?? invoiceIdParam} readOnly disabled />
                  <input type="hidden" {...register('invoiceId')} />
                </>
              ) : invoicesError ? (
                <p role="alert" className="text-[12px] text-[#d93025]">
                  Could not load invoices. <button type="button" className="underline" onClick={() => refetch()}>Retry</button>
                </p>
              ) : (
                <Select
                  placeholder={invoicesLoading ? 'Loading invoices…' : 'Select invoice'}
                  error={!!errors.invoiceId}
                  options={(invoices?.items ?? []).map((i) => ({ value: i.id, label: i.invoiceNumber }))}
                  {...register('invoiceId')}
                />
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
