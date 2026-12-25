import type { Metadata } from 'next'
import { Suspense }      from 'react'
import { VoucherFormClient } from '@/components/voucher/VoucherFormClient'

export const metadata: Metadata = { title: 'New Voucher | PPMI Flow' }

export default function NewVoucherPage() {
  return (
    <Suspense>
      <VoucherFormClient />
    </Suspense>
  )
}
