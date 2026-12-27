import type { Metadata } from 'next'
import { Suspense } from 'react'
import { OutgoingPaymentListClient } from '@/components/outgoing-payment/OutgoingPaymentListClient'

export const metadata: Metadata = { title: 'Outgoing Payment | PPMI Flow' }

export default function OutgoingPaymentPage() {
  return (
    <Suspense>
      <OutgoingPaymentListClient />
    </Suspense>
  )
}
