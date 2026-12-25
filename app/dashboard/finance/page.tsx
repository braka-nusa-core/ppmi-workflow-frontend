// FILE: app/dashboard/finance/page.tsx
import type { Metadata } from 'next'
import { FinanceMonitorClient } from '@/components/finance-monitor/FinanceMonitorClient'

export const metadata: Metadata = { title: 'Finance' }

export default function FinancePage() {
  // NEXT_PUBLIC_DEMO_MODE=true → read-only demo Payment Monitor. The inline
  // comparison + require lets the bundler drop the demo module when the flag is off.
  if (process.env.NEXT_PUBLIC_DEMO_MODE === 'true') {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { DemoFinanceMonitorPage } = require('@/components/demo/pages/DemoFinanceMonitorPage') as typeof import('@/components/demo/pages/DemoFinanceMonitorPage')
    return <DemoFinanceMonitorPage />
  }

  return <FinanceMonitorClient />
}
