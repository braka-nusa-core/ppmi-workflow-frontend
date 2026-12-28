'use client'

import { useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Save, X } from 'lucide-react'
import { createOutgoingPaymentSchema, type CreateOutgoingPaymentFormData } from '@/lib/validations/outgoingPayment'
import { createOutgoingPayment, fetchOutgoingPaymentList } from '@/lib/api/outgoingPayment'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { FormField, FormSection } from '@/components/form/FormField'
import { Input, Select } from '@/components/ui/Input'
import { ErrorState } from '@/components/feedback/ErrorState'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'

export function OutgoingPaymentCreateClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const { canCreate } = usePaymentPermissions()

  const policyIdParam = searchParams.get('policyId') ?? ''
  const participantIdParam = searchParams.get('participantId') ?? ''

  // Names instead of IDs, and the insurer's share as the starting amount.
  const list = useQuery({
    queryKey: ['outgoing-payment-list', policyIdParam],
    queryFn:  () => fetchOutgoingPaymentList(policyIdParam),
    enabled:  !!policyIdParam,
  })
  const participant = list.data?.participants.find((p) => p.id === participantIdParam)

  const form = useForm<CreateOutgoingPaymentFormData>({
    resolver: zodResolver(createOutgoingPaymentSchema),
    defaultValues: {
      policyId: policyIdParam,
      policyParticipantId: participantIdParam,
      amount: 0,
      currency: 'IDR',
      notes: '',
    },
  })

  const { register, handleSubmit, formState: { errors }, setValue, watch, reset } = form
  const selectedParticipantId = watch('policyParticipantId')
  const selectedAmount = watch('amount')

  useEffect(() => {
    if (policyIdParam) setValue('policyId', policyIdParam)
    if (participantIdParam) setValue('policyParticipantId', participantIdParam)
  }, [policyIdParam, participantIdParam, setValue])

  // The suggestion is in the invoice currency, so the payment must start in it too.
  const invoiceCurrency = list.data?.invoice?.currency
  useEffect(() => {
    if (invoiceCurrency) setValue('currency', invoiceCurrency)
  }, [invoiceCurrency, setValue])

  // One payment per participant: open the existing one instead of failing on save.
  const existingId = participant?.outgoingPayment?.id
  useEffect(() => {
    if (existingId) router.replace(ROUTES.outgoingPayment.detail(existingId, policyIdParam))
  }, [existingId, policyIdParam, router])

  useEffect(() => {
    const suggested = Number(participant?.suggestedAmount)
    if (suggested > 0) setValue('amount', suggested)
  }, [participant?.suggestedAmount, setValue])

  const createMutation = useMutation({
    mutationFn: (data: CreateOutgoingPaymentFormData) => createOutgoingPayment(data.policyId, data),
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['outgoing-payment-list', variables.policyId] })
      success('Payment Recorded', 'The outgoing payment has been created.')
      router.push(ROUTES.outgoingPayment.detail(result.id, variables.policyId))
    },
    onError: (err: unknown) => {
      toastError('Save failed', apiErrorMessage(err, 'Could not create the payment.'))
    },
  })

  const onSubmit = (data: CreateOutgoingPaymentFormData) => createMutation.mutate(data)

  if (!canCreate) {
    return <div className="page-container"><ErrorState message="You cannot do this" description="This needs the payment:create permission." /></div>
  }

  const cancel = () => {
    reset()
    router.push(policyIdParam ? `${ROUTES.outgoingPayment.list}?policyId=${policyIdParam}` : ROUTES.outgoingPayment.list)
  }

  return (
    <>
      <PageHeader
        title="New Outgoing Payment"
        description="Record a payment to an insurance company participant"
        breadcrumbs={[{ label: 'Outgoing Payment', href: ROUTES.outgoingPayment.list }, { label: 'New Payment' }]}
        actions={
          <>
            <Button variant="ghost" size="sm" onClick={cancel}>
              <X className="w-4 h-4 mr-2" />
              Cancel
            </Button>
            <Button onClick={handleSubmit(onSubmit)} disabled={createMutation.isPending}>
              <Save className="w-4 h-4 mr-2" />
              {createMutation.isPending ? 'Saving...' : 'Save Payment'}
            </Button>
          </>
        }
      />

      <div className="page-container">
        <div className="card">
          <div className="card-header">
            <h3 className="text-base font-semibold">Payment Details</h3>
          </div>
          <div className="card-body">
            <form className="space-y-6" onSubmit={handleSubmit(onSubmit)}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <FormField label="Insurance Company" error={errors.policyParticipantId?.message ?? errors.policyId?.message} className="md:col-span-2">
                  <Input readOnly disabled value={participant ? `${participant.insuranceCompany.name} (${participant.role}, ${participant.share}%)` : list.isLoading ? 'Loading…' : ''} />
                </FormField>

                <FormField label="Amount" error={errors.amount?.message}>
                  <Input
                    {...register('amount', { valueAsNumber: true })}
                    type="number"
                    min="0"
                    step="0.01"
                    placeholder="0.00"
                  />
                </FormField>

                <FormField label="Currency" error={errors.currency?.message}>
                  <Select
                    {...register('currency')}
                    options={[
                      { value: 'IDR', label: 'IDR - Indonesian Rupiah' },
                      { value: 'USD', label: 'USD - US Dollar' },
                    ]}
                  />
                </FormField>
              </div>

              <FormField label="Notes" error={errors.notes?.message}>
                <textarea
                  {...register('notes')}
                  className="w-full p-3 border rounded-md"
                  placeholder="Payment notes..."
                  rows={3}
                />
              </FormField>

              <div className="pt-4 border-t">
                <p className="text-sm text-muted-foreground">
                  By saving this payment, you are recording a payment from PPMI to the selected participant. The payment amount cannot be reduced below existing installments.
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>
  )
}
