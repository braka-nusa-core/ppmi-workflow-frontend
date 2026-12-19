'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus, Upload, Trash2, Download } from 'lucide-react'
import { fetchOutgoingPaymentDetail, createOutgoingInstallment, deleteOutgoingInstallment } from '@/lib/api/outgoingPayment'
import { Button } from '@/components/ui/Button'
import { PageHeader } from '@/components/layout/PageHeader'
import { LoadingSkeleton } from '@/components/feedback/LoadingSkeleton'
import { ErrorState } from '@/components/feedback/ErrorState'
import { formatCurrency, formatDate } from '@/lib/format'
import { useToast } from '@/context/ToastContext'
import { ROUTES } from '@/config/routes'
import type { OutgoingPaymentItem, OutgoingInstallmentItem } from '@/types/outgoingPayment'

interface OutgoingPaymentDetailClientProps {
  id: string
}

export function OutgoingPaymentDetailClient({ id }: OutgoingPaymentDetailClientProps) {
  const router = useRouter()
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const [showInstallmentForm, setShowInstallmentForm] = useState(false)

  const { data: payment, isLoading, isError, refetch } = useQuery({
    queryKey: ['outgoing-payment-detail', id],
    queryFn: () => fetchOutgoingPaymentDetail('', id),
  })

  const deleteMutation = useMutation({
    mutationFn: (installmentId: string) => deleteOutgoingInstallment(installmentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['outgoing-payment-detail', id] })
      success('Deleted', 'Installment removed successfully.')
    },
    onError: () => {
      toastError('Delete failed', 'Could not delete the installment.')
    },
  })

  const handleDeleteInstallment = (installment: OutgoingInstallmentItem) => {
    if (window.confirm(`Delete installment of ${formatCurrency(parseFloat(installment.amount))}?`)) {
      deleteMutation.mutate(installment.id)
    }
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
  const remainingAmount = totalAmount - paidAmount
  const currency = (payment.currency || 'IDR') as 'IDR' | 'USD'

  return (
    <>
      <PageHeader
        title={`Outgoing Payment`}
        description="Payment to insurance company participant"
        breadcrumbs={[
          { label: 'Outgoing Payment', href: ROUTES.outgoingPayment.list },
          { label: payment.id },
        ]}
        actions={
          <Button variant="ghost" size="sm" onClick={() => router.push(ROUTES.outgoingPayment.list)}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back
          </Button>
        }
      />

      <div className="page-container">
        <div className="space-y-6 max-w-4xl">
          {/* Payment summary */}
          <div className="card">
            <div className="card-header">
              <h3 className="text-base font-semibold">Payment Information</h3>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-2 gap-6">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Participant ID</p>
                  <p className="text-sm">{payment.participantId}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Status</p>
                  <p className="text-sm font-medium">{payment.status}</p>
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
              <h3 className="text-base font-semibold">Installments</h3>
              <Button size="sm" onClick={() => setShowInstallmentForm(!showInstallmentForm)}>
                <Plus className="w-4 h-4 mr-2" />
                Add Installment
              </Button>
            </div>
            <div className="card-body">
              {showInstallmentForm && (
                <InstallmentForm
                  paymentId={id}
                  maxAmount={remainingAmount}
                  currency={currency}
                  onSuccess={() => {
                    setShowInstallmentForm(false)
                    refetch()
                  }}
                  onCancel={() => setShowInstallmentForm(false)}
                />
              )}

              {payment.installments.length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No installments recorded yet</p>
              ) : (
                <div className="space-y-3">
                  {payment.installments.map((installment) => (
                    <div key={installment.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <div className="flex items-center gap-4">
                          <div>
                            <p className="font-semibold">{formatCurrency(parseFloat(installment.amount), currency)}</p>
                            <p className="text-sm text-muted-foreground">{formatDate(installment.paymentDate)}</p>
                          </div>
                          {installment.notes && (
                            <p className="text-sm text-muted-foreground">— {installment.notes}</p>
                          )}
                        </div>
                        {installment.amountInWords && (
                          <p className="text-xs italic text-muted-foreground mt-1">{installment.amountInWords}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        {installment.proofUrl ? (
                          <Button variant="ghost" size="sm">
                            <Download className="w-4 h-4" />
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm">
                            <Upload className="w-4 h-4" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleDeleteInstallment(installment)}
                          disabled={deleteMutation.isPending}
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

function InstallmentForm({
  paymentId,
  maxAmount,
  currency,
  onSuccess,
  onCancel,
}: {
  paymentId: string
  maxAmount: number
  currency: 'IDR' | 'USD'
  onSuccess: () => void
  onCancel: () => void
}) {
  const queryClient = useQueryClient()
  const { success, error: toastError } = useToast()
  const [amount, setAmount] = useState<number>(0)
  const [paymentDate, setPaymentDate] = useState<string>(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState<string>('')

  const createMutation = useMutation({
    mutationFn: () => createOutgoingInstallment(paymentId, { amount, paymentDate, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['outgoing-payment-detail', paymentId] })
      success('Installment Added', 'The installment has been recorded.')
      onSuccess()
    },
    onError: () => {
      toastError('Save failed', 'Could not add the installment.')
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (amount <= 0) {
      toastError('Invalid amount', 'Amount must be greater than zero.')
      return
    }
    if (amount > maxAmount) {
      toastError('Amount exceeds remaining', `Maximum amount is ${formatCurrency(maxAmount, currency)}.`)
      return
    }
    createMutation.mutate()
  }

  return (
    <form onSubmit={handleSubmit} className="p-4 bg-muted/30 rounded-lg mb-4 space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="text-sm font-medium">Amount</label>
          <input
            type="number"
            min="0"
            step="0.01"
            max={maxAmount}
            value={amount}
            onChange={(e) => setAmount(parseFloat(e.target.value) || 0)}
            className="w-full p-2 border rounded-md mt-1"
            placeholder="0.00"
            required
          />
        </div>
        <div>
          <label className="text-sm font-medium">Payment Date</label>
          <input
            type="date"
            value={paymentDate}
            onChange={(e) => setPaymentDate(e.target.value)}
            className="w-full p-2 border rounded-md mt-1"
            required
          />
        </div>
        <div>
          <label className="text-sm font-medium">Notes</label>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full p-2 border rounded-md mt-1"
            placeholder="Optional notes"
          />
        </div>
      </div>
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
