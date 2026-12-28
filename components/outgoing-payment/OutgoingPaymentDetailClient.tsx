'use client'

import { refreshFinance } from '@/lib/refreshFinance'
import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, Upload, Trash2, Download, CheckCircle2, Clock } from 'lucide-react'
import {
  fetchOutgoingPaymentDetail, fetchOutgoingPaymentList, createOutgoingInstallment, deleteOutgoingInstallment,
  payOutgoingInstallment, uploadOutgoingInstallmentProof, updateOutgoingPayment, deleteOutgoingPayment,
} from '@/lib/api/outgoingPayment'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ConfirmDialog } from '@/components/modal/ConfirmDialog'
import { ReasonDialog } from '@/components/modal/ReasonDialog'
import { BaseModal, ModalHeader, ModalBody, ModalFooter } from '@/components/modal/BaseModal'
import { formatCurrency, formatDate } from '@/lib/format'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { usePaymentPermissions } from '@/hooks/usePaymentPermissions'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'
import { OutgoingPaymentStatusBadge } from './OutgoingPaymentStatusBadge'
import type { OutgoingInstallmentItem, OutgoingPaymentItem } from '@/types/outgoingPayment'

/** Backend (outgoing-payments.service.ts): an outgoing payment can have at most 4 installments. */
const MAX_INSTALLMENTS = 4

interface OutgoingPaymentDetailClientProps {
  id: string
}

