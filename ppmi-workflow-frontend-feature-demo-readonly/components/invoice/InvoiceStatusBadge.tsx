import { cn } from '@/lib/utils'
import type { InvoiceStatus } from '@/types/invoice'

// ─── Invoice Status ──────────────────────────────────────────────
// Backend InvoiceStatus: INVOICE_ISSUED | UNPAID | PARTIALLY_PAID | PAID
const INVOICE_STATUS_CONFIG: Record<InvoiceStatus, {
  label:  string
  bg:     string
  text:   string
  border: string
  dot:    string
}> = {
  INVOICE_ISSUED:  { label: 'Issued',  bg: '#e8f3fb', text: '#123d6b', border: '#93c4e5', dot: '#123d6b' },
  UNPAID:          { label: 'Unpaid',  bg: '#fdf7ed', text: '#7a5000', border: '#f0cd7a', dot: '#e0a020' },
  PARTIALLY_PAID:  { label: 'Partial', bg: '#fdf2e8', text: '#7a3800', border: '#f0b87a', dot: '#d46e20' },
  PAID:            { label: 'Paid',    bg: '#eaf6f0', text: '#1a5c38', border: '#96d6b4', dot: '#1a5c38' },
}

interface InvoiceStatusBadgeProps {
  status:     InvoiceStatus
  dot?:       boolean
  className?: string
}

export function InvoiceStatusBadge({ status, dot = true, className }: InvoiceStatusBadgeProps) {
  const cfg = INVOICE_STATUS_CONFIG[status]
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border', className)}
      style={{ background: cfg.bg, color: cfg.text, borderColor: cfg.border }}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.dot }} />}
      {cfg.label}
    </span>
  )
}
