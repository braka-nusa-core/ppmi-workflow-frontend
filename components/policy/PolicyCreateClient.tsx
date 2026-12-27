'use client'

// Issue a policy for an INSURANCE_APPROVED quotation: POST quotations/:id/issue-policy (multipart).
// Policy Number is required; Policy Date, Period and the policy document are optional (backend issuePolicySchema).

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, X, Shield, AlertTriangle } from 'lucide-react'
import { createPolicySchema, type CreatePolicyFormData } from '@/lib/validations/policy'
import { createPolicy, fetchPlacement } from '@/lib/api/policy'
import { fetchQuotation, fetchQuotations } from '@/lib/api/quotations'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { FormField, FormSection } from '@/components/form/FormField'
import { Input, Select } from '@/components/ui/Input'
import { useAuth } from '@/context/AuthContext'
import { isTechnicalUnitOwner } from '@/lib/quotationEditability'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'

export const POLICY_FILE_ACCEPT = '.pdf,.png,.jpg,.jpeg,.gif,.webp,.doc,.docx,.xls,.xlsx,.ppt,.pptx'
export const POLICY_FILE_MAX_BYTES = 50 * 1024 * 1024 // backend MAX_FILE_SIZE

export function PolicyCreateClient() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const queryClient  = useQueryClient()
  const { success, error: toastError } = useToast()

  const quotationIdFromUrl = searchParams.get('quotationId') ?? ''
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)

  // Pre-fill from the quotation when navigated from it (real /quotations/:id, not the legacy /qs API).
  const { data: qs } = useQuery({
    queryKey: ['quotation', quotationIdFromUrl],
    queryFn:  () => fetchQuotation(quotationIdFromUrl),
    enabled:  !!quotationIdFromUrl,
  })
  const notApproved = !!qs && qs.status !== 'INSURANCE_APPROVED'

  // Choices for the Quotation field: insurer-approved quotations owned by the user's unit (the backend enforces both).
  const { user } = useAuth()
  const quotations = useQuery({ queryKey: ['quotations', 'ready-for-policy'], queryFn: fetchQuotations })
  const ready = (quotations.data ?? []).filter((q) => q.status === 'INSURANCE_APPROVED' && isTechnicalUnitOwner(q, user))
  const options = ready.map((q) => ({ value: q.id, label: [q.quotationNumber, q.client?.name].filter(Boolean).join(', ') }))
  if (qs && !ready.some((q) => q.id === qs.id)) options.push({ value: qs.id, label: qs.quotationNumber })

  // Read-only preview of what will be attached to the policy.
  const placement = useQuery({
    queryKey: ['quotation-placement', quotationIdFromUrl],
    queryFn:  () => fetchPlacement(quotationIdFromUrl),
    enabled:  !!quotationIdFromUrl,
  })

  const form = useForm<CreatePolicyFormData>({
    resolver: zodResolver(createPolicySchema),
    defaultValues: { quotationId: quotationIdFromUrl, policyNumber: '', policyDate: '', periodStart: '', periodEnd: '' },
  })
  const { register, handleSubmit, formState: { errors }, setValue } = form

  useEffect(() => {
    if (quotationIdFromUrl) setValue('quotationId', quotationIdFromUrl, { shouldValidate: true })
  }, [quotationIdFromUrl, setValue])

  const createMutation = useMutation({
    mutationFn: (data: CreatePolicyFormData) => createPolicy({ ...data, file }),
    onSuccess: ({ id }) => {
      queryClient.invalidateQueries({ queryKey: ['policy-list'] })
      queryClient.invalidateQueries({ queryKey: ['quotation', quotationIdFromUrl] })
      success('Policy Issued', 'The policy has been issued. You can now set the leader and members.')
      router.push(ROUTES.policy.detail(id))
    },
    onError: (err) => {
      toastError('Save failed', apiErrorMessage(err, 'Could not issue the policy. Ensure the quotation is Insurance Approved and does not already have a policy.'))
    },
  })

  const onSubmit = (data: CreatePolicyFormData) => createMutation.mutate(data)

  const onFile = (f: File | null) => {
    if (f && f.size > POLICY_FILE_MAX_BYTES) { setFile(null); setFileError('The file is larger than 50 MB.'); return }
    setFileError(null); setFile(f)
  }

  return (
    <div className="flex flex-col h-full">
      <div className="page-container pb-0">
        <PageHeader
          title="New Policy"
          description={qs ? `Issuing the policy for ${qs.quotationNumber}` : 'Issue the policy of an approved quotation'}
          breadcrumbs={[
            { label: 'Policy Placement', href: ROUTES.policy.list },
            { label: 'New Policy' },
          ]}
        />
      </div>

      <div className="flex-1 overflow-y-auto page-container pt-6">
        {qs && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg mb-6" style={{ background: '#e8f3fb', border: '1px solid #93c4e5' }}>
            <Shield size={14} className="text-[#123d6b] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[12px] font-semibold text-[#123d6b]">Linked to {qs.quotationNumber}</p>
              <p className="text-[11px] text-[#2d6495] mt-0.5">Quotation has been pre-filled. Review before submitting.</p>
            </div>
          </div>
        )}
        {notApproved && (
          <div role="alert" className="flex items-start gap-2.5 px-4 py-3 rounded-lg mb-6" style={{ background: '#fdf2e8', border: '1px solid #f0b87a' }}>
            <AlertTriangle size={14} className="text-[#7a3800] flex-shrink-0 mt-0.5" />
            <p className="text-[12px] text-[#7a3800]">
              This quotation is {qs!.status.replace(/_/g, ' ').toLowerCase()}. A policy can only be issued once the insurer has approved it (Insurance Approved).
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormSection title="Policy Details" columns={2}>
            <FormField label="Quotation" required className="col-span-2" error={errors.quotationId?.message}>
              <Select
                aria-label="Quotation"
                className="w-full"
                placeholder={quotations.isLoading ? 'Loading quotations…' : 'Choose an insurance-approved quotation'}
                options={options}
                value={quotationIdFromUrl}
                onChange={(e) => router.replace(`${ROUTES.policy.new}?quotationId=${e.target.value}`)}
              />
              {quotations.isError && (
                <p role="alert" className="text-[12px] text-[#8c1f1f] mt-1">
                  {apiErrorMessage(quotations.error, 'Could not load quotations.')}
                </p>
              )}
              {quotations.isSuccess && options.length === 0 && (
                <p className="text-[12px] text-[#7a8fa3] mt-1">
                  No quotation is ready. A quotation appears here after it is marked Insurance Approved.
                </p>
              )}
              <input type="hidden" {...register('quotationId')} />
            </FormField>

            {placement.data && (
              <div className="col-span-2 rounded-lg border border-[#dbe4ec] p-3 text-[12px] text-[#18273a]">
                <p className="font-semibold mb-1">Leader and members, total share {placement.data.totalShare}%</p>
                {placement.data.participants.map((p) => (
                  <div key={p.insuranceCompanyId} className="flex justify-between gap-3 py-0.5">
                    <span>{p.insuranceCompanyName} ({p.role})</span>
                    <span>{p.sharePercentage}%</span>
                  </div>
                ))}
                {Number(placement.data.totalShare) !== 100 && (
                  <p className="mt-1 text-[#7a3800]">The total is not 100% yet. Placement cannot be completed until it is.</p>
                )}
                <Link href={ROUTES.quotations.detail(quotationIdFromUrl)} className="inline-block mt-1 underline text-[#123d6b]">
                  Change on the quotation page
                </Link>
              </div>
            )}

            <FormField label="Policy Number" required error={errors.policyNumber?.message}>
              <Input placeholder="e.g. HM/2026/000123" error={!!errors.policyNumber} {...register('policyNumber')} />
            </FormField>

            <FormField label="Policy Date" error={errors.policyDate?.message}>
              <Input type="date" error={!!errors.policyDate} {...register('policyDate')} />
            </FormField>

            <FormField label="Period Start" error={errors.periodStart?.message}>
              <Input type="date" error={!!errors.periodStart} {...register('periodStart')} />
            </FormField>

            <FormField label="Period End" error={errors.periodEnd?.message}>
              <Input type="date" error={!!errors.periodEnd} {...register('periodEnd')} />
            </FormField>

            <FormField label="Policy Document" className="col-span-2" error={fileError ?? undefined}>
              <input
                type="file"
                data-testid="policy-file"
                accept={POLICY_FILE_ACCEPT}
                onChange={(e) => onFile(e.target.files?.[0] ?? null)}
                className="block w-full text-[12px] text-[#3a5068]"
              />
              <p className="text-[10px] text-[#9aa3ad] mt-1">Optional. PDF, image or Office document, up to 50 MB.</p>
            </FormField>
          </FormSection>

          <div className="h-20" />
        </form>
      </div>

      <div
        className="sticky bottom-0 z-30 flex items-center justify-between px-6 py-3"
        style={{ background: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(8px)', borderTop: '1px solid #d5e3ef', boxShadow: '0 -4px 16px rgba(7,25,52,0.06)' }}
      >
        <Button variant="ghost" size="sm" icon={<X size={13} />} onClick={() => router.push(ROUTES.policy.list)}>
          Cancel
        </Button>
        <Button variant="primary" size="sm" icon={<Save size={13} />} loading={createMutation.isPending} disabled={notApproved} onClick={handleSubmit(onSubmit)}>
          Issue Policy
        </Button>
      </div>
    </div>
  )
}
