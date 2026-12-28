'use client'

import { refreshFinance } from '@/lib/refreshFinance'
import { useState } from 'react'
import Link from 'next/link'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ReasonDialog } from '@/components/modal/ReasonDialog'
import { ConfirmDialog } from '@/components/modal/ConfirmDialog'
import { useToast } from '@/context/ToastContext'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { fetchPaymentApprovals, approvePaymentRequest, rejectPaymentRequest, cancelPaymentRequest } from '@/lib/api/paymentApproval'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { getApprovalActions, APPROVAL_ACTION_LABEL } from '@/lib/paymentApprovalRules'
import { formatCurrency, formatDate } from '@/lib/format'
import type { PaymentApprovalItem, PaymentApprovalStatus } from '@/types/paymentApproval'

const STATUSES: PaymentApprovalStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']
const BADGE: Record<PaymentApprovalStatus, string> = {
  PENDING:   'bg-[#fdf7ed] text-[#7a5000] border-[#f0cd7a]',
  APPROVED:  'bg-[#eaf6f0] text-[#1a5c38] border-[#96d6b4]',
  REJECTED:  'bg-[#fdecea] text-[#8c1f1f] border-[#f0a0a0]',
  CANCELLED: 'bg-[#f1f3f5] text-[#4a5a6a] border-[#ced3d9]',
}

