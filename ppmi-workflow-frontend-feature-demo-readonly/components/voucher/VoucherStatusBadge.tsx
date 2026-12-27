import { cn } from '@/lib/utils'
import { VOUCHER_TYPE_LABELS, type VoucherStatus, type VoucherType } from '@/types/voucher'

// Backend VoucherStatus: DRAFT → WAITING_APPROVAL → APPROVED | REJECTED (a rejected voucher can be edited and submitted again).
const STATUS_CFG: Record<VoucherStatus, { label: string; bg: string; text: string; border: string; dot: string }> = {
  DRAFT:            { label: 'Draft',            bg: '#f0f4f7', text: '#3a5068', border: '#b5cede', dot: '#7a8fa3' },
  WAITING_APPROVAL: { label: 'Waiting approval', bg: '#fdf7ed', text: '#7a5000', border: '#f0cd7a', dot: '#e0a020' },
  APPROVED:         { label: 'Approved',         bg: '#eaf6f0', text: '#1a5c38', border: '#96d6b4', dot: '#1a5c38' },
  REJECTED:         { label: 'Rejected',         bg: '#fdecea', text: '#8c1f1f', border: '#f0a0a0', dot: '#8c1f1f' },
}

export function VoucherStatusBadge({ status, dot = true, className }: { status: VoucherStatus; dot?: boolean; className?: string }) {
  const cfg = STATUS_CFG[status] ?? STATUS_CFG.DRAFT
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border', className)}
      style={{ background: cfg.bg, color: cfg.text, borderColor: cfg.border }}>
      {dot && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.dot }} />}
      {cfg.label}
    </span>
  )
}

export function VoucherTypeBadge({ type, className }: { type: VoucherType; className?: string }) {
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide border', className)}
      style={{ background: '#f0f4f7', color: '#3a5068', borderColor: '#b5cede' }}>
      {VOUCHER_TYPE_LABELS[type] ?? type}
    </span>
  )
}
