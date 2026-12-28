'use client'

import { ConfirmDialog } from '@/components/modal/ConfirmDialog'
import { PaymentEditDialog } from '@/components/payment/PaymentEditDialog'
import { refreshFinance } from '@/lib/refreshFinance'
import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Trash2, Upload, RefreshCw, ShieldCheck, ShieldX, Clock } from 'lucide-react'
import { fetchPaymentDetail, uploadPaymentProof, requestPaymentRefund, requestPaymentDelete, verifyPayment } from '@/lib/api/payment'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { ReasonDialog } from '@/components/modal/ReasonDialog'
import { PaymentStatusBadge } from '@/components/payment/PaymentStatusBadge'
import { VerificationBadge } from '@/components/payment/VerificationBadge'
import { PaperPreview, PaymentReceiptPaper } from '@/components/finance-documents/PaymentPapers'
import { PrintButton } from '@/components/finance-documents/PrintButton'
import { buildPaymentReceiptPaper } from '@/lib/finance-documents/papers'
import { fetchInvoiceDetail } from '@/lib/api/invoice'
import { Button } from '@/components/ui/Button'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useToast } from '@/context/ToastContext'
import { formatCurrency, formatDate } from '@/lib/format'

interface Props { id: string }

const METHOD_LABELS: Record<string, string> = { BANK_TRANSFER: 'Bank Transfer', RTGS: 'RTGS', SWIFT: 'SWIFT', CHEQUE: 'Cheque', CASH: 'Cash' }

