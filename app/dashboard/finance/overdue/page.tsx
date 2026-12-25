// FILE: app/dashboard/finance/overdue/page.tsx
import type { Metadata } from 'next'
import { OverduePaymentsClient } from '@/components/finance-monitor/OverduePaymentsClient'

export const metadata: Metadata = { title: 'Overdue Payments | PPMI Flow' }

export default function OverduePage() {
  // NEXT_PUBLIC_DEMO_MODE=true → read-only demo queue showing ONLY overdue payments.
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DemoPaymentQueuePage } = require('@/components/demo/pages/DemoPaymentQueuePage') as typeof import('@/components/demo/pages/DemoPaymentQueuePage')
    return <DemoPaymentQueuePage mode="overdue" />
  }

  return <OverduePaymentsClient />
}
