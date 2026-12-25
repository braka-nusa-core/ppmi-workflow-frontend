import type { Metadata } from 'next'
import { PaymentApprovalsClient } from '@/components/payment/PaymentApprovalsClient'

export const metadata: Metadata = { title: 'Payment Approvals | PPMI Flow' }

export default function PaymentApprovalsPage() {
  return (
    <div className="page-container">
      <PaymentApprovalsClient />
    </div>
  )
}
