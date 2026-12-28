'use client'

import { refreshFinance } from '@/lib/refreshFinance'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, Edit2, Send, Trash2, X, Wallet } from 'lucide-react'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { ConfirmDialog } from '@/components/modal/ConfirmDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ReasonDialog } from '@/components/modal/ReasonDialog'
import { BaseModal, ModalHeader, ModalBody, ModalFooter } from '@/components/modal/BaseModal'
import { DocumentWorkspace } from '@/components/finance-documents/DocumentWorkspace'
import { PaperPreview, PaymentVoucherPaper, PaymentReceiptPaper } from '@/components/finance-documents/PaymentPapers'
import { EditableTemplate } from '@/components/finance-documents/EditableTemplate'
import { PrintButton } from '@/components/finance-documents/PrintButton'
import { VoucherStatusBadge, VoucherTypeBadge } from './VoucherStatusBadge'
import { useToast } from '@/context/ToastContext'
import { useVoucherPermissions } from '@/hooks/useVoucherPermissions'
import { useAuth } from '@/context/AuthContext'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import {
  fetchVoucherDetail, submitVoucher, approveVoucher, rejectVoucher, markVoucherPaid, deleteVoucher,
} from '@/lib/api/voucher'
import { fetchInvoiceDetail } from '@/lib/api/invoice'
import { getVoucherActions } from '@/lib/adapters/voucher'
import { VoucherAttachments } from './VoucherAttachments'
import { asOfficePaper, officeKindOf } from '@/lib/voucherKinds'
import { buildPaymentVoucherPaper, templateAmount, buildPaymentReceiptPaper, exactAmount } from '@/lib/finance-documents/papers'
import { formatDate } from '@/lib/format'

type Dialog = 'submit' | 'delete' | 'approve' | 'reject' | 'paid' | null