export function PaymentDetailClient({ id }: Props) {
  const router = useRouter()
  const qc = useQueryClient()
  const { success, error: toastError } = useToast()
  const perms = usePaymentPermissions()
  const [dialog, setDialog] = useState<'refund' | 'delete' | 'reject' | 'verify' | 'edit' | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const { data: payment, isLoading, isError, refetch } = useQuery({
    queryKey: ['payment-detail', id],
    queryFn: () => fetchPaymentDetail(id),
  })
  // Payment Receipt (The Insured): policy period, insurance type, insured and vessel come from the invoice detail.
  const { data: invoice } = useQuery({
    queryKey: ['invoice-detail', payment?.invoiceId],
    queryFn: () => fetchInvoiceDetail(payment!.invoiceId),
    enabled: !!payment?.invoiceId,
  })

  const refreshAll = () => {
    refreshFinance(qc)
  }
  const closeDialog = () => { setDialog(null); setDialogError(null) }

  const proofMutation = useMutation({
    mutationFn: (file: File) => uploadPaymentProof(id, file),
    onSuccess: () => { refreshAll(); success('Proof Uploaded', 'Payment proof has been uploaded.') },
    onError: (e) => toastError('Upload Failed', apiErrorMessage(e, 'Could not upload proof.')),
  })

  // Refund and delete are REQUESTS: nothing changes until Direktur approves (payment:approve).
  const refundMutation = useMutation({
    mutationFn: (reason: string) => requestPaymentRefund(id, reason),
    onSuccess: () => { refreshAll(); closeDialog(); success('Refund Requested', 'Waiting for Direktur approval.') },
    onError: (e) => setDialogError(apiErrorMessage(e, 'Could not request the refund.')),
  })
  const deleteMutation = useMutation({
    mutationFn: (reason: string) => requestPaymentDelete(id, reason),
    onSuccess: () => { refreshAll(); closeDialog(); success('Deletion Requested', 'Waiting for Direktur approval.') },
    onError: (e) => setDialogError(apiErrorMessage(e, 'Could not request the deletion.')),
  })
  const verifyMutation = useMutation({
    mutationFn: (v: { status: 'VERIFIED' | 'REJECTED'; notes?: string }) => verifyPayment(id, v.status, v.notes),
    onSuccess: (_d, v) => { refreshAll(); closeDialog(); success(v.status === 'VERIFIED' ? 'Payment Verified' : 'Payment Rejected', 'Verification saved.') },
    onError: (e) => { const m = apiErrorMessage(e, 'Could not save the verification.'); refreshAll(); if (dialog === 'reject') setDialogError(m); else { closeDialog(); toastError('Verification Failed', m) } },
  })

  if (isLoading) return <div className="flex items-center justify-center h-64"><LoadingSkeleton /></div>
  if (isError || !payment) return <ErrorState message="Failed to load payment" onRetry={() => refetch()} />

  // payment:approve, the payment is still PENDING, and the recorder cannot verify their own payment (backend 403 otherwise).
  const canVerify = perms.canApprove && payment.verificationStatus === 'PENDING' && payment.createdBy !== perms.userId

  const receipt = buildPaymentReceiptPaper({
    voucherNumber:   payment.receiptNumber,
    dateOfInception: invoice?.policy?.periodStart,
    typeOfInsurance: invoice?.insuranceTypeLabel,
    theInsured:      invoice?.billToName,
    invoiceNumber:   invoice?.invoiceNumber ?? payment.invoiceNumber,
    vesselName:      invoice?.vesselName,
    periodStart:     invoice?.policy?.periodStart,
    periodEnd:       invoice?.policy?.periodEnd,
    currency:        payment.currency,
    amount:          payment.paidAmount > 0 ? payment.paidAmount : undefined,
    paymentDate:     payment.paidDate,
  })

  return (
    <div className="flex flex-col min-h-full">
      <div className="flex items-center gap-3 px-7 py-4 border-b border-[#d5e3ef]">
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => router.back()}>
          Back
        </Button>
        <h1 className="text-[16px] font-semibold text-[#18273a]">Payment {payment.docNumber}</h1>
        <PaymentStatusBadge status={payment.paymentStatus} />
        <VerificationBadge status={payment.verificationStatus} />
      </div>

      <div className="flex gap-5 px-7 py-6 flex-1">
        <div className="flex-1 min-w-0">
          {/* Payment Info */}
          <section className="card mb-4">
            <div className="card-header">
              <h3 className="text-[13px] font-semibold text-[#18273a]">Payment Information</h3>
            </div>
            <div className="card-body">
              <dl className="grid grid-cols-2 gap-4">
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Receipt Number</dt>
                  <dd className="text-[13px] text-[#18273a] mt-1">{payment.docNumber}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Invoice</dt>
                  <dd className="text-[13px] text-[#123d6b] mt-1">
                    <Link href={`/dashboard/invoice/${payment.invoiceId}`} className="hover:underline">{payment.invoiceNumber}</Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Payment Date</dt>
                  <dd className="text-[13px] text-[#18273a] mt-1">{payment.paidDate ? formatDate(payment.paidDate) : '—'}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Amount</dt>
                  <dd className="text-[14px] font-semibold text-[#18273a] mt-1">{formatCurrency(payment.paidAmount, payment.currency)}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Method</dt>
                  <dd className="text-[13px] text-[#18273a] mt-1">{payment.lastPaymentMethod ? METHOD_LABELS[payment.lastPaymentMethod] ?? payment.lastPaymentMethod : '—'}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Status</dt>
                  <dd className="mt-1">
                    <PaymentStatusBadge status={payment.paymentStatus} />
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Pending approval banner */}
          {payment.pendingApproval && (
            <section role="status" className="card mb-4 border-[#f0cd7a] bg-[#fdf7ed]">
              <div className="card-body flex items-start gap-2">
                <Clock size={14} className="text-[#7a5000] mt-0.5 flex-shrink-0" />
                <div className="text-[12px] text-[#7a5000]">
                  <p className="font-semibold">
                    {payment.pendingApproval.action === 'INCOMING_REFUND' ? 'Refund' : 'Deletion'} awaiting Direktur approval
                  </p>
                  <p>Reason: {payment.pendingApproval.reason}{payment.pendingApproval.requestedByName ? ` — requested by ${payment.pendingApproval.requestedByName}` : ''}</p>
                  <p>The payment stays as it is until the request is decided.</p>
                </div>
              </div>
            </section>
          )}

          {/* Verification */}
          <section className="card mb-4">
            <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Verification</h3></div>
            <div className="card-body">
              <div className="flex flex-wrap items-center gap-3">
                <VerificationBadge status={payment.verificationStatus} />
                {payment.verifiedByName && <span className="text-[12px] text-[#7a8fa3]">by {payment.verifiedByName}{payment.verifiedAt ? ` · ${formatDate(payment.verifiedAt)}` : ''}</span>}
              </div>
              {payment.verificationNotes && <p className="text-[12px] text-[#18273a] mt-2 whitespace-pre-wrap">{payment.verificationNotes}</p>}
              {payment.verificationStatus === 'REJECTED' && (
                <p className="text-[12px] text-[#8c1f1f] mt-2">This payment still counts as paid on the invoice. If it is wrong, use Edit Payment to correct it, or request its deletion.</p>
              )}
              {canVerify && (
                <div className="flex gap-2 mt-3">
                  <Button variant="primary" size="sm" icon={<ShieldCheck size={13} />} onClick={() => setDialog('verify')}>Verify</Button>
                  <Button variant="secondary" size="sm" icon={<ShieldX size={13} />} onClick={() => setDialog('reject')}>Reject</Button>
                </div>
              )}
              {payment.verificationStatus === 'PENDING' && !perms.canApprove && (
                <p className="text-[12px] text-[#7a5000] mt-2">
                  Waiting for Direktur. Verify and Reject buttons appear only for their account.
                </p>
              )}
              {payment.verificationStatus === 'VERIFIED' && (
                <p className="text-[11px] text-[#7a8fa3] mt-2">A verified payment is locked: amount, date, bank and receipt number can no longer be edited.</p>
              )}
              {!canVerify && payment.verificationStatus === 'PENDING' && perms.canApprove && payment.createdBy === perms.userId && (
                <p className="text-[11px] text-[#7a8fa3] mt-2">You recorded this payment, so someone else must verify it.</p>
              )}
            </div>
          </section>

          {/* Actions */}
          <section className="card mb-4">
            <div className="card-header"><h3 className="text-[13px] font-semibold text-[#18273a]">Actions</h3></div>
            <div className="card-body">
              <div className="flex flex-wrap gap-2">
                {perms.canUpdate && (
                  <>
                    <Button variant="secondary" size="sm" disabled={!!payment.pendingApproval} onClick={() => setDialog('edit')}>Edit Payment</Button>
                    <Button variant="secondary" size="sm" icon={<Upload size={13} />} loading={proofMutation.isPending}
                      onClick={() => document.getElementById('proof-input')?.click()}>Upload Proof</Button>
                    <input id="proof-input" type="file" accept="application/pdf,image/*" className="hidden"
                      onChange={(e) => { const f = e.target.files?.[0]; if (f) proofMutation.mutate(f); e.target.value = '' }} />
                    {payment.paymentStatus === 'PAID' && (
                      <Button variant="secondary" size="sm" icon={<RefreshCw size={13} />} disabled={!!payment.pendingApproval}
                        onClick={() => setDialog('refund')}>Request Refund</Button>
                    )}
                    <Button variant="ghost" size="sm" icon={<Trash2 size={13} />} disabled={!!payment.pendingApproval}
                      onClick={() => setDialog('delete')}>Request Deletion</Button>
                  </>
                )}
                {!perms.canUpdate && <p className="text-[12px] text-[#7a8fa3]">You do not have permission to change this payment.</p>}
              </div>
              {perms.canUpdate && <p className="text-[11px] text-[#7a8fa3] mt-2">Refund and deletion need a written reason and the approval of Direktur.</p>}
            </div>
          </section>

          {/* Payment Receipt (The Insured) — provisional paper; print shows only the paper */}
          <section className="card mb-4">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-[13px] font-semibold text-[#18273a]">Payment Receipt</h3>
              <PrintButton label="Print receipt" />
            </div>
            <div className="card-body">
              <PaperPreview><PaymentReceiptPaper model={receipt} /></PaperPreview>
            </div>
          </section>

          {/* Notes */}
          {payment.internalNotes && (
            <section className="card mb-4">
              <div className="card-header">
                <h3 className="text-[13px] font-semibold text-[#18273a]">Notes</h3>
              </div>
              <div className="card-body">
                <p className="text-[13px] text-[#18273a] whitespace-pre-wrap">{payment.internalNotes}</p>
              </div>
            </section>
          )}

          {/* Proof */}
          <section className="card">
            <div className="card-header">
              <h3 className="text-[13px] font-semibold text-[#18273a]">Proof of Payment</h3>
            </div>
            <div className="card-body">
              {proofMutation.isPending ? (
                <div className="py-8 text-center text-[#7a8fa3]">Uploading...</div>
              ) : (
                <div className="space-y-3">
                  {payment.proofUrl ? (
                    <a href={payment.proofUrl} target="_blank" rel="noopener noreferrer" className="text-[13px] font-medium text-[#123d6b] hover:underline">View uploaded proof</a>
                  ) : <p className="text-[12px] text-[#7a8fa3]">No proof uploaded yet.</p>}
                  {perms.canUpdate && (
                    <div
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files?.[0]; if (f) proofMutation.mutate(f) }}
                      onClick={() => document.getElementById('proof-input')?.click()}
                      className="flex flex-col items-center justify-center py-6 border-2 border-dashed border-[#d5e3ef] rounded-lg cursor-pointer"
                    >
                      <Upload size={20} className="text-[#7a8fa3] mb-2" />
                      <p className="text-[12px] text-[#7a8fa3]">Drop a PDF or image here, or click to {payment.proofUrl ? 'replace' : 'upload'}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {dialog === 'edit' && (
        <PaymentEditDialog payment={payment} onClose={closeDialog}
          onSaved={() => { refreshAll(); closeDialog(); success('Payment Updated', 'Changes saved.') }} />
      )}
      <ConfirmDialog
        open={dialog === 'verify'} onClose={closeDialog} title="Verify payment" confirmLabel="Verify"
        message={`Verify ${formatCurrency(payment.paidAmount, payment.currency)} for invoice ${payment.invoiceNumber}? Amount, date, bank and receipt number are locked afterwards.`}
        loading={verifyMutation.isPending} onConfirm={() => verifyMutation.mutate({ status: 'VERIFIED' })}
      />
      <ReasonDialog
        open={dialog === 'refund'} onClose={closeDialog} title="Request Refund" submitLabel="Submit request"
        description="The payment is NOT refunded yet — Direktur must approve this request."
        loading={refundMutation.isPending} error={dialog === 'refund' ? dialogError : null}
        onSubmit={(r) => refundMutation.mutate(r)}
      />
      <ReasonDialog
        open={dialog === 'delete'} onClose={closeDialog} title="Request Deletion" submitLabel="Submit request" variant="danger"
        description="The payment is NOT deleted yet — Direktur must approve this request."
        loading={deleteMutation.isPending} error={dialog === 'delete' ? dialogError : null}
        onSubmit={(r) => deleteMutation.mutate(r)}
      />
      <ReasonDialog
        open={dialog === 'reject'} onClose={closeDialog} title="Reject Payment" label="Notes" submitLabel="Reject" variant="danger"
        description="Explain why this payment is rejected. It still counts as paid on the invoice until it is deleted or corrected."
        loading={verifyMutation.isPending} error={dialog === 'reject' ? dialogError : null}
        onSubmit={(n) => verifyMutation.mutate({ status: 'REJECTED', notes: n })}
      />
    </div>
  )
}
