'use client'

// Create / edit a voucher: form on the left, live "Payment Voucher" paper preview on the right (stacked tabs on narrow screens).
// The preview is built from the CURRENT form values (lib/finance-documents/papers.ts) — never from sample data.
// Rules mirrored from the backend (UX only): lib/adapters/voucher.ts. The backend validates again.

import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@/components/layout/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select, Textarea } from '@/components/ui/Input'
import { FormField, FormSection } from '@/components/form/FormField'
import { ErrorState } from '@/components/feedback/ErrorState'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { DocumentWorkspace } from '@/components/finance-documents/DocumentWorkspace'
import { PaperPreview, PaymentVoucherPaper } from '@/components/finance-documents/PaymentPapers'
import { useToast } from '@/context/ToastContext'
import { useVoucherPermissions } from '@/hooks/useVoucherPermissions'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { createVoucher, updateVoucher, fetchVoucherDetail } from '@/lib/api/voucher'
import { fetchInvoiceList, fetchInvoiceDetail } from '@/lib/api/invoice'
import { fetchPaymentList } from '@/lib/api/payment'
import { fetchPolicyList } from '@/lib/api/policy'
import { fetchOutgoingPaymentList } from '@/lib/api/outgoingPayment'
import { fetchBankList } from '@/lib/api/bank'
import { OFFICE_KINDS, asOfficePaper, isOfficeKind } from '@/lib/voucherKinds'
import { buildPaymentVoucherPaper } from '@/lib/finance-documents/papers'
import {
  EMPTY_VOUCHER_FORM, buildVoucherPayload, voucherFormErrors, voucherToForm, EDITABLE_VOUCHER_STATUSES, type VoucherFormValues,
} from '@/lib/adapters/voucher'
import { VOUCHER_TYPES, VOUCHER_TYPE_LABELS, type VoucherType } from '@/types/voucher'