export function PaymentApprovalsClient() {
  const qc = useQueryClient()
  const { success, error: toastError } = useToast()
  const perms = usePaymentPermissions()
  const [status, setStatus] = useState<PaymentApprovalStatus>('PENDING')
  const [approving, setApproving] = useState<PaymentApprovalItem | null>(null)
  const [rejecting, setRejecting] = useState<PaymentApprovalItem | null>(null)
  const [cancelling, setCancelling] = useState<PaymentApprovalItem | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['payment-approvals', status],
    queryFn: () => fetchPaymentApprovals({ status, limit: 100 }),
    enabled: perms.canRead,
  })

  const done = (title: string, msg: string) => {
    refreshFinance(qc)
    setApproving(null); setRejecting(null); setCancelling(null); setDialogError(null)
    success(title, msg)
  }
  const fail = (e: unknown, fallback: string) => { refreshFinance(qc); setDialogError(apiErrorMessage(e, fallback)) }

  const approve = useMutation({
    mutationFn: (i: PaymentApprovalItem) => approvePaymentRequest(i.id),
    onSuccess: () => done('Request Approved', 'The refund / deletion has been executed.'),
    onError: (e) => fail(e, 'Could not approve the request.'),
  })
  const reject = useMutation({
    mutationFn: (v: { item: PaymentApprovalItem; notes: string }) => rejectPaymentRequest(v.item.id, v.notes),
    onSuccess: () => done('Request Rejected', 'Nothing was changed on the payment.'),
    onError: (e) => fail(e, 'Could not reject the request.'),
  })
  const cancel = useMutation({
    mutationFn: (i: PaymentApprovalItem) => cancelPaymentRequest(i.id),
    onSuccess: () => done('Request Cancelled', 'Your request has been withdrawn.'),
    onError: (e) => { fail(e, 'Could not cancel the request.'); toastError('Cancel Failed', apiErrorMessage(e, 'Could not cancel the request.')) },
  })

  const closeAll = () => { setApproving(null); setRejecting(null); setCancelling(null); setDialogError(null) }

  return (
    <>
      <PageHeader
        title="Payment Approvals"
        description="Refund and deletion requests waiting for Direktur"
        breadcrumbs={[{ label: 'Payment Approvals' }]}
      />

      {!perms.canRead ? (
        <p role="alert" className="text-[13px] text-[#8c1f1f] mt-4">You do not have permission to view payment approvals.</p>
      ) : (
        <>
          <div role="tablist" aria-label="Request status" className="flex gap-2 my-4">
            {STATUSES.map((s) => (
              <button key={s} role="tab" aria-selected={status === s} onClick={() => setStatus(s)}
                className={`px-3 py-1.5 rounded text-[12px] font-medium border ${status === s ? 'bg-[#123d6b] text-white border-[#123d6b]' : 'bg-white text-[#18273a] border-[#d5e3ef] hover:bg-[#f7f9fb]'}`}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </button>
            ))}
          </div>

          {isLoading ? <div className="py-10"><LoadingSkeleton /></div>
            : isError ? <ErrorState message="Failed to load payment approvals" onRetry={() => refetch()} />
            : (data?.data.length ?? 0) === 0 ? <p className="text-[13px] text-[#7a8fa3] py-10 text-center">No {status.toLowerCase()} requests.</p>
            : (
              <div className="overflow-x-auto card">
                {(data?.pagination?.total ?? 0) > (data?.data.length ?? 0) && (
                  <p className="p-3 text-[11px] text-[#7a5000]">Showing the newest {data!.data.length} of {data!.pagination!.total} requests.</p>
                )}
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="text-left text-[10px] uppercase tracking-wider text-[#7a8fa3]">
                      <th className="p-3 font-semibold">Request</th>
                      <th className="p-3 font-semibold">Target</th>
                      <th className="p-3 font-semibold text-right">Amount</th>
                      <th className="p-3 font-semibold">Reason</th>
                      <th className="p-3 font-semibold">Requested by</th>
                      <th className="p-3 font-semibold">Status</th>
                      <th className="p-3 font-semibold text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data!.data.map((item) => {
                      const a = getApprovalActions(item, { canApprove: perms.canApprove, canCancel: perms.canUpdate, userId: perms.userId })
                      return (
                        <tr key={item.id} className="border-t border-[#edf1f5] align-top">
                          <td className="p-3 font-medium">{APPROVAL_ACTION_LABEL[item.action]}</td>
                          <td className="p-3">
                            {item.targetHref ? <Link href={item.targetHref} className="text-[#123d6b] hover:underline">{item.targetLabel}</Link> : item.targetLabel}
                          </td>
                          <td className="p-3 text-right">{item.amount ? formatCurrency(Number(item.amount), item.currency === 'USD' ? 'USD' : 'IDR') : '—'}</td>
                          <td className="p-3 max-w-[260px] whitespace-pre-wrap">{item.reason}</td>
                          <td className="p-3">{item.requestedByName ?? '—'}<div className="text-[11px] text-[#7a8fa3]">{formatDate(item.createdAt)}</div></td>
                          <td className="p-3">
                            <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-medium border ${BADGE[item.status]}`}>{item.status.charAt(0) + item.status.slice(1).toLowerCase()}</span>
                            {item.decidedByName && <div className="text-[11px] text-[#7a8fa3] mt-1">by {item.decidedByName}</div>}
                            {item.decisionNotes && <div className="text-[11px] text-[#7a8fa3] max-w-[200px] whitespace-pre-wrap">{item.decisionNotes}</div>}
                          </td>
                          <td className="p-3 text-right">
                            <div className="flex justify-end gap-2">
                              {a.canDecide && (<>
                                <Button size="sm" variant="primary" onClick={() => { setDialogError(null); setApproving(item) }}>Approve</Button>
                                <Button size="sm" variant="secondary" onClick={() => { setDialogError(null); setRejecting(item) }}>Reject</Button>
                              </>)}
                              {a.canCancel && <Button size="sm" variant="ghost" onClick={() => { setDialogError(null); setCancelling(item) }}>Cancel request</Button>}
                              {item.status === 'PENDING' && a.isOwnRequest && !a.canCancel && (
                                <span className="text-[11px] text-[#7a8fa3]">Your request — someone else must decide</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
        </>
      )}

      <ConfirmDialog
        open={!!approving} onClose={closeAll} title="Approve request" variant="danger" confirmLabel="Approve and execute"
        message={approving ? `${APPROVAL_ACTION_LABEL[approving.action]}: ${approving.targetLabel}. This executes the ${approving.action === 'INCOMING_REFUND' ? 'refund' : 'deletion'} immediately.${dialogError ? ` Error: ${dialogError}` : ''}` : ''}
        loading={approve.isPending}
        onConfirm={() => approving && approve.mutate(approving)}
      />
      <ReasonDialog
        open={!!rejecting} onClose={closeAll} title="Reject request" label="Notes" submitLabel="Reject" variant="danger"
        description="The payment stays unchanged. Explain why the request is rejected."
        loading={reject.isPending} error={dialogError}
        onSubmit={(notes) => rejecting && reject.mutate({ item: rejecting, notes })}
      />
      <ConfirmDialog
        open={!!cancelling} onClose={closeAll} title="Cancel request" variant="warning" confirmLabel="Cancel request"
        message="Withdraw your request? The payment stays as it is."
        loading={cancel.isPending}
        onConfirm={() => cancelling && cancel.mutate(cancelling)}
      />
    </>
  )
}
