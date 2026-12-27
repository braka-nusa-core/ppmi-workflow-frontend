import { cn } from '@/lib/utils'
import type { ShipmentStatus } from '@/types/shipment'

const CFG: Record<ShipmentStatus, { label: string; bg: string; text: string; border: string; dot: string }> = {
  SHIPPED:   { label: 'Shipped',   bg: '#e8f3fb', text: '#123d6b', border: '#93c4e5', dot: '#123d6b' },
  DELIVERED: { label: 'Delivered', bg: '#fdf7ed', text: '#7a5000', border: '#f0cd7a', dot: '#e0a020' },
  COMPLETED: { label: 'Completed', bg: '#eaf6f0', text: '#1a5c38', border: '#96d6b4', dot: '#1a5c38' },
}

export function ShipmentStatusBadge({ status, className }: { status: ShipmentStatus; className?: string }) {
  const cfg = CFG[status]
  return (
    <span
      className={cn('inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-medium border', className)}
      style={{ background: cfg.bg, color: cfg.text, borderColor: cfg.border }}
    >
      <span className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: cfg.dot }} />
      {cfg.label}
    </span>
  )
}
