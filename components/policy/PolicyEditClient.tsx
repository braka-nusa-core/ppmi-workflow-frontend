'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, X } from 'lucide-react'
import { updatePolicySchema, type UpdatePolicyFormData } from '@/lib/validations/policy'
import { fetchPolicyDetail, updatePolicy, uploadPolicyDocument } from '@/lib/api/policy'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { POLICY_FILE_ACCEPT, POLICY_FILE_MAX_BYTES } from './PolicyCreateClient'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { FormField, FormSection } from '@/components/form/FormField'
import { Input } from '@/components/ui/Input'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'

interface PolicyEditClientProps {
  id: string
}

export function PolicyEditClient({ id }: PolicyEditClientProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()

  const { data: policy, isLoading, isError, refetch } = useQuery({
    queryKey: ['policy-detail', id],
    queryFn:  () => fetchPolicyDetail(id),
  })

  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  const form = useForm<UpdatePolicyFormData>({
    resolver: zodResolver(updatePolicySchema),
    defaultValues: { policyNumber: '', policyDate: '', periodStart: '', periodEnd: '' },
  })

  const { register, handleSubmit, reset, formState: { errors } } = form

  useEffect(() => {
    if (policy) {
      // <input type="date"> needs yyyy-mm-dd; the backend returns ISO timestamps.
      reset({
        policyNumber: policy.policyNumber,
        policyDate:   (policy.policyDate ?? '').slice(0, 10),
        periodStart:  (policy.periodStart ?? '').slice(0, 10),
        periodEnd:    (policy.periodEnd ?? '').slice(0, 10),
      })
    }
  }, [policy, reset])

  const updateMutation = useMutation({
    mutationFn: async (data: UpdatePolicyFormData) => {
      await updatePolicy(id, data)                       // PATCH /policies/:id
      if (file) await uploadPolicyDocument(id, file)     // POST /policies/:id/document
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['policy-detail', id] })
      queryClient.invalidateQueries({ queryKey: ['policy-list'] })
      success('Policy Updated', 'The policy has been updated successfully.')
      router.push(ROUTES.policy.detail(id))
    },
    onError: (err) => {
      toastError('Save failed', apiErrorMessage(err, 'Could not update the policy. It can only be edited while it is Policy Issued.'))
    },
  })

  const onSubmit = (data: UpdatePolicyFormData) => updateMutation.mutate(data)

  if (isLoading) {
    return (
      <div className="page-container">
        <LoadingSkeleton />
      </div>
    )
  }

  if (isError || !policy) {
    return (
      <div className="page-container flex items-center justify-center min-h-[400px]">
        <ErrorState message="Failed to load policy" description="The policy record could not be loaded." onRetry={() => refetch()} />
      </div>
    )
  }

  // Backend: PATCH is only accepted while the policy is POLICY_ISSUED.
  const locked = policy.status === 'PLACEMENT_COMPLETED' || policy.status === 'READY_FOR_RFI'

  const onFile = (f: File | null) => {
    if (f && f.size > POLICY_FILE_MAX_BYTES) { setFile(null); setFileError('The file is larger than 50 MB.'); return }
    setFileError(null); setFile(f)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="page-container pb-0">
        <PageHeader
          title={`Edit ${policy.policyNumber}`}
          breadcrumbs={[
            { label: 'Policy Placement', href: ROUTES.policy.list },
            { label: policy.policyNumber, href: ROUTES.policy.detail(id) },
            { label: 'Edit' },
          ]}
        />
      </div>

      <div className="flex-1 overflow-y-auto page-container pt-6">
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormSection title="Policy Details" columns={2}>
            {locked && (
              <p role="alert" className="col-span-2 text-[12px] text-[#7a3800] rounded border border-[#f0b87a] bg-[#fdf2e8] px-3 py-2">
                The placement is completed, so the policy can no longer be edited.
              </p>
            )}
            <FormField label="Quotation" className="col-span-2">
              <Input value={policy.quotationNumber ?? policy.quotationId} readOnly disabled className="bg-[#f7f9fb] cursor-not-allowed" />
            </FormField>

            <FormField label="Policy Number" required error={errors.policyNumber?.message}>
              <Input error={!!errors.policyNumber} disabled={locked} {...register('policyNumber')} />
            </FormField>

            <FormField label="Policy Date" error={errors.policyDate?.message}>
              <Input type="date" error={!!errors.policyDate} disabled={locked} {...register('policyDate')} />
            </FormField>

            <FormField label="Period Start" error={errors.periodStart?.message}>
              <Input type="date" error={!!errors.periodStart} disabled={locked} {...register('periodStart')} />
            </FormField>

            <FormField label="Period End" error={errors.periodEnd?.message}>
              <Input type="date" error={!!errors.periodEnd} disabled={locked} {...register('periodEnd')} />
            </FormField>

            <FormField label="Policy Document" className="col-span-2" error={fileError ?? undefined}>
              {policy.policyDocumentName && <p className="text-[11px] text-[#7a8fa3] mb-1">Current: {policy.policyDocumentName}. Choosing a file replaces it.</p>}
              <input type="file" data-testid="policy-file" accept={POLICY_FILE_ACCEPT} disabled={locked} onChange={(e) => onFile(e.target.files?.[0] ?? null)} className="block w-full text-[12px] text-[#3a5068]" />
            </FormField>
          </FormSection>

          <div className="h-20" />
        </form>
      </div>

      <div
        className="sticky bottom-0 z-30 flex items-center justify-between px-6 py-3"
        style={{ background: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(8px)', borderTop: '1px solid #d5e3ef', boxShadow: '0 -4px 16px rgba(7,25,52,0.06)' }}
      >
        <Button variant="ghost" size="sm" icon={<X size={13} />} onClick={() => router.push(ROUTES.policy.detail(id))}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" icon={<Save size={13} />} loading={updateMutation.isPending} disabled={locked} onClick={handleSubmit(onSubmit)}>
          Save Changes
        </Button>
      </div>
    </div>
  )
}