'use client'

// Leader/Member + share on the QUOTATION, before a policy exists (business flow, meeting 18 Nov 2026):
//   INSURANCE_APPROVED → decide Leader/Member + shares (editable here)
//   POLICY_ISSUED      → shown here read-only; edit/complete it on the Policy page (the policy status decides
//                        whether it is already completed — GET /quotations/:id/placement does not say)
// Backend: GET/PUT /quotations/:id/placement (policy:read / policy:create).

import Link from 'next/link'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ParticipantsPanel } from '@/components/policy/ParticipantsPanel'
import { usePolicyPermissions } from '@/hooks/usePolicyPermissions'
import { fetchPlacement, fetchPolicyList } from '@/lib/api/policy'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { ROUTES } from '@/config/routes'
import { isPlacementVisible } from '@/lib/quotationStatus'

export function QuotationPlacementPanel({ quotationId, status }: { quotationId: string; status: string }) {
  const queryClient = useQueryClient()
  const { canPlace } = usePolicyPermissions()
  const key = ['quotation-placement', quotationId]

  const { data, isLoading, isError, error } = useQuery({
    queryKey: key,
    queryFn:  () => fetchPlacement(quotationId),
    enabled:  isPlacementVisible(status),
  })

  // POLICY_ISSUED: the policy exists — find it so the note can link straight to it (GET /policies?quotationId=).
  const issued = status === 'POLICY_ISSUED'
  const policyQ = useQuery({
    queryKey: ['quotation-policy', quotationId],
    queryFn:  () => fetchPolicyList({ quotationId, pageSize: 1 }),
    enabled:  issued,
  })
  const policyHref = policyQ.data?.data?.[0]?.id ? ROUTES.policy.detail(policyQ.data.data[0].id) : ROUTES.policy.list

  if (!isPlacementVisible(status)) return null
  if (isLoading) return <p className="text-[12px] text-[#7a8fa3]">Loading placement…</p>
  if (isError || !data) {
    return (
      <p role="alert" className="text-[12px] text-[#8c1f1f]">
        {apiErrorMessage(error, 'The placement could not be loaded.')}
      </p>
    )
  }

  const editable = status === 'INSURANCE_APPROVED'

  return (
    <div className="flex flex-col gap-2 max-w-3xl">
      <ParticipantsPanel
        quotationId={quotationId}
        participants={data.participants}
        totalShare={data.totalShare}
        open={editable}
        canEdit={canPlace}
        onSaved={() => queryClient.invalidateQueries({ queryKey: key })}
      />
      {editable && canPlace && (
        <Link href={`${ROUTES.policy.new}?quotationId=${quotationId}`} className="self-start text-[13px] font-semibold underline text-[#123d6b]">
          Issue policy for this quotation
        </Link>
      )}
      <p className="text-[11px] text-[#7a8fa3]">
        {editable
          ? 'Set the leader, members and shares first, then wait for the official policy to be issued.'
          : <>The policy has been issued. Placement is edited and completed on the <Link href={policyHref} className="underline text-[#123d6b]" data-testid="placement-policy-link">Policy page</Link>.</>}
      </p>
    </div>
  )
}
