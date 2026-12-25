'use client'

import { useEffect, useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, X } from 'lucide-react'
import { createOutgoingPaymentSchema, type CreateOutgoingPaymentFormData } from '@/lib/validations/outgoingPayment'
import { createOutgoingPayment } from '@/lib/api/outgoingPayment'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { FormField, FormSection } from '@/components/form/FormField'
import { Input, Select } from '@/components/ui/Input'
import { formatCurrency } from '@/lib/format'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'

export function OutgoingPaymentCreateClient() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()

  const policyIdParam = searchParams.get('policyId') ?? ''
  const participantIdParam = searchParams.get('participantId') ?? ''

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

  const createMutation = useMutation({
    mutationFn: (data: CreateOutgoingPaymentFormData) => createOutgoingPayment(data.policyId, data),
    onSuccess: (result, variables) => {
      queryClient.invalidateQueries({ queryKey: ['outgoing-payment-list', variables.policyId] })
      success('Payment Recorded', 'The outgoing payment has been created.')
      router.push(ROUTES.outgoingPayment.detail(result.id, variables.policyId))
    },
    onError: (err: unknown) => {
      const message = err instanceof Error ? err.message : 'Could not create the payment.'
      toastError('Save failed', message)
    },
  })

  const onSubmit = (data: CreateOutgoingPaymentFormData) => createMutation.mutate(data)

  const cancel = () => {
    reset()
    router.push(ROUTES.outgoingPayment.list)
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
                <FormField label="Policy" error={errors.policyId?.message}>
                  <Input
                    {...register('policyId')}
                    placeholder="Policy ID"
                    disabled
                  />
                </FormField>

                <FormField label="Participant" error={errors.policyParticipantId?.message}>
                  <Input
                    {...register('policyParticipantId')}
                    placeholder="Participant ID"
                    disabled
                  />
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
