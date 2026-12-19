'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Edit2, Trash2, Upload, RefreshCw } from 'lucide-react'
import { fetchPaymentDetail, updatePayment, uploadPaymentProof, refundPayment, deletePayment } from '@/lib/api/payment'
import { Button } from '@/components/ui/Button'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { useToast } from '@/context/ToastContext'
import { formatCurrency, formatDate } from '@/lib/format'

interface Props { id: string }

export function PaymentDetailClient({ id }: Props) {
  const router = useRouter()
  const qc = useQueryClient()
  const { success, error: toastError } = useToast()
  const [proofFile, setProofFile] = useState<File | null>(null)

  const { data: payment, isLoading, isError, refetch } = useQuery({
    queryKey: ['payment-detail', id],
    queryFn: () => fetchPaymentDetail(id),
  })

  const updateMutation = useMutation({
    mutationFn: (payload: Parameters<typeof updatePayment>[1]) => updatePayment(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payment-detail', id] })
      qc.invalidateQueries({ queryKey: ['payment-list'] })
      success('Payment Updated', 'Payment details have been updated.')
    },
    onError: () => toastError('Update Failed', 'Could not update payment.'),
  })

  const proofMutation = useMutation({
    mutationFn: (file: File) => uploadPaymentProof(id, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payment-detail', id] })
      success('Proof Uploaded', 'Payment proof has been uploaded.')
      setProofFile(null)
    },
    onError: () => toastError('Upload Failed', 'Could not upload proof.'),
  })

  const refundMutation = useMutation({
    mutationFn: () => refundPayment(id, 'Refunded via dashboard'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payment-detail', id] })
      qc.invalidateQueries({ queryKey: ['payment-list'] })
      qc.invalidateQueries({ queryKey: ['invoice-detail'] })
      success('Payment Refunded', 'Payment has been marked as refunded.')
    },
    onError: () => toastError('Refund Failed', 'Could not refund payment.'),
  })

  const deleteMutation = useMutation({
    mutationFn: () => deletePayment(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['payment-list'] })
      qc.invalidateQueries({ queryKey: ['invoice-detail'] })
      success('Payment Deleted', 'Payment has been removed.')
      router.push('/dashboard/payment')
    },
    onError: () => toastError('Delete Failed', 'Could not delete payment.'),
  })

  if (isLoading) return <div className="flex items-center justify-center h-64"><LoadingSkeleton /></div>
  if (isError || !payment) return <ErrorState message="Failed to load payment" onRetry={() => refetch()} />

  return (
    <div className="flex flex-col min-h-full">
      <div className="flex items-center gap-3 px-7 py-4 border-b border-[#d5e3ef]">
        <Button variant="secondary" size="sm" icon={<ArrowLeft size={13} />} onClick={() => router.back()}>
          Back
        </Button>
        <h1 className="text-[16px] font-semibold text-[#18273a]">Payment {payment.docNumber}</h1>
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
                    <a href={`/dashboard/invoice/${payment.invoiceId}`} className="hover:underline">{payment.invoiceNumber}</a>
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
                  <dd className="text-[13px] text-[#18273a] mt-1">{payment.lastPaymentMethod ?? '—'}</dd>
                </div>
                <div>
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">Status</dt>
                  <dd className="mt-1">
                    <span className={`inline-flex items-center px-2 py-1 rounded text-[11px] font-semibold ${
                      payment.paymentStatus === 'PAID' ? 'bg-[#f0fdf4] text-[#1a5c38]' :
                      payment.paymentStatus === 'PARTIAL' ? 'bg-[#fffbe6] text-[#714718]' :
                      'bg-[#fff5f5] text-[#8c1f1f]'
                    }`}>
                      {payment.paymentStatus}
                    </span>
                  </dd>
                </div>
              </dl>
            </div>
          </section>

          {/* Actions */}
          <section className="card mb-4">
            <div className="card-header">
              <h3 className="text-[13px] font-semibold text-[#18273a]">Actions</h3>
            </div>
            <div className="card-body">
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" size="sm" icon={<Edit2 size={13} />} loading={updateMutation.isPending} onClick={() => {}}>
                  Edit
                </Button>
                <Button variant="secondary" size="sm" icon={<Upload size={13} />} onClick={() => document.getElementById('proof-input')?.click()}>
                  Upload Proof
                </Button>
                <input
                  id="proof-input"
                  type="file"
                  accept="application/pdf,image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    if (file) proofMutation.mutate(file)
                  }}
                />
                <Button variant="secondary" size="sm" icon={<RefreshCw size={13} />} onClick={() => refundMutation.mutate()}>
                  Refund
                </Button>
                <Button variant="ghost" size="sm" icon={<Trash2 size={13} />} onClick={() => deleteMutation.mutate()}>
                  Delete
                </Button>
              </div>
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
                <div className="flex flex-col items-center justify-center py-8 border-2 border-dashed border-[#d5e3ef] rounded-lg">
                  <Upload size={24} className="text-[#7a8fa3] mb-2" />
                  <p className="text-[12px] text-[#7a8fa3]">Drop proof file here or click Upload Proof</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}