export function VoucherFormClient({ id }: { id?: string }) {
  const router = useRouter()
  const qc = useQueryClient()
  const { success, error: toastError } = useToast()
  const perms = useVoucherPermissions()
  const editing = !!id
  const [values, setValues] = useState<VoucherFormValues>(EMPTY_VOUCHER_FORM)
  const [policyId, setPolicyId] = useState('') // only to find the outgoing payment (the backend links by outgoingPaymentId)
  const [submitted, setSubmitted] = useState(false)
  const [loaded, setLoaded] = useState(!editing)

  const set = <K extends keyof VoucherFormValues>(k: K, v: VoucherFormValues[K]) => setValues((p) => ({ ...p, [k]: v }))
  const office = isOfficeKind(values.type) ? values.type : ''
  const errors = useMemo(() => voucherFormErrors(values), [values])
  const type = values.type as VoucherType | ''

  const existing = useQuery({ queryKey: ['voucher-detail', id], queryFn: () => fetchVoucherDetail(id as string), enabled: editing })
  useEffect(() => { if (existing.data && !loaded) { setValues(voucherToForm(existing.data)); setLoaded(true) } }, [existing.data, loaded])

  const invoices = useQuery({ queryKey: ['voucher-invoices'], queryFn: () => fetchInvoiceList({ limit: 100 }), enabled: type === 'PREMIUM_INSURED' })
  // The list has no balance due; the preview needs it, like the backend.
  const invoiceDetail = useQuery({ queryKey: ['voucher-invoice', values.invoiceId], queryFn: () => fetchInvoiceDetail(values.invoiceId), enabled: type === 'PREMIUM_INSURED' && !!values.invoiceId })
  const payments = useQuery({
    queryKey: ['voucher-invoice-payments', values.invoiceId],
    queryFn: () => fetchPaymentList(values.invoiceId), enabled: type === 'PREMIUM_INSURED' && !!values.invoiceId,
  })
  const policies = useQuery({ queryKey: ['voucher-policies'], queryFn: () => fetchPolicyList({ pageSize: 100 }), enabled: type === 'PREMIUM_INSURANCE' })
  const outgoing = useQuery({
    queryKey: ['voucher-outgoing', policyId], queryFn: () => fetchOutgoingPaymentList(policyId), enabled: type === 'PREMIUM_INSURANCE' && !!policyId,
  })
  const banks = useQuery({ queryKey: ['voucher-banks'], queryFn: () => fetchBankList({}) })

  const outgoingPayments = (outgoing.data?.participants ?? []).flatMap((p) => (p.outgoingPayment ? [{ participant: p, payment: p.outgoingPayment }] : []))
  const selectedPayment = outgoingPayments.find((o) => o.payment.id === values.outgoingPaymentId)
  const selectedInstallment = selectedPayment?.payment.installments.find((i) => i.id === values.outgoingInstallmentId)
  const selectedBank = banks.data?.data.find((b) => b.id === values.bankId)
  const selectedInvoice = invoices.data?.items.find((i) => i.id === values.invoiceId)

  // The backend fills currency/amount from the linked documents when they are left empty — same here, for the preview only.
  const selectedIncoming = payments.data?.data.find((p) => p.id === values.incomingPaymentId)
  const previewCurrency = values.currency || selectedPayment?.payment.currency || selectedInvoice?.currency
  const previewAmount = values.amount.trim() || (
    type === 'PREMIUM_INSURANCE' ? (selectedInstallment?.amount ?? selectedPayment?.payment.amount)
    : type === 'PREMIUM_INSURED' ? String(selectedIncoming?.paidAmount ?? invoiceDetail.data?.balanceDue ?? selectedInvoice?.grandTotal ?? '') || undefined
    : undefined)

  const paper = asOfficePaper(buildPaymentVoucherPaper({
    voucherNumber: values.voucherNumber, voucherDate: values.voucherDate,
    bankName: selectedBank?.bankName, bankAccountName: selectedBank?.accountName, bankAccountNumber: selectedBank?.accountNumber,
    currency: previewCurrency, amount: previewAmount, description: values.description,
    signedByName: values.signedByName, acknowledgedByName: values.acknowledgedByName,
  }), office)

  const save = useMutation({
    mutationFn: () => {
      const payload = buildVoucherPayload(values, editing)
      return editing ? updateVoucher(id as string, payload) : createVoucher(payload)
    },
    onSuccess: (v) => {
      qc.invalidateQueries({ queryKey: ['voucher-list'] })
      qc.invalidateQueries({ queryKey: ['voucher-detail', v.id] })
      success(editing ? 'Voucher Saved' : 'Voucher Created', `${v.voucherNumber} is saved as ${v.status === 'DRAFT' ? 'a draft' : v.status.toLowerCase().replace('_', ' ')}.`)
      router.push(`/dashboard/voucher/${v.id}`)
    },
    onError: (e) => toastError('Save failed', apiErrorMessage(e, 'Could not save the voucher.')),
  })

  const back = editing ? `/dashboard/voucher/${id}` : '/dashboard/voucher'
  const allowed = editing ? perms.canUpdate : perms.canCreate

  if (!allowed) {
    return <div className="page-container"><ErrorState message="You cannot do this" description={`This needs the voucher:${editing ? 'update' : 'create'} permission.`} /></div>
  }
  if (editing && existing.isLoading) return <div className="page-container"><LoadingSkeleton /></div>
  if (editing && (existing.isError || !existing.data)) {
    return <div className="page-container"><ErrorState message="Voucher not found" onRetry={() => existing.refetch()} /></div>
  }
  if (editing && existing.data && !EDITABLE_VOUCHER_STATUSES.includes(existing.data.status)) {
    return <div className="page-container"><ErrorState message="This voucher can no longer be edited" description="Only DRAFT or REJECTED vouchers can be edited." /></div>
  }

  const err = (k: keyof VoucherFormValues) => (submitted ? errors[k] : undefined)
  const submit = () => { setSubmitted(true); if (Object.keys(errors).length === 0) save.mutate() }

  const editor = (
    <div className="flex-1 min-w-0 overflow-y-auto p-6">
      <div className="max-w-2xl space-y-6" data-testid="voucher-form">
        <FormSection title="Voucher" columns={2}>
          <FormField label="Type" required error={err('type')} className="col-span-2">
            <Select
              placeholder="Select voucher type" value={values.type} disabled={editing} error={!!err('type')}
              onChange={(e) => {
                const picked = e.target.value as VoucherType | ''
                setSubmitted(false)
                setPolicyId('')
                setValues({ ...EMPTY_VOUCHER_FORM, type: picked, currency: isOfficeKind(picked) ? 'IDR' : '', voucherDate: values.voucherDate })
              }}
              options={VOUCHER_TYPES.map((t) => ({ value: t, label: VOUCHER_TYPE_LABELS[t] }))}
            />
          </FormField>
          <div data-sync="voucher" className="contents">
            <FormField label="Voucher No." error={err('voucherNumber')}
              hint={`Leave empty to generate ${office ? `NNN/${OFFICE_KINDS[office].code}/MM-YYYY` : 'NNN/PV-PPMI/MM/YYYY'} automatically`}>
              <Input value={values.voucherNumber} onChange={(e) => set('voucherNumber', e.target.value)} placeholder="Automatic" maxLength={50} />
            </FormField>
            <FormField label="Date" hint="Empty = today (Jakarta)">
              <Input type="date" value={values.voucherDate} onChange={(e) => set('voucherDate', e.target.value)} />
            </FormField>
          </div>
        </FormSection>

        {type === 'PREMIUM_INSURED' && (
          <FormSection title="Linked documents" columns={2}>
            <FormField label="Invoice" required error={err('invoiceId')} className="col-span-2">
              <Select
                placeholder={invoices.isLoading ? 'Loading invoices…' : 'Select invoice'} value={values.invoiceId} error={!!err('invoiceId')}
                onChange={(e) => setValues((p) => ({ ...p, invoiceId: e.target.value, incomingPaymentId: '', amount: '', currency: '', payee: '' }))}
                options={(invoices.data?.items ?? []).map((i) => ({ value: i.id, label: `${i.invoiceNumber}${i.vesselName ? ` — ${i.vesselName}` : ''}` }))}
              />
            </FormField>
            <FormField label="Incoming payment (optional)" error={err('incomingPaymentId')} className="col-span-2">
              <Select
                placeholder={values.invoiceId ? (payments.isLoading ? 'Loading payments…' : 'No payment selected') : 'Select an invoice first'}
                value={values.incomingPaymentId} disabled={!values.invoiceId}
                onChange={(e) => setValues((p) => ({ ...p, incomingPaymentId: e.target.value, amount: '' }))}
                options={(payments.data?.data ?? []).map((p) => ({ value: p.id, label: `${p.docNumber} — ${p.paidAmount}` }))}
              />
            </FormField>
          </FormSection>
        )}

        {type === 'PREMIUM_INSURANCE' && (
          <FormSection title="Linked documents" columns={2}>
            <FormField label="Policy" className="col-span-2" hint="Used to find the outgoing payment">
              <Select
                placeholder={policies.isLoading ? 'Loading policies…' : 'Select policy'} value={policyId}
                onChange={(e) => { setPolicyId(e.target.value); setValues((p) => ({ ...p, outgoingPaymentId: '', outgoingInstallmentId: '' })) }}
                options={(policies.data?.data ?? []).map((p) => ({ value: p.id, label: `${p.policyNumber}${p.insured ? ` — ${p.insured}` : ''}` }))}
              />
            </FormField>
            <FormField label="Outgoing payment (insurer)" required error={err('outgoingPaymentId')} className="col-span-2">
              <Select
                placeholder={policyId ? (outgoing.isLoading ? 'Loading…' : outgoingPayments.length ? 'Select outgoing payment' : 'No outgoing payment for this policy') : 'Select a policy first'}
                value={values.outgoingPaymentId} disabled={!policyId} error={!!err('outgoingPaymentId')}
                onChange={(e) => setValues((p) => ({ ...p, outgoingPaymentId: e.target.value, outgoingInstallmentId: '', amount: '', currency: '', payee: '' }))}
                options={[
                  ...(!policyId && existing.data?.outgoingPayment ? [{ value: existing.data.outgoingPayment.id, label: `${existing.data.outgoingPayment.insurerName ?? 'Insurer'} — ${existing.data.outgoingPayment.currency} ${existing.data.outgoingPayment.amount}` }] : []),
                  ...outgoingPayments.map((o) => ({ value: o.payment.id, label: `${o.participant.insuranceCompany.name} — ${o.payment.currency} ${o.payment.amount}` })),
                ]}
              />
            </FormField>
            <FormField label="Installment (optional)" className="col-span-2">
              <Select
                placeholder="Whole outgoing payment" value={values.outgoingInstallmentId} disabled={!selectedPayment}
                onChange={(e) => setValues((p) => ({ ...p, outgoingInstallmentId: e.target.value, amount: '' }))}
                options={(selectedPayment?.payment.installments ?? []).map((i) => ({ value: i.id, label: `#${i.installmentOrder} — ${i.amount}${i.isPaid ? ' (paid)' : ''}` }))}
              />
            </FormField>
          </FormSection>
        )}

        {type && (
          <FormSection title="Payment" columns={2}>
            <div data-sync="voucher" className="contents">
              <FormField label="Currency" required={type === 'GENERAL' || !!office} error={err('currency')}>
                <Select placeholder={type === 'GENERAL' ? 'Select currency' : 'From linked document'} value={values.currency} error={!!err('currency')}
                  onChange={(e) => set('currency', e.target.value as 'IDR' | 'USD' | '')} options={[{ value: 'IDR', label: 'IDR' }, { value: 'USD', label: 'USD' }]} />
              </FormField>
              <FormField label="Amount" required={type === 'GENERAL' || !!office} error={err('amount')}
                hint={type === 'GENERAL' || office ? 'Up to 2 decimals' : 'Empty = taken from the linked document by the backend'}>
                <Input inputMode="decimal" value={values.amount} onChange={(e) => set('amount', e.target.value)} placeholder="0.00" error={!!err('amount')} />
              </FormField>
              {!office && (
              <FormField label="Bank" className="col-span-2" hint="Printed as Name Bank Of Account">
                <Select placeholder={banks.isLoading ? 'Loading banks…' : 'Select bank'} value={values.bankId} onChange={(e) => set('bankId', e.target.value)}
                  options={(banks.data?.data ?? []).map((b) => ({ value: b.id, label: `${b.bankName}${b.accountNumber ? ` — ${b.accountNumber}` : ''}` }))} />
              </FormField>
              )}
              <FormField label="Payee" required={type === 'GENERAL'} error={err('payee')} hint={type === 'PREMIUM_INSURANCE' ? 'Empty = insurer name' : undefined}>
                <Input value={values.payee} onChange={(e) => set('payee', e.target.value)} error={!!err('payee')} />
              </FormField>
              {type === 'GENERAL' && !office && (
                <FormField label="Due Date" error={err('dueDate')}>
                  <Input type="date" value={values.dueDate} onChange={(e) => set('dueDate', e.target.value)} />
                </FormField>
              )}
              <FormField label="Description" required={type === 'GENERAL' || !!office} error={err('description')} className="col-span-2">
                <Textarea rows={office ? 6 : 3} placeholder={office ? OFFICE_KINDS[office].example : undefined} value={values.description} onChange={(e) => set('description', e.target.value)} error={!!err('description')} />
              </FormField>
            </div>
          </FormSection>
        )}

        {type && (
          <FormSection title="Signatories" description="Printed under the signature lines; left empty if unknown" columns={2}>
            <div data-sync="signatures" className="contents">
              <FormField label="Signed by"><Input value={values.signedByName} onChange={(e) => set('signedByName', e.target.value)} /></FormField>
              <FormField label="Acknowledged by"><Input value={values.acknowledgedByName} onChange={(e) => set('acknowledgedByName', e.target.value)} /></FormField>
            </div>
          </FormSection>
        )}

        <div className="flex gap-2">
          <Button variant="primary" loading={save.isPending} onClick={submit}>{editing ? 'Save changes' : 'Save as draft'}</Button>
          <Button variant="ghost" onClick={() => router.push(back)} disabled={save.isPending}>Cancel</Button>
        </div>
        <p className="text-[11px] text-[#7a8fa3]">A voucher is saved as a draft; submit it for approval from its detail page.</p>
      </div>
    </div>
  )

  return (
    <div className="flex flex-col min-h-0 flex-1">
      <PageHeader
        title={editing ? 'Edit Voucher' : 'New Voucher'}
        description="Payment Voucher (PPMI) — provisional layout"
        breadcrumbs={[{ label: 'Voucher', href: '/dashboard/voucher' }, { label: editing ? 'Edit' : 'New Voucher' }]}
      />
      <DocumentWorkspace label="Voucher" editor={editor} preview={<PaperPreview><PaymentVoucherPaper model={paper} /></PaperPreview>} />
    </div>
  )
}
