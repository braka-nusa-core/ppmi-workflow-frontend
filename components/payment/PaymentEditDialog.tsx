'use client'

import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { BaseModal, ModalHeader, ModalBody, ModalFooter } from '@/components/modal/BaseModal'
import { Button } from '@/components/ui/Button'
import { updatePayment } from '@/lib/api/payment'
import { fetchBankList } from '@/lib/api/bank'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { paymentEditChanges, type PaymentEditValues } from '@/lib/paymentEdit'
import type { PaymentDocument } from '@/types/payment'

const METHODS = [['BANK_TRANSFER', 'Bank Transfer'], ['RTGS', 'RTGS'], ['SWIFT', 'SWIFT'], ['CHEQUE', 'Cheque'], ['CASH', 'Cash']]
const FIELD = 'w-full p-2 border rounded-md mt-1 disabled:bg-[#f1f3f5]'

export function PaymentEditDialog({ payment, onClose, onSaved }: { payment: PaymentDocument; onClose: () => void; onSaved: () => void }) {
  const [before] = useState<PaymentEditValues>(() => ({
    amount: String(payment.paidAmount), paidDate: payment.paidDate?.slice(0, 10) ?? '', paymentMethod: payment.lastPaymentMethod ?? '',
    bankId: payment.bankId ?? '', receiptNumber: payment.receiptNumber ?? '', notes: payment.internalNotes ?? '',
  }))
  const [v, setV] = useState(before)
  const set = (k: keyof PaymentEditValues) => (e: { target: { value: string } }) => setV((p) => ({ ...p, [k]: e.target.value }))
  const verified = payment.verificationStatus === 'VERIFIED'
  const rejected = payment.verificationStatus === 'REJECTED'
  const banks = useQuery({ queryKey: ['payment-edit-banks'], queryFn: () => fetchBankList({}) })
  const changes = paymentEditChanges(before, v)
  const amountOk = v.amount === before.amount || (/^\d+(\.\d{1,2})?$/.test(v.amount) && Number(v.amount) > 0)
  const save = useMutation({ mutationFn: () => updatePayment(payment.id, changes), onSuccess: onSaved })

  return (
    <BaseModal open onClose={onClose} size="sm">
      <ModalHeader title="Edit payment" onClose={onClose} />
      <ModalBody>
        <div className="space-y-3 text-[13px]">
          {verified && <p className="text-[#7a8fa3]">This payment is verified, so only the method and notes can change.</p>}
          {rejected && <p className="text-[#7a5000]">Saving sends this payment back for verification.</p>}
          <label className="block">Amount ({payment.currency})
            <input type="number" min="0" step="0.01" value={v.amount} onChange={set('amount')} disabled={verified || payment.paymentStatus !== 'PAID'} className={FIELD} />
          </label>
          <label className="block">Payment date
            <input type="date" value={v.paidDate} onChange={set('paidDate')} disabled={verified} className={FIELD} />
          </label>
          <label className="block">Method
            <select value={v.paymentMethod} onChange={set('paymentMethod')} className={FIELD}>
              {!v.paymentMethod && <option value="">Not set</option>}
              {METHODS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="block">Bank account
            <select value={v.bankId} onChange={set('bankId')} disabled={verified || banks.isLoading} className={FIELD}>
              <option value="">None</option>
              {(banks.data?.data ?? []).map((b) => <option key={b.id} value={b.id}>{b.bankName}{b.accountNumber ? ` - ${b.accountNumber}` : ''}</option>)}
            </select>
          </label>
          <label className="block">Receipt number
            <input value={v.receiptNumber} onChange={set('receiptNumber')} disabled={verified} className={FIELD} />
          </label>
          <label className="block">Notes
            <textarea rows={3} value={v.notes} onChange={set('notes')} className={FIELD} />
          </label>
          {save.isError && <p role="alert" className="text-[#8c1f1f]">{apiErrorMessage(save.error, 'Could not save the payment.')}</p>}
        </div>
      </ModalBody>
      <ModalFooter>
        <Button variant="secondary" size="sm" onClick={onClose} disabled={save.isPending}>Cancel</Button>
        <Button variant="primary" size="sm" loading={save.isPending} onClick={() => save.mutate()}
          disabled={!amountOk || !v.paidDate || (!rejected && Object.keys(changes).length === 0)}>
          {rejected ? 'Save and resubmit' : 'Save changes'}
        </Button>
      </ModalFooter>
    </BaseModal>
  )
}
