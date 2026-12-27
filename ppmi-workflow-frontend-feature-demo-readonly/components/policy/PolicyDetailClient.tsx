'use client'

import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Shield, Pencil, ArrowLeft, CheckCircle2 } from 'lucide-react'
import { fetchPolicyDetail, fetchPolicyHistory, completePlacement } from '@/lib/api/policy'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { usePolicyPermissions } from '@/hooks/usePolicyPermissions'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { formatDateShort } from '@/lib/format'
import { useToast } from '@/context/ToastContext'
import { PolicyStatusBadge } from './PolicyStatusBadge'
import { ParticipantsPanel } from './ParticipantsPanel'
import { PolicyActivityTimeline } from './PolicyActivityTimeline'
import { WorkflowStepper } from '@/components/workflow/WorkflowStepper'
import { ROUTES } from '@/config/routes'

interface PolicyDetailClientProps {
  id: string
}

export function PolicyDetailClient({ id }: PolicyDetailClientProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  // PATCH / complete-placement → policy:update, PUT placement → policy:create; read-only in demo mode.
  const { canUpdate, canPlace } = usePolicyPermissions()
  const { success, error: toastError } = useToast()

  const { data: policy, isLoading, isError, refetch } = useQuery({
    queryKey: ['policy-detail', id],
    queryFn:  () => fetchPolicyDetail(id),
  })

  // The real API returns the history inside the policy detail; only a record without it (demo data) asks separately.
  const { data: fetchedHistory = [] } = useQuery({
    queryKey: ['policy-history', id],
    queryFn:  () => fetchPolicyHistory(id),
    enabled:  !!policy && !policy.history,
  })
  const history = policy?.history ?? fetchedHistory

  const completeMutation = useMutation({
    mutationFn: () => completePlacement(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['policy-detail', id] })
      queryClient.invalidateQueries({ queryKey: ['policy-history', id] })
      queryClient.invalidateQueries({ queryKey: ['policy-list'] })
      success('Placement Completed', 'The placement has been marked complete.')
    },
    onError: (err) => {
      toastError('Complete failed', apiErrorMessage(err, 'Could not complete the placement. Ensure the leader and share total (100%) are set.'))
    },
  })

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
        <ErrorState
          message="Failed to load policy"
          description="The policy record could not be loaded."
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  // Backend: complete-placement needs POLICY_ISSUED and a complete placement (one leader, total 100.00).
  const placementOpen = policy.status === 'POLICY_ISSUED'
  const placementComplete = policy.isPlacementComplete ?? (!!policy.leader && (policy.totalShare ?? 0) === 100)
  const canComplete = canUpdate && placementOpen && placementComplete
  const canEditPolicy = canUpdate && policy.status !== 'PLACEMENT_COMPLETED' && policy.status !== 'READY_FOR_RFI'

  return (
    <div className="page-container">
      <PageHeader
        title={policy.policyNumber}
        description="Policy placement details"
        breadcrumbs={[
          { label: 'Policy Placement', href: ROUTES.policy.list },
          { label: policy.policyNumber },
        ]}
        actions={
          <>
            <Button variant="ghost" size="sm" icon={<ArrowLeft size={13} />} onClick={() => router.push(ROUTES.policy.list)}>
              Back
            </Button>
            {canEditPolicy && (
              <Button variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => router.push(ROUTES.policy.edit(id))}>
                Edit
              </Button>
            )}
            {canUpdate && policy.status === 'PLACEMENT_COMPLETED' && (
              <Button variant="primary" size="sm" onClick={() => router.push(`${ROUTES.rfi.new}?policyId=${id}`)}>
                Create request for invoice
              </Button>
            )}
            {canComplete && (
              <Button
                variant="primary" size="sm" icon={<CheckCircle2 size={13} />}
                loading={completeMutation.isPending}
                onClick={() => completeMutation.mutate()}
              >
                Complete Placement
              </Button>
            )}
          </>
        }
      />

      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#e8f3fb]">
          <Shield size={16} className="text-[#123d6b]" strokeWidth={1.8} />
        </div>
        <div>
          <h1 className="text-[17px] font-semibold text-[#18273a] tracking-tight font-mono">{policy.policyNumber}</h1>
          <p className="text-[12px] text-[#7a8fa3]">Quotation: {policy.quotationNumber ?? policy.quotationId}</p>
        </div>
        <PolicyStatusBadge status={policy.status} className="ml-auto" />
      </div>

      <div className="mb-6">
        <WorkflowStepper currentStage="POLICY" compact />
      </div>

      <div className="flex flex-col gap-4 max-w-3xl">
        <div className="card">
          <div className="card-header">
            <h3 className="text-[13px] font-semibold text-[#18273a]">Policy Information</h3>
          </div>
          <div className="grid grid-cols-2 gap-4 px-4 py-3">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Policy Number</p>
              <p className="text-[13px] text-[#18273a] font-mono">{policy.policyNumber}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Policy Date</p>
              <p className="text-[13px] text-[#18273a]">{formatDateShort(policy.policyDate)}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">{policy.insured ? 'Insured' : 'Client'}</p>
              <p className="text-[13px] text-[#18273a]">{policy.insured ?? policy.clientName ?? '—'}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Quotation</p>
              <p className="text-[13px] text-[#18273a] font-mono">{policy.quotationNumber ?? policy.quotationId}</p>
            </div>
            {(policy.periodStart || policy.periodEnd) && (
              <div>
                <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Period</p>
                <p className="text-[13px] text-[#18273a]">{formatDateShort(policy.periodStart)} – {formatDateShort(policy.periodEnd)}</p>
              </div>
            )}
            {policy.policyDocumentUrl && (
              <div>
                <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Policy Document</p>
                <a href={policy.policyDocumentUrl} target="_blank" rel="noreferrer" className="text-[13px] text-[#123d6b] underline" data-testid="policy-document-link">
                  {policy.policyDocumentName ?? 'Open document'}
                </a>
              </div>
            )}
          </div>
        </div>

        <ParticipantsPanel
          quotationId={policy.quotationId}
          participants={policy.participants}
          totalShare={policy.totalShare ?? 0}
          open={placementOpen}
          canEdit={canPlace}
          policyId={policy.id}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey: ['policy-detail', id] })
            queryClient.invalidateQueries({ queryKey: ['policy-history', id] })
            queryClient.invalidateQueries({ queryKey: ['policy-list'] })
          }}
        />

        <PolicyActivityTimeline history={history} />
      </div>
    </div>
  )
}