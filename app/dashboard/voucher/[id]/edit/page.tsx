import type { Metadata }      from 'next'
import { VoucherFormClient } from '@/components/voucher/VoucherFormClient'

interface Props { params: { id: string } }

export const metadata: Metadata = { title: 'Edit Voucher | PPMI Flow' }

export default function VoucherEditPage({ params }: Props) {
  // VoucherFormClient self-fetches, enforces the DRAFT/REJECTED
  // edit guard, and handles its own loading/error states.
  return <VoucherFormClient id={params.id} />
}