'use client'

import { ArrowLeft, Pencil, Download, XCircle } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { cn }        from '@/lib/utils'
import { Button }    from '@/components/ui/Button'
import { InvoiceStatusBadge } from './InvoiceStatusBadge'
import type { InvoiceDetail } from '@/types/invoice'

interface InvoiceDetailHeaderProps {
  invoice:        InvoiceDetail
  canEdit:        boolean
  onDownload?:    () => void
}

export function InvoiceDetailHeader({
  invoice,
  canEdit,
  onDownload,
}: InvoiceDetailHeaderProps) {
  const router = useRouter()

  // Invoice created as UNPAID, no DRAFT status in backend
  // Edit is blocked when payments exist (backend enforces)
  const showEdit    = canEdit && !(Number(invoice.paymentSummary?.paidAmount) > 0)

  return (
    <div
      className="sticky top-[56px] z-30 bg-white"
      style={{ borderBottom: '1px solid #d5e3ef', boxShadow: '0 1px 4px rgba(7,25,52,0.06)' }}
    >
      {/* Top row */}
      <div className="flex items-center justify-between px-7 py-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push('/dashboard/invoice')}
            className={cn(
              'flex items-center justify-center w-7 h-7 rounded-md flex-shrink-0',
              'text-[#7a8fa3] hover:text-[#18273a] hover:bg-[#f0f4f7]',
              'transition-colors duration-100'
            )}
          >
            <ArrowLeft size={15} />
          </button>

          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-[17px] font-semibold text-[#18273a] tracking-tight font-mono">
              {invoice.invoiceNumber}
            </h1>
            <InvoiceStatusBadge status={invoice.status} />
            {invoice.requestInvoiceNumber && (
              <span className="text-xs text-[#7a8fa3]">
                RFI: {invoice.requestInvoiceNumber}
              </span>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2">
          {showEdit && (
            <Button
              variant="secondary"
              size="sm"
              icon={<Pencil size={12} />}
              onClick={() => router.push(`/dashboard/invoice/${invoice.id}/edit`)}
            >
              Edit
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            icon={<Download size={12} />}
            onClick={onDownload}
          >
            Print / Save PDF
          </Button>
        </div>
      </div>
    </div>
  )
}