export function OutgoingPaymentDetailClient({ id }: OutgoingPaymentDetailClientProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const perms = usePaymentPermissions()
  // The backend has no GET /outgoing-payments/:id — the payment is read from the policy's list, so the policy id is required.
  const policyId = useSearchParams().get('policyId') ?? ''
  const [showInstallmentForm, setShowInstallmentForm] = useState(false)
  const [deleting, setDeleting] = useState<OutgoingInstallmentItem | null>(null)
  const [paying, setPaying] = useState<OutgoingInstallmentItem | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [cancelling, setCancelling] = useState(false)

  const { data: payment, isLoading, isError, refetch } = useQuery({
    queryKey: ['outgoing-payment-detail', id, policyId],
    queryFn: () => fetchOutgoingPaymentDetail(policyId, id),
    enabled: !!policyId,
  })

  const list = useQuery({
    queryKey: ['outgoing-payment-list', policyId],
    queryFn:  () => fetchOutgoingPaymentList(policyId),
    enabled:  !!policyId,
  })

  const refresh = () => {
    refreshFinance(queryClient)
    queryClient.invalidateQueries({ queryKey: ['outgoing-payment-detail', id] })
    queryClient.invalidateQueries({ queryKey: ['outgoing-payment-list'] })
    queryClient.invalidateQueries({ queryKey: ['payment-approvals'] })
  }
  const closeDialogs = () => { setDeleting(null); setPaying(null); setEditing(false); setCancelling(false); setDialogError(null) }

  // PLANNED installment → deleted at once. PAID installment → needs a reason and becomes an approval request.
  const deleteMutation = useMutation({
    mutationFn: (v: { installment: OutgoingInstallmentItem; reason?: string }) => deleteOutgoingInstallment(v.installment.id, v.reason),
    onSuccess: (res) => {
      refresh(); closeDialogs()
      if (res.deleted) success('Deleted', 'Planned installment removed.')
      else success('Deletion Requested', 'Waiting for Direktur approval.')
    },
    onError: (e) => setDialogError(apiErrorMessage(e, 'Could not delete the installment.')),
  })
  const payMutation = useMutation({
    mutationFn: (v: { installment: OutgoingInstallmentItem; date: string }) => payOutgoingInstallment(v.installment.id, v.date),
    onSuccess: () => { refresh(); closeDialogs(); success('Installment Paid', 'The payment date has been recorded.') },
    onError: (e) => setDialogError(apiErrorMessage(e, 'Could not mark the installment as paid.')),
  })
  const proofMutation = useMutation({
    mutationFn: (v: { installmentId: string; file: File }) => uploadOutgoingInstallmentProof(v.installmentId, v.file),
    onSuccess: () => { refresh(); success('Proof Uploaded', 'Proof of payment saved.') },
    onError: (e) => toastError('Upload failed', apiErrorMessage(e, 'Could not upload the proof.')),
  })

  const editMutation = useMutation({
    mutationFn: (v: { amount?: number; currency?: string; notes: string | null }) => updateOutgoingPayment(id, v),
    onSuccess: () => { refresh(); closeDialogs(); success('Payment Updated', 'Changes saved.') },
    onError: (e) => setDialogError(apiErrorMessage(e, 'Could not update the payment.')),
  })
  const cancelMutation = useMutation({
    mutationFn: () => deleteOutgoingPayment(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['outgoing-payment-list'] })
      success('Payment Cancelled', 'The payment and its planned installments were removed.')
      router.push(`${ROUTES.outgoingPayment.list}?policyId=${policyId}`)
    },
    onError: (e) => setDialogError(apiErrorMessage(e, 'Could not cancel the payment.')),
  })

  if (!policyId) {
    return (
      <div className="page-container flex items-center justify-center min-h-[400px]">
        <ErrorState message="Open this payment from the Outgoing Payment list — the policy is missing from the link." onRetry={() => router.push(ROUTES.outgoingPayment.list)} />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="page-container">
        <LoadingSkeleton />
      </div>
    )
  }

  if (isError || !payment) {
    return (
      <div className="page-container flex items-center justify-center min-h-[400px]">
        <ErrorState
          message="Failed to load outgoing payment"
          description="The payment record could not be loaded."
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  const paidAmount = parseFloat(payment.paid)
  const totalAmount = parseFloat(payment.amount)
  // In cents, so float leftovers never show or block the last installment.
  const cents = (v: number) => Math.round(v * 100)
  const remainingAmount = (cents(totalAmount) - cents(paidAmount)) / 100
  // The backend also counts planned installments against the amount.
  const plannable = (cents(totalAmount) - payment.installments.reduce((s, i) => s + cents(parseFloat(i.amount)), 0)) / 100
  const hasPaid = payment.installments.some((i) => i.isPaid)
  const currency = (payment.currency || 'IDR') as 'IDR' | 'USD'

  return (
    <>
      <PageHeader
        title={`Outgoing Payment`}
        description="Payment to insurance company participant"
        breadcrumbs={[
          { label: 'Outgoing Payment', href: ROUTES.outgoingPayment.list },
          { label: 'Detail' },
        ]}
        actions={
          <Button variant="ghost" size="sm" onClick={() => router.push(`${ROUTES.outgoingPayment.list}?policyId=${policyId}`)}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        }
      />

      <div className="page-container">
        <div className="space-y-6 max-w-4xl">
          {/* Payment summary */}
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-base font-semibold">Payment Information</h3>
              {perms.canUpdate && (
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => { setDialogError(null); setEditing(true) }}>Edit</Button>
                  {!hasPaid && <Button size="sm" variant="ghost" onClick={() => { setDialogError(null); setCancelling(true) }}>Cancel payment</Button>}
                </div>
              )}
            </div>
            <div className="card-body">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Insurance Company</p>
                  <p className="text-sm">{list.data?.participants.find((p) => p.id === payment.participantId)?.insuranceCompany.name ?? '—'}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Status</p>
                  <OutgoingPaymentStatusBadge status={payment.status} />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Total Amount</p>
                  <p className="text-lg font-bold">{formatCurrency(totalAmount, currency)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Amount in Words</p>
                  <p className="text-sm italic">{payment.amountInWords || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Paid</p>
                  <p className="text-lg font-semibold text-green-600">{formatCurrency(paidAmount, currency)}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Remaining</p>
                  <p className="text-lg font-semibold text-orange-600">{formatCurrency(remainingAmount, currency)}</p>
                </div>
                {payment.notes && (
                  <div className="col-span-2">
                    <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Notes</p>
                    <p className="text-sm">{payment.notes}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Installments */}
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="text-base font-semibold">Installments ({payment.installments.length}/{MAX_INSTALLMENTS})</h3>
              {perms.canCreate && payment.installments.length < MAX_INSTALLMENTS && plannable > 0 && (
                <Button size="sm" onClick={() => setShowInstallmentForm(!showInstallmentForm)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Installment
                </Button>
              )}
            </div>
            <div className="card-body">
              {showInstallmentForm && (
                <InstallmentForm
                  paymentId={id}
                  policyId={policyId}
                  maxAmount={plannable}
                  currency={currency}
                  onSuccess={() => { setShowInstallmentForm(false); refetch() }}
                  onCancel={() => setShowInstallmentForm(false)}
                />
              )}

              {payment.installments.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No installments yet</p>
              ) : (
                <div className="space-y-3">
                  {payment.installments.map((installment) => (
                    <div key={installment.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex flex-wrap items-center gap-4">
                          <div>
                            <p className="font-semibold">#{installment.installmentOrder} · {formatCurrency(parseFloat(installment.amount), currency)}</p>
                            <p className="text-sm text-muted-foreground">
                              {installment.isPaid
                                ? `Paid ${installment.paymentDate ? formatDate(installment.paymentDate) : ''}`
                                : `Due ${installment.dueDate ? formatDate(installment.dueDate) : '—'}`}
                            </p>
                          </div>
                          {installment.isPaid ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border bg-[#eaf6f0] text-[#1a5c38] border-[#96d6b4]"><CheckCircle2 size={11} />Paid</span>
                          ) : installment.isOverdue ? (
                            <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-medium border bg-[#fdecea] text-[#8c1f1f] border-[#f0a0a0]">Overdue</span>
                          ) : (
                            <span className="inline-flex px-2 py-0.5 rounded text-[11px] font-medium border bg-[#e8f3fb] text-[#123d6b] border-[#93c4e5]">Planned</span>
                          )}
                          {installment.pendingApproval && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium border bg-[#fdf7ed] text-[#7a5000] border-[#f0cd7a]">
                              <Clock size={11} />Deletion pending approval
                            </span>
                          )}
                          {installment.notes && <p className="text-sm text-muted-foreground">— {installment.notes}</p>}
                        </div>
                        {installment.amountInWords && <p className="text-xs italic text-muted-foreground mt-1">{installment.amountInWords}</p>}
                        {installment.pendingApproval && <p className="text-xs text-[#7a5000] mt-1">Reason: {installment.pendingApproval.reason}</p>}
                      </div>
                      <div className="flex items-center gap-2">
                        {installment.proofUrl && (
                          <a href={installment.proofUrl} target="_blank" rel="noreferrer" aria-label="Open proof of payment" className="p-2 rounded hover:bg-[#f1f5f9]">
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                        {perms.canUpdate && (
                          <>
                            {!installment.isPaid && (
                              <Button variant="secondary" size="sm" onClick={() => { setDialogError(null); setPaying(installment) }}>Mark paid</Button>
                            )}
                            <label className="inline-flex cursor-pointer p-2 rounded hover:bg-[#f1f5f9]" aria-label="Upload proof of payment">
                              <Upload className="w-4 h-4" />
                              <input type="file" accept="application/pdf,image/*" className="hidden"
                                onChange={(e) => { const f = e.target.files?.[0]; if (f) proofMutation.mutate({ installmentId: installment.id, file: f }); e.target.value = '' }} />
                            </label>
                            <Button variant="ghost" size="sm" aria-label="Delete installment" disabled={!!installment.pendingApproval}
                              onClick={() => { setDialogError(null); setDeleting(installment) }}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Planned installment: plain confirmation. Paid installment: reason + Direktur approval. */}
      <ConfirmDialog
        open={!!deleting && !deleting.isPaid} onClose={closeDialogs} title="Delete planned installment" variant="danger" confirmLabel="Delete"
        message={deleting ? `Delete the planned installment of ${formatCurrency(parseFloat(deleting.amount), currency)}?${dialogError ? ` Error: ${dialogError}` : ''}` : ''}
        loading={deleteMutation.isPending}
        onConfirm={() => deleting && deleteMutation.mutate({ installment: deleting })}
      />
      <ReasonDialog
        open={!!deleting && deleting.isPaid} onClose={closeDialogs} title="Request deletion of paid installment" submitLabel="Submit request" variant="danger"
        description="This installment is already paid. It is NOT deleted until Direktur approves the request."
        loading={deleteMutation.isPending} error={dialogError}
        onSubmit={(reason) => deleting && deleteMutation.mutate({ installment: deleting, reason })}
      />
      <ConfirmDialog
        open={cancelling} onClose={closeDialogs} title="Cancel outgoing payment" variant="danger" confirmLabel="Cancel payment"
        message={`Remove this payment and its planned installments?${dialogError ? ` Error: ${dialogError}` : ''}`}
        loading={cancelMutation.isPending} onConfirm={() => cancelMutation.mutate()}
      />
      {editing && <EditDialog payment={payment} locked={hasPaid} loading={editMutation.isPending} error={dialogError} onClose={closeDialogs} onSubmit={(v) => editMutation.mutate(v)} />}
      <PayDialog
        key={paying?.id ?? 'none'}
        installment={paying} currency={currency} loading={payMutation.isPending} error={dialogError} onClose={closeDialogs}
        onSubmit={(date) => paying && payMutation.mutate({ installment: paying, date })}
      />
    </>
  )
}

function PayDialog({ installment, currency, loading, error, onClose, onSubmit }: {
  installment: OutgoingInstallmentItem | null; currency: 'IDR' | 'USD'; loading: boolean; error: string | null
  onClose: () => void; onSubmit: (date: string) => void
}) {
  const [date, setDate] = useState(new Date().toLocaleDateString('en-CA'))
  return (
    <BaseModal open={!!installment} onClose={onClose} size="sm">
      <ModalHeader title="Mark installment as paid" onClose={onClose} />
      <ModalBody>
        {installment && <p className="text-[12px] text-[#7a8fa3] mb-3">Installment #{installment.installmentOrder} · {formatCurrency(parseFloat(installment.amount), currency)}</p>}
        <label htmlFor="pay-date" className="block text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">Payment date *</label>
        <input id="pay-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full p-2 border rounded-md" required />
        {error && <p role="alert" className="text-[12px] text-[#8c1f1f] mt-2">{error}</p>}
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>Cancel</Button>
        <Button variant="primary" size="sm" loading={loading} disabled={!date} onClick={() => onSubmit(date)}>Mark paid</Button>
      </ModalFooter>
    </BaseModal>
  )
}

function EditDialog({ payment, locked, loading, error, onClose, onSubmit }: {
  payment: OutgoingPaymentItem; locked: boolean; loading: boolean; error: string | null
  onClose: () => void; onSubmit: (v: { amount?: number; currency?: string; notes: string | null }) => void
}) {
  const [amount, setAmount] = useState(payment.amount)
  const [currency, setCurrency] = useState(payment.currency)
  const [notes, setNotes] = useState(payment.notes ?? '')
  const valid = locked || (Number(amount) > 0 && /^\d+(\.\d{1,2})?$/.test(amount))
  return (
    <BaseModal open onClose={onClose} size="sm">
      <ModalHeader title="Edit outgoing payment" onClose={onClose} />
      <ModalBody>
        <div className="space-y-3 text-[13px]">
          {locked && <p className="text-[#7a8fa3]">An installment is already paid, so only the notes can change.</p>}
          <label className="block">Amount
            <input type="number" min="0" step="0.01" value={amount} disabled={locked} onChange={(e) => setAmount(e.target.value)} className="w-full p-2 border rounded-md mt-1" />
          </label>
          <label className="block">Currency
            <select value={currency} disabled={locked} onChange={(e) => setCurrency(e.target.value)} className="w-full p-2 border rounded-md mt-1">
              <option value="IDR">IDR</option><option value="USD">USD</option>
            </select>
          </label>
          <label className="block">Notes
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} className="w-full p-2 border rounded-md mt-1" />
          </label>
          {error && <p role="alert" className="text-[#8c1f1f]">{error}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" size="sm" onClick={onClose} disabled={loading}>Close</Button>
        <Button variant="primary" size="sm" loading={loading} disabled={!valid}
          onClick={() => onSubmit({ ...(locked ? {} : { amount: Number(amount), currency }), notes: notes.trim() || null })}>Save changes</Button>
      </ModalFooter>
    </BaseModal>
  )
}

function InstallmentForm({
  paymentId,
  policyId,
  maxAmount,
  currency,
  onSuccess,
  onCancel,
}: {
  paymentId: string
  policyId: string
  maxAmount: number
  currency: 'IDR' | 'USD'
  onSuccess: () => void
  onCancel: () => void
}) {
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const [amount, setAmount] = useState<string>('')
  const [dueDate, setDueDate] = useState<string>(new Date().toLocaleDateString('en-CA'))
  const [paymentDate, setPaymentDate] = useState<string>('') // optional — empty = only planned
  const [notes, setNotes] = useState<string>('')

  const createMutation = useMutation({
    mutationFn: () => createOutgoingInstallment(paymentId, {
      amount: Number(amount), dueDate: dueDate || undefined, paymentDate: paymentDate || undefined, notes,
    }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['outgoing-payment-detail', paymentId, policyId] })
      queryClient.invalidateQueries({ queryKey: ['outgoing-payment-list'] })
      success('Installment Added', paymentDate ? 'The installment has been recorded as paid.' : 'The installment has been planned.')
      onSuccess()
    },
    onError: (e) => toastError('Save failed', apiErrorMessage(e, 'Could not add the installment.')),
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const n = Number(amount)
    if (!(n > 0)) { toastError('Invalid amount', 'Amount must be greater than zero.'); return }
    if (Math.abs(Math.round(n * 100) / 100 - n) > 1e-9) { toastError('Invalid amount', 'Amount can have at most 2 decimal places.'); return }
    if (n > maxAmount + 1e-9) { toastError('Amount exceeds remaining', `Maximum amount is ${formatCurrency(maxAmount, currency)}.`); return }
    if (!dueDate && !paymentDate) { toastError('Date required', 'Enter a due date or a payment date.'); return }
    createMutation.mutate()
  }

  return (
    <form onSubmit={handleSubmit} className="p-4 bg-muted/30 rounded-lg mb-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div>
          <label htmlFor="inst-amount" className="text-sm font-medium">Amount</label>
          <input id="inst-amount" type="number" min="0" step="0.01" max={maxAmount} value={amount}
            onChange={(e) => setAmount(e.target.value)} className="w-full p-2 border rounded-md mt-1" placeholder="0.00" required />
        </div>
        <div>
          <label htmlFor="inst-due" className="text-sm font-medium">Due Date</label>
          <input id="inst-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full p-2 border rounded-md mt-1" />
        </div>
        <div>
          <label htmlFor="inst-paid" className="text-sm font-medium">Payment Date <span className="font-normal text-muted-foreground">(optional)</span></label>
          <input id="inst-paid" type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="w-full p-2 border rounded-md mt-1" />
        </div>
        <div>
          <label htmlFor="inst-notes" className="text-sm font-medium">Notes</label>
          <input id="inst-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)}
            className="w-full p-2 border rounded-md mt-1" placeholder="Optional notes" />
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Leave the payment date empty to only plan the installment; mark it as paid later.</p>
      <div className="flex gap-2">
        <Button type="submit" size="sm" disabled={createMutation.isPending}>
          {createMutation.isPending ? 'Saving...' : 'Save Installment'}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
