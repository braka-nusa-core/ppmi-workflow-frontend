'use client'

import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { RfiPaper } from './RfiPaper'
import { ClipboardList, Pencil, ArrowLeft, Send } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { fetchRfiDetail, submitRfi, approveRfi, returnRfi } from '@/lib/api/rfi'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useRfiPermissions } from '@/hooks/useRfiPermissions'
import { getRfiActions } from '@/lib/rfiPermissions'
import { useToast } from '@/context/ToastContext'
import { RfiStatusBadge } from './RfiStatusBadge'
import { RfiChecklistPanel } from './RfiChecklistPanel'
import { RfiAttachmentPanel } from './RfiAttachmentPanel'
import { WorkflowStepper } from '@/components/workflow/WorkflowStepper'
import { ROUTES } from '@/config/routes'
import { useState } from 'react'
import { Textarea } from '@/components/ui/Input'

interface RfiDetailClientProps {
  id: string
}

export function RfiDetailClient({ id }: RfiDetailClientProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const [showPaper, setShowPaper] = useState(false)
  const perms = useRfiPermissions()
  const { can } = useAuth()
  const { success, error: toastError } = useToast()

  const [approveDialogOpen, setApproveDialogOpen] = useState(false)
  const [returnDialogOpen, setReturnDialogOpen] = useState(false)
  const [approveNotes, setApproveNotes] = useState('')
  const [returnNotes, setReturnNotes] = useState('')

  const { data: rfi, isLoading, isError, refetch } = useQuery({
    queryKey: ['rfi-detail', id],
    queryFn:  () => fetchRfiDetail(id),
  })

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['rfi-detail', id] })
    queryClient.invalidateQueries({ queryKey: ['rfi-list'] })
  }

  const submitMutation = useMutation({
    mutationFn: () => submitRfi(id),
    onSuccess: () => {
      invalidate()
      success('Submitted to Finance', 'The RFI has been submitted and Finance has been notified.')
    },
    onError: (err) => {
      toastError('Submit failed', apiErrorMessage(err, 'Could not submit the RFI.'))
    },
  })

  const approveMutation = useMutation({
    mutationFn: () => approveRfi(id, { notes: approveNotes || undefined }),
    onSuccess: () => {
      invalidate()
      setApproveDialogOpen(false)
      setApproveNotes('')
      success('RFI Approved', 'The RFI has been approved and is ready for voucher creation.')
    },
    onError: (err) => {
      toastError('Approve failed', apiErrorMessage(err, 'Could not approve the RFI.'))
    },
  })

  const returnMutation = useMutation({
    mutationFn: () => returnRfi(id, { notes: returnNotes }),
    onSuccess: () => {
      invalidate()
      setReturnDialogOpen(false)
      setReturnNotes('')
      success('RFI Returned', 'The RFI has been returned to Technical for revision.')
    },
    onError: (err) => {
      toastError('Return failed', apiErrorMessage(err, 'Could not return the RFI.'))
    },
  })

  if (isLoading) {
    return (
      <div className="page-container">
        <LoadingSkeleton />
      </div>
    )
  }

  if (isError || !rfi) {
    return (
      <div className="page-container flex items-center justify-center min-h-[400px]">
        <ErrorState message="Failed to load RFI" description="The request record could not be loaded." onRetry={() => refetch()} />
      </div>
    )
  }

  const requiredIncomplete = rfi.checklist.filter((c) => c.required && !c.uploaded)
  const { canSubmit, canEditDoc, canReview: canApprove } = getRfiActions(perms, rfi.status, requiredIncomplete.length)

  const missing = requiredIncomplete
    .map((c) => ({ POLICY_DOCUMENT: 'Policy Document', SIGNED_QS: 'Signed Quotation Slip', CN_DN: 'Credit/Debit Note' } as Record<string, string>)[c.documentType] ?? c.documentType)
    .join(', ')
  const editableStatus = rfi.status === 'DRAFT' || rfi.status === 'RETURNED_TO_TECHNICAL'
  const lastReturn = [...(rfi.reviews ?? [])]
    .filter((r) => r.action === 'RETURNED')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  const nextStep = editableStatus
    ? (missing ? `Upload the required documents: ${missing}.` : 'All required documents are uploaded. Submit to Finance.')
    : rfi.status === 'RFI_SUBMITTED'
      ? 'Waiting for Finance to approve or return this request.'
      : 'Approved by Finance. This request is ready for invoicing.'

  return (
    <div className="page-container">
      <PageHeader
        title={`RFI ${rfi.requestNumber}`}
        description="Request For Invoice"
        breadcrumbs={[
          { label: 'Request For Invoice', href: ROUTES.rfi.list },
          { label: rfi.requestNumber },
        ]}
        actions={
          <>
            <Button variant="ghost" size="sm" icon={<ArrowLeft size={13} />} onClick={() => router.push(ROUTES.rfi.list)}>
              Back
            </Button>
            {canEditDoc && (
              <Button variant="secondary" size="sm" icon={<Pencil size={13} />} onClick={() => router.push(ROUTES.rfi.edit(id))}>
                Edit
              </Button>
            )}
            {rfi.status === 'READY_FOR_INVOICE' && can('invoice', 'create') && (
              <Button variant="primary" size="sm" onClick={() => router.push(`${ROUTES.invoice.new}?requestInvoiceId=${rfi.id}`)}>
                Create invoice
              </Button>
            )}
            {perms.canSubmit && editableStatus && (
              <Button
                disabled={!canSubmit}
                variant="primary" size="sm" icon={<Send size={13} />}
                loading={submitMutation.isPending}
                onClick={() => submitMutation.mutate()}
              >
                Submit to Finance
              </Button>
            )}
            {canApprove && (
              <>
                <Button
                  variant="secondary" size="sm"
                  loading={returnMutation.isPending}
                  onClick={() => setReturnDialogOpen(true)}
                >
                  Return
                </Button>
                <Button
                  variant="primary" size="sm"
                  loading={approveMutation.isPending}
                  onClick={() => setApproveDialogOpen(true)}
                >
                  Approve
                </Button>
              </>
            )}
          </>
        }
      />

      <div className="flex items-center gap-3 mb-4">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-[#e8f3fb]">
          <ClipboardList size={16} className="text-[#123d6b]" strokeWidth={1.8} />
        </div>
        <div>
          <h1 className="text-[17px] font-semibold text-[#18273a] tracking-tight font-mono">{rfi.requestNumber}</h1>
          <p className="text-[12px] text-[#7a8fa3]">Policy: {rfi.policyNumber ?? rfi.policyId}</p>
        </div>
        <RfiStatusBadge status={rfi.status} className="ml-auto" />
      </div>

      <div className="mb-6">
        <WorkflowStepper currentStage="RFI" compact />
      </div>

      <div className="flex flex-col gap-4 max-w-3xl">
        <div role="status" className="rounded-lg border border-[#93c4e5] bg-[#e8f3fb] px-4 py-3 text-[13px] text-[#123d6b]">
          {rfi.status === 'RETURNED_TO_TECHNICAL' && lastReturn?.notes && (
            <p className="mb-1 text-[#7a3800]">Returned by Finance: {lastReturn.notes}</p>
          )}
          <p><span className="font-semibold">Next step:</span> {nextStep}</p>
        </div>

        <div className="card">
          <div className="card-header">
            <h3 className="text-[13px] font-semibold text-[#18273a]">Request Information</h3>
          </div>
          <div className="grid grid-cols-2 gap-4 px-4 py-3">
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Request Number</p>
              <p className="text-[13px] text-[#18273a] font-mono">{rfi.requestNumber}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Policy</p>
              <p className="text-[13px] text-[#18273a] font-mono">{rfi.policyNumber ?? rfi.policyId}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Status</p>
              <p className="text-[13px] text-[#18273a]">{rfi.status.replace(/_/g, ' ')}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Submitted</p>
              <p className="text-[13px] text-[#18273a]">{rfi.submittedAt ?? '—'}</p>
            </div>
            {rfi.notes && (
              <div className="col-span-2">
                <p className="text-[10px] uppercase tracking-wide text-[#9aa3ad]">Notes</p>
                <p className="text-[13px] text-[#18273a]">{rfi.notes}</p>
              </div>
            )}
          </div>
        </div>

        <RfiChecklistPanel checklist={rfi.checklist} />

        <RfiAttachmentPanel rfiId={id} documents={rfi.documents} canEdit={canEditDoc} />
      </div>

      {/* Finance Approve Dialog */}
      {approveDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-[#edf1f5]">
              <h3 className="text-[14px] font-semibold text-[#18273a]">Approve RFI</h3>
              <p className="text-[12px] text-[#7a8fa3] mt-1">Confirm that all documents are valid and ready for voucher creation.</p>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <p className="text-[12px] font-medium text-[#18273a] mb-1">Notes (optional)</p>
                <Textarea
                  placeholder="Add approval notes..."
                  value={approveNotes}
                  onChange={(e) => setApproveNotes(e.target.value)}
                  rows={3}
                  className="text-[13px]"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#edf1f5]">
              <Button variant="ghost" size="sm" onClick={() => setApproveDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary" size="sm"
                loading={approveMutation.isPending}
                onClick={() => approveMutation.mutate()}
              >
                Approve
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Finance Return Dialog */}
      {returnDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full mx-4" onClick={(e) => e.stopPropagation()}>
            <div className="p-4 border-b border-[#edf1f5]">
              <h3 className="text-[14px] font-semibold text-[#18273a]">Return RFI to Technical</h3>
              <p className="text-[12px] text-[#7a8fa3] mt-1">Specify the reason for returning this RFI.</p>
            </div>
            <div className="p-4 space-y-3">
              <div>
                <p className="text-[12px] font-medium text-[#18273a] mb-1">Return Reason <span className="text-[#9b2020]">*</span></p>
                <Textarea
                  placeholder="e.g., Missing signed quotation slip"
                  value={returnNotes}
                  onChange={(e) => setReturnNotes(e.target.value)}
                  rows={3}
                  className="text-[13px]"
                />
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 p-4 border-t border-[#edf1f5]">
              <Button variant="ghost" size="sm" onClick={() => setReturnDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary" size="sm"
                loading={returnMutation.isPending}
                disabled={!returnNotes.trim()}
                onClick={() => returnMutation.mutate()}
              >
                Return to Technical
              </Button>
            </div>
          </div>
        </div>
      )}

      <details className="card mt-4 p-4" onToggle={(e) => setShowPaper(e.currentTarget.open)}>
        <summary className="cursor-pointer text-[13px] font-semibold text-[#18273a]">Request For Invoice paper (preview &amp; print)</summary>
        {showPaper && <div className="mt-3"><RfiPaper rfi={rfi} /></div>}
      </details>
    </div>
  )
}
