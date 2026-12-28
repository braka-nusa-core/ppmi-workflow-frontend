'use client'

import { useMemo } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { Plus, ArrowUpCircle, AlertCircle } from 'lucide-react'
import { fetchOutgoingPaymentList } from '@/lib/api/outgoingPayment'
import { fetchPolicyList } from '@/lib/api/policy'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { Select } from '@/components/ui/Input'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { formatCurrency, formatDate } from '@/lib/format'
import { ROUTES } from '@/config/routes'
import type { PolicyParticipantWithPayment, OutgoingPaymentItem, OutgoingInstallmentItem } from '@/types/outgoingPayment'

export function OutgoingPaymentListClient() {
  const router = useRouter()
  // The chosen policy lives in the URL, so "back" and shared links keep it.
  const selectedPolicyId = useSearchParams().get('policyId') ?? ''
  const selectPolicy = (id: string) => router.push(id ? `${ROUTES.outgoingPayment.list}?policyId=${id}` : ROUTES.outgoingPayment.list)
  const policies = useQuery({ queryKey: ['policy-list', 'outgoing-picker'], queryFn: () => fetchPolicyList({ pageSize: 100 }) })
  const policyOptions = (policies.data?.data ?? []).map((p) => ({ value: p.id, label: [p.policyNumber, p.clientName].filter(Boolean).join(', ') }))
  const policyNumber = policies.data?.data.find((p) => p.id === selectedPolicyId)?.policyNumber

  const { data: paymentData, isLoading, isError, refetch } = useQuery({
    queryKey: ['outgoing-payment-list', selectedPolicyId],
    queryFn: () => selectedPolicyId ? fetchOutgoingPaymentList(selectedPolicyId) : null,
    enabled: !!selectedPolicyId,
  })

  const participants = paymentData?.participants ?? []

  // Totals of the recorded payments, one row per currency (IDR and USD are never added together).
  const summary = useMemo(() => {
    const by = new Map<string, { total: number; paid: number }>()
    for (const { outgoingPayment: p } of participants) {
      if (!p) continue
      const row = by.get(p.currency) ?? { total: 0, paid: 0 }
      by.set(p.currency, { total: row.total + parseFloat(p.amount), paid: row.paid + parseFloat(p.paid) })
    }
    return by.size ? Array.from(by) : [['IDR', { total: 0, paid: 0 }] as const]
  }, [participants])
  const suggestedCurrency = (paymentData?.invoice?.currency ?? 'IDR') as 'IDR' | 'USD'

  if (!selectedPolicyId) {
    return (
      <>
        <PageHeader
          title="Outgoing Payment"
          description="Payments from PPMI to insurance companies (AP)"
          breadcrumbs={[{ label: 'Outgoing Payment' }]}
        />
        <div className="page-container">
          <div className="card">
            <div className="card-body text-center py-12">
              <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-semibold mb-2">Select a Policy</h3>
              <p className="text-muted-foreground mb-4">
                Outgoing payments are organized by policy. Select a policy to view its participant payments.
              </p>
              <div className="max-w-md mx-auto text-left">
                <Select
                  aria-label="Policy"
                  className="w-full"
                  placeholder={policies.isLoading ? 'Loading policies…' : 'Choose a policy'}
                  options={policyOptions}
                  value=""
                  onChange={(e) => selectPolicy(e.target.value)}
                />
                {policies.isError && <p role="alert" className="text-[12px] text-[#8c1f1f] mt-1">{apiErrorMessage(policies.error, 'Could not load policies.')}</p>}
                {policies.isSuccess && policyOptions.length === 0 && <p className="text-[12px] text-[#7a8fa3] mt-1">No policy yet. Issue a policy first.</p>}
              </div>
            </div>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <PageHeader
        title="Outgoing Payment"
        description={policyNumber ? `Policy: ${policyNumber}` : undefined}
        breadcrumbs={[{ label: 'Outgoing Payment' }]}
        actions={
          <Button variant="ghost" size="sm" onClick={() => selectPolicy('')}>
            Change Policy
          </Button>
        }
      />

      <div className="page-container">
        {isLoading ? (
          <LoadingSkeleton />
        ) : isError ? (
          <ErrorState
            message="Failed to load outgoing payments"
            description="Could not fetch payment data for this policy."
            onRetry={() => refetch()}
          />
        ) : (
          <>
            {summary.map(([currency, t]) => (
              <div key={currency} className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                {([['Total Payments', t.total, ''], ['Paid', t.paid, 'text-green-600'], ['Remaining', t.total - t.paid, 'text-orange-600']] as const).map(([label, value, tone]) => (
                  <div key={label} className="card">
                    <div className="card-body py-4">
                      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
                      <p className={`text-xl font-bold ${tone}`}>{formatCurrency(value, currency as 'IDR' | 'USD')}</p>
                    </div>
                  </div>
                ))}
              </div>
            ))}

            {participants.length === 0 ? (
              <div className="card">
                <div className="card-body text-center py-12">
                  <p className="text-muted-foreground">No participants found for this policy.</p>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {participants.map((participant) => (
                  <ParticipantCard
                    key={participant.id}
                    participant={participant}
                    suggestedCurrency={suggestedCurrency}
                    policyId={selectedPolicyId}
                    onRefresh={refetch}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  )
}

function ParticipantCard({
  participant,
  policyId,
  onRefresh,
  suggestedCurrency,
}: {
  suggestedCurrency: 'IDR' | 'USD'
  participant: PolicyParticipantWithPayment
  policyId: string
  onRefresh: () => void
}) {
  const router = useRouter()
  const { canCreate } = usePaymentPermissions()
  const payment = participant.outgoingPayment
  const currency = (payment?.currency ?? 'IDR') as 'IDR' | 'USD'
  const suggestedAmount = parseFloat(participant.suggestedAmount || '0') || 0

  return (
    <div className="card">
      <div className="card-header">
        <div className="flex items-start justify-between">
          <div>
            <h3 className="font-semibold">{participant.insuranceCompany.name}</h3>
            <p className="text-sm text-muted-foreground">
              {participant.role} • {participant.share}% share
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs text-muted-foreground">Suggested Amount</p>
            <p className="text-lg font-semibold">{participant.suggestedAmount ? formatCurrency(suggestedAmount, suggestedCurrency) : '—'}</p>
          </div>
        </div>
      </div>
      <div className="card-body">
        {payment ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-y">
              <div>
                <p className="text-xs text-muted-foreground">Total Payment</p>
                <p className="text-lg font-bold">{formatCurrency(parseFloat(payment.amount), currency)}</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Paid / Remaining</p>
                <p className="font-semibold">
                  {formatCurrency(parseFloat(payment.paid), currency)} / {formatCurrency(parseFloat(payment.amount) - parseFloat(payment.paid), currency)}
                </p>
              </div>
            </div>

            {payment.installments.length > 0 ? (
              <div className="space-y-2">
                <p className="text-sm font-medium">Installments</p>
                {payment.installments.map((inst) => (
                  <div key={inst.id} className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
                    <div>
                      <p className="font-medium">{formatCurrency(parseFloat(inst.amount), currency)}</p>
                      <p className="text-xs text-muted-foreground">{inst.isPaid ? `Paid ${formatDate(inst.paymentDate)}` : `${inst.isOverdue ? 'Overdue' : 'Due'} ${formatDate(inst.dueDate)}`}</p>
                    </div>
                    <div className="flex gap-2">
                      {inst.proofUrl && (
                        <Button variant="ghost" size="sm" onClick={() => window.open(inst.proofUrl ?? '', '_blank', 'noopener,noreferrer')}>
                          View Proof
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-center text-muted-foreground py-4">No installments recorded</p>
            )}

            <div className="flex gap-2">
              <Button className="flex-1" onClick={() => router.push(ROUTES.outgoingPayment.detail(payment.id, policyId))}>
                View Details
              </Button>
            </div>
          </div>
        ) : (
          <div className="text-center py-6">
            <p className="text-muted-foreground mb-3">No payment recorded yet</p>
            {canCreate && (
            <Button onClick={() => router.push(`${ROUTES.outgoingPayment.new}?policyId=${policyId}&participantId=${participant.id}`)}>
              <Plus className="w-4 h-4 mr-2" />
              Record Payment
            </Button>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
