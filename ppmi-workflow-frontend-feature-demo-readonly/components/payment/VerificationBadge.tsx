import type { PaymentVerificationStatus } from '@/types/payment'

const CFG: Record<string, { label: string; cls: string }> = {
  PENDING:  { label: 'Pending verification', cls: 'bg-[#fdf7ed] text-[#7a5000] border-[#f0cd7a]' },
  VERIFIED: { label: 'Verified',             cls: 'bg-[#eaf6f0] text-[#1a5c38] border-[#96d6b4]' },
  REJECTED: { label: 'Rejected',             cls: 'bg-[#fdecea] text-[#8c1f1f] border-[#f0a0a0]' },
}

/** Backend PaymentVerificationStatus: PENDING → VERIFIED | REJECTED (legacy demo values show as pending). */
export function VerificationBadge({ status }: { status: PaymentVerificationStatus | string }) {
  const c = CFG[status] ?? CFG.PENDING
  return <span className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border ${c.cls}`}>{c.label}</span>
}