export function VoucherDetailClient({ id }: { id: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const { success } = useToast()
  const perms = useVoucherPermissions()
  const { user } = useAuth()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [paidAt, setPaidAt] = useState(new Date().toLocaleDateString('en-CA'))
  const [paper, setPaper] = useState<'voucher' | 'receipt'>('voucher')

  const { data: v, isLoading, isError, refetch } = useQuery({
    queryKey: ['voucher-detail', id], queryFn: () => fetchVoucherDetail(id), enabled: perms.canRead,
  })
  // Payment Receipt (The Insured) needs the invoice's policy period, insurance type and insured — only the invoice detail has them.
  const invoiceQ = useQuery({
    queryKey: ['voucher-invoice', v?.invoiceId], queryFn: () => fetchInvoiceDetail(v!.invoiceId as string),
    enabled: !!v?.invoiceId && v.type === 'PREMIUM_INSURED',
  })

  const refresh = () => {
    refreshFinance(qc)
    qc.invalidateQueries({ queryKey: ['voucher-detail', id] })
    qc.invalidateQueries({ queryKey: ['voucher-list'] })
  }
  const close = () => { setDialog(null); setDialogError(null) }
  const run = (fn: () => Promise<unknown>, title: string, msg: string, after?: () => void) => ({
    mutationFn: fn,
    onSuccess: () => { refresh(); close(); success(title, msg); after?.() },
    onError: (e: unknown) => setDialogError(apiErrorMessage(e, 'The action failed.')),
  })
  const submit = useMutation(run(() => submitVoucher(id), 'Submitted', 'The voucher is waiting for approval.'))
  const approve = useMutation(run(() => approveVoucher(id), 'Approved', 'The voucher has been approved.'))
  const rejectWith = useMutation({
    mutationFn: (notes: string) => rejectVoucher(id, notes),
    onSuccess: () => { refresh(); close(); success('Rejected', 'The voucher was returned to the maker.') },
    onError: (e: unknown) => setDialogError(apiErrorMessage(e, 'Could not reject the voucher.')),
  })
  const paid = useMutation(run(() => markVoucherPaid(id, paidAt), 'Marked as paid', 'The payment date has been recorded.'))
  const remove = useMutation(run(() => deleteVoucher(id), 'Deleted', 'The voucher has been deleted.', () => router.push('/dashboard/voucher')))

  if (!perms.canRead) return <div className="page-container"><ErrorState message="You cannot view vouchers" description="This needs the voucher:read permission." /></div>
  if (isLoading) return <div className="page-container"><LoadingSkeleton /></div>
  if (isError || !v) return <div className="page-container"><ErrorState message="Voucher not found" onRetry={() => refetch()} /></div>

  const a = getVoucherActions(v, { canUpdate: perms.canUpdate, canDelete: perms.canDelete, canApprove: perms.canApprove, userId: user?.id ?? null })
  const inv = invoiceQ.data
  const voucherPaper = asOfficePaper(buildPaymentVoucherPaper({
    voucherNumber: v.voucherNumber, voucherDate: v.voucherDate, bankName: v.bankName, bankAccountName: v.bankAccountName,
    bankAccountNumber: v.bankAccountNumber, currency: v.currency, amount: v.amount, description: v.description,
    signedByName: v.signedByName, acknowledgedByName: v.acknowledgedByName,
  }), officeKindOf(v.type, v.voucherNumber))
  const receiptPaper = buildPaymentReceiptPaper({
    voucherNumber: v.voucherNumber, dateOfInception: inv?.policy?.periodStart, typeOfInsurance: inv?.insuranceTypeLabel,
    theInsured: inv?.billToName ?? v.invoice?.billToName, invoiceNumber: v.invoice?.invoiceNumber, vesselName: v.invoice?.vesselName ?? inv?.vesselName,
    periodStart: inv?.policy?.periodStart, periodEnd: inv?.policy?.periodEnd, currency: v.currency, amount: v.amount,
    paymentDate: v.incomingPayment?.paymentDate,
  })
  const showReceipt = v.type === 'PREMIUM_INSURED'
  const isInsurer = v.type === 'PREMIUM_INSURANCE'
  const activePaper = (showReceipt || isInsurer) && paper === 'receipt' ? 'receipt' : 'voucher'

  const info = (
    <div className="flex-1 min-w-0 overflow-y-auto p-6">
      <div className="max-w-xl space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <VoucherStatusBadge status={v.status} /><VoucherTypeBadge type={v.type} />
          {v.paidAt && <span className="text-[11px] font-medium text-[#1a5c38]">Paid {formatDate(v.paidAt)}</span>}
        </div>

        <VoucherAttachments
          voucherId={v.id}
          documents={v.documents ?? []}
          canUpload={perms.canUpdate}
          canRemove={perms.canUpdate && (v.status === 'DRAFT' || v.status === 'REJECTED')}
        />

        {v.status === 'REJECTED' && v.rejectionNotes && (
          <section role="alert" className="rounded border border-[#f0a0a0] bg-[#fdecea] p-3 text-[12px] text-[#8c1f1f]">
            <p className="font-semibold">Rejected{v.approvedByName ? ` by ${v.approvedByName}` : ''}</p>
            <p className="whitespace-pre-wrap">{v.rejectionNotes}</p>
          </section>
        )}

        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-[13px]">
          <Item label="Voucher No." value={v.voucherNumber} mono />
          <Item label="Date" value={v.voucherDate ? formatDate(v.voucherDate) : '—'} />
          <Item label="Amount" value={exactAmount(v.amount, v.currency)} />
          <Item label="Due date" value={v.dueDate ? formatDate(v.dueDate) : '—'} />
          <Item label="Payee" value={v.payee ?? '—'} />
          <Item label="Bank" value={[v.bankName, v.bankAccountNumber].filter(Boolean).join(' — ') || '—'} />
          <Item label="Description" value={v.description ?? '—'} wide />
          {v.amountInWords && <Item label="In words" value={v.amountInWords} wide />}
          {v.invoice && <Item label="Invoice" wide value={<Link className="text-[#123d6b] hover:underline" href={`/dashboard/invoice/${v.invoice.id}`}>{v.invoice.invoiceNumber}</Link>} />}
          {v.incomingPayment && <Item label="Incoming payment" value={v.incomingPayment.receiptNumber ?? '—'} wide />}
          {v.outgoingPayment && <Item label="Insurer" wide value={`${v.outgoingPayment.insurerName ?? '—'}${v.outgoingPayment.policyNumber ? ` · ${v.outgoingPayment.policyNumber}` : ''}`} />}
          {v.outgoingInstallment && <Item label="Installment" value={`#${v.outgoingInstallment.installmentOrder ?? '—'}`} />}
          {v.approvedAt && <Item label="Approved" value={`${v.approvedByName ?? ''} · ${formatDate(v.approvedAt)}`} wide />}
        </dl>

        <div className="flex flex-wrap gap-2 pt-2 border-t border-[#edf1f5]">
          {a.canEdit && <Button variant="secondary" size="sm" icon={<Edit2 size={13} />} onClick={() => router.push(`/dashboard/voucher/${id}/edit`)}>Edit</Button>}
          {a.canSubmit && <Button variant="primary" size="sm" icon={<Send size={13} />} onClick={() => { setDialogError(null); setDialog('submit') }}>Submit for approval</Button>}
          {a.canDecide && (<>
            <Button variant="primary" size="sm" icon={<Check size={13} />} onClick={() => { setDialogError(null); setDialog('approve') }}>Approve</Button>
            <Button variant="secondary" size="sm" icon={<X size={13} />} onClick={() => { setDialogError(null); setDialog('reject') }}>Reject</Button>
          </>)}
          {a.canMarkPaid && <Button variant="primary" size="sm" icon={<Wallet size={13} />} onClick={() => { setDialogError(null); setDialog('paid') }}>Mark as paid</Button>}
          {a.canDelete && <Button variant="ghost" size="sm" icon={<Trash2 size={13} className="text-red-500" />} onClick={() => { setDialogError(null); setDialog('delete') }}>Delete</Button>}
        </div>
        {v.status === 'WAITING_APPROVAL' && a.isMaker && <p className="text-[11px] text-[#7a8fa3]">You made this voucher, so someone else must approve it.</p>}
        {perms.canApprove && v.status === 'WAITING_APPROVAL' && !a.isMaker && null}
      </div>
    </div>
  )

  const preview = (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        {(showReceipt || isInsurer) && (
          <div role="tablist" aria-label="Document" className="inline-flex rounded border border-gray-300 overflow-hidden text-xs">
            {(['voucher', 'receipt'] as const).map((k) => (
              <button key={k} type="button" role="tab" aria-selected={activePaper === k} onClick={() => setPaper(k)}
                className={`px-3 py-1.5 ${activePaper === k ? 'bg-navy-600 text-white' : 'bg-white'}`}>
                {k === 'voucher' ? 'Payment Voucher' : 'Payment Receipt'}
              </button>
            ))}
          </div>
        )}
        {!(isInsurer && activePaper === 'receipt') && <PrintButton label={activePaper === 'receipt' ? 'Print receipt' : 'Print voucher'} />}
      </div>
      {isInsurer && activePaper === 'receipt' ? (
        <EditableTemplate key={v.id} initial={{
          title: 'PAYMENT RECEIPT',
          subtitle: 'THE INSURANCE',
          meta: [
            { label: 'Voucher No', value: v.voucherNumber },
            { label: 'Date Of Inception', value: '' },
            { label: 'Type Of Insurance', value: inv?.insuranceTypeLabel ?? '' },
          ],
          rows: [
            { label: 'The Insurance', value: v.payee ?? '' },
            { label: 'Invoice No', value: v.invoice?.invoiceNumber ?? '' },
            { label: 'Name of Vessel', value: v.invoice?.vesselName ?? '' },
            { label: 'Period of Date', value: '' },
            { label: 'Currency/Amount/Premium Payment', value: templateAmount(v.amount, v.currency) },
            { label: 'Date of Payment', value: '' },
          ],
          signatures: [{ role: 'Signed for and on Behalf of:' }, { role: 'Approved By:' }],
        }} />
      ) : (
      <PaperPreview>
        {activePaper === 'receipt' ? <PaymentReceiptPaper model={receiptPaper} /> : <PaymentVoucherPaper model={voucherPaper} />}
      </PaperPreview>
      )}
    </div>
  )

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <PageHeader
        title={`Voucher ${v.voucherNumber}`}
        description="Provisional paper layout — print uses the document on the right only"
        breadcrumbs={[{ label: 'Voucher', href: '/dashboard/voucher' }, { label: v.voucherNumber }]}
        actions={<Button variant="ghost" size="sm" icon={<ArrowLeft size={13} />} onClick={() => router.push('/dashboard/voucher')}>Back</Button>}
      />
      <DocumentWorkspace label="Voucher" editor={info} preview={preview} />

      <ConfirmDialog open={dialog === 'submit'} title="Submit for approval" confirmLabel="Submit" variant="primary" loading={submit.isPending}
        message={`Submit ${v.voucherNumber} for approval?${dialogError ? ` Error: ${dialogError}` : ''}`}
        onConfirm={() => submit.mutate()} onClose={close} />
      <ConfirmDialog open={dialog === 'approve'} title="Approve voucher" confirmLabel="Approve" variant="primary" loading={approve.isPending}
        message={`Approve ${v.voucherNumber}?${dialogError ? ` Error: ${dialogError}` : ''}`}
        onConfirm={() => approve.mutate()} onClose={close} />
      <ConfirmDialog open={dialog === 'delete'} title="Delete voucher" confirmLabel="Delete" variant="danger" loading={remove.isPending}
        message={`Delete ${v.voucherNumber}? Only draft or rejected vouchers can be deleted.${dialogError ? ` Error: ${dialogError}` : ''}`}
        onConfirm={() => remove.mutate()} onClose={close} />
      <ReasonDialog open={dialog === 'reject'} onClose={close} title="Reject voucher" label="Notes" submitLabel="Reject" variant="danger"
        description="Explain why it is rejected; the maker can edit it and submit again."
        loading={rejectWith.isPending} error={dialogError} onSubmit={(n) => rejectWith.mutate(n)} />
      <BaseModal open={dialog === 'paid'} onClose={close} size="sm">
        <ModalHeader title="Mark as paid" onClose={close} />
        <ModalBody>
          <label htmlFor="voucher-paid-at" className="block text-[11px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">Payment date *</label>
          <input id="voucher-paid-at" type="date" value={paidAt} onChange={(e) => setPaidAt(e.target.value)} className="w-full p-2 border rounded-md" />
          {dialogError && <p role="alert" className="text-[12px] text-[#8c1f1f] mt-2">{dialogError}</p>}
        </ModalBody>
        <ModalFooter>
          <Button variant="secondary" size="sm" onClick={close} disabled={paid.isPending}>Cancel</Button>
          <Button variant="primary" size="sm" loading={paid.isPending} disabled={!paidAt} onClick={() => paid.mutate()}>Mark as paid</Button>
        </ModalFooter>
      </BaseModal>
    </div>
  )
}

function Item({ label, value, wide, mono }: { label: string; value: React.ReactNode; wide?: boolean; mono?: boolean }) {
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">{label}</dt>
      <dd className={`text-[#18273a] whitespace-pre-wrap ${mono ? 'font-mono' : ''}`}>{value}</dd>
    </div>
  )
}
