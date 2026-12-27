'use client'

import { useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Save, X, ClipboardList, AlertTriangle } from 'lucide-react'
import { createRfiSchema, type CreateRfiFormData } from '@/lib/validations/rfi'
import { createRfi, fetchRfiList } from '@/lib/api/rfi'
import { fetchPolicyDetail, fetchPolicyList } from '@/lib/api/policy'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import Link from 'next/link'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { FormField, FormSection } from '@/components/form/FormField'
import { Select, Textarea } from '@/components/ui/Input'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'

export function RfiCreateClient() {
  const router       = useRouter()
  const searchParams = useSearchParams()
  const queryClient  = useQueryClient()
  const { success, error: toastError } = useToast()

  const policyIdFromUrl = searchParams.get('policyId') ?? ''

  const { data: policy } = useQuery({
    queryKey: ['policy-detail', policyIdFromUrl],
    queryFn:  () => fetchPolicyDetail(policyIdFromUrl),
    enabled:  !!policyIdFromUrl,
  })

  // Policies ready for an RFI: placement completed and no RFI yet (the backend allows one per policy).
  const policies = useQuery({
    queryKey: ['policy-list', 'ready-for-rfi'],
    queryFn:  () => fetchPolicyList({ status: 'PLACEMENT_COMPLETED', pageSize: 200 }),
  })
  const rfis = useQuery({ queryKey: ['rfi-list', 'all'], queryFn: () => fetchRfiList({ limit: 200 }) })
  const used = new Map((rfis.data?.data ?? []).map((r) => [r.policyId, r.id]))
  const options = (policies.data?.data ?? [])
    .filter((p) => !used.has(p.id))
    .map((p) => ({ value: p.id, label: [p.policyNumber, p.clientName].filter(Boolean).join(', ') }))
  if (policyIdFromUrl && !options.some((o) => o.value === policyIdFromUrl)) {
    options.push({ value: policyIdFromUrl, label: policy?.policyNumber ?? policyIdFromUrl })
  }
  const existingRfiId = used.get(policyIdFromUrl)

  const form = useForm<CreateRfiFormData>({
    resolver: zodResolver(createRfiSchema),
    defaultValues: { notes: '' },
  })

  const { register, handleSubmit, formState: { errors } } = form

  const createMutation = useMutation({
    mutationFn: (data: CreateRfiFormData) => createRfi(policyIdFromUrl, data),
    onSuccess: ({ id }) => {
      queryClient.invalidateQueries({ queryKey: ['rfi-list'] })
      success('RFI Created', 'The request has been created as a draft. Upload required documents before submitting.')
      router.push(ROUTES.rfi.detail(id))
    },
    onError: (err) => {
      toastError('Save failed', apiErrorMessage(err, 'Could not create the RFI.'))
    },
  })

  const onSubmit = (data: CreateRfiFormData) => createMutation.mutate(data)

  const policyNotReady = !!policy && policy.status !== 'PLACEMENT_COMPLETED' && policy.status !== 'READY_FOR_RFI'

  return (
    <div className="flex flex-col h-full">
      <div className="page-container pb-0">
        <PageHeader
          title="New Request For Invoice"
          description={policy ? `Creating RFI for ${policy.policyNumber}` : 'Create a new invoice request'}
          breadcrumbs={[
            { label: 'Request For Invoice', href: ROUTES.rfi.list },
            { label: 'New RFI' },
          ]}
        />
      </div>

      <div className="flex-1 overflow-y-auto page-container pt-6">
        {policy && !policyNotReady && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg mb-6" style={{ background: '#e8f3fb', border: '1px solid #93c4e5' }}>
            <ClipboardList size={14} className="text-[#123d6b] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[12px] font-semibold text-[#123d6b]">Linked to {policy.policyNumber}</p>
              <p className="text-[11px] text-[#2d6495] mt-0.5">Placement has been pre-filled. Review before submitting.</p>
            </div>
          </div>
        )}

        {policy && policyNotReady && (
          <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg mb-6" style={{ background: '#fdf2e8', border: '1px solid #f0b87a' }}>
            <AlertTriangle size={14} className="text-[#7a3800] flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-[12px] font-semibold text-[#7a3800]">Placement not yet completed</p>
              <p className="text-[11px] text-[#7a3800] mt-0.5">
                {policy.policyNumber} is still {policy.status.replace(/_/g, ' ').toLowerCase()}. Complete the placement (leader, members, share = 100%) before creating an RFI.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FormSection title="Request Details" columns={2}>
            <FormField label="Policy" required className="col-span-2">
              <Select
                aria-label="Policy"
                className="w-full"
                placeholder={policies.isLoading ? 'Loading policies…' : 'Choose a policy with completed placement'}
                options={options}
                value={policyIdFromUrl}
                onChange={(e) => router.replace(`${ROUTES.rfi.new}?policyId=${e.target.value}`)}
              />
              {policies.isError && (
                <p role="alert" className="text-[12px] text-[#8c1f1f] mt-1">{apiErrorMessage(policies.error, 'Could not load policies.')}</p>
              )}
              {!policies.isLoading && !policies.isError && options.length === 0 && (
                <p className="text-[12px] text-[#7a8fa3] mt-1">No policy is ready. Complete a policy placement first.</p>
              )}
              {existingRfiId && (
                <p className="text-[12px] text-[#7a3800] mt-1">
                  This policy already has an RFI. <Link href={ROUTES.rfi.detail(existingRfiId)} className="underline">Open it</Link>
                </p>
              )}
            </FormField>

            <FormField label="Notes" className="col-span-2" error={errors.notes?.message}>
              <Textarea
                {...register('notes')}
                placeholder="Optional notes about this request"
                rows={3}
              />
            </FormField>
          </FormSection>

          <div className="h-20" />
        </form>
      </div>

      <div
        className="sticky bottom-0 z-30 flex items-center justify-between px-6 py-3"
        style={{ background: 'rgba(255,255,255,0.96)', backdropFilter: 'blur(8px)', borderTop: '1px solid #d5e3ef', boxShadow: '0 -4px 16px rgba(7,25,52,0.06)' }}
      >
        <Button variant="ghost" size="sm" icon={<X size={13} />} onClick={() => router.push(ROUTES.rfi.list)}>
          Cancel
        </Button>
        <Button
          variant="primary" size="sm" icon={<Save size={13} />}
          loading={createMutation.isPending}
          disabled={policyNotReady || !policyIdFromUrl || !!existingRfiId}
          onClick={handleSubmit(onSubmit)}
        >
          Create RFI
        </Button>
      </div>
    </div>
  )
}
