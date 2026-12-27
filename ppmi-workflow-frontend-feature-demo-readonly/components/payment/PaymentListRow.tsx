import { Clock, Receipt, Building2, AlertCircle } from 'lucide-react'
import type { PaymentListItem, PaymentStatus } from '@/types/payment'

interface ColumnProps {
  payment: PaymentListItem
}

function StatusBadge({ status }: { status: PaymentStatus }) {
  const styles = {
    UNPAID:  'bg-[#fff5f5] text-[#8c1f1f] border-[#edf1f5]',
    PARTIAL: 'bg-[#fffbe6] text-[#714718] border-[#edf1f5]',
    PAID:    'bg-[#f0fdf4] text-[#1a5c38] border-[#edf1f5]',
    OVERDUE: 'bg-[#fff5f5] text-[#8c1f1f] border-[#edf1f5]',
    REFUNDED: 'bg-[#f1f3f5] text-[#4a5a6a] border-[#edf1f5]',
  }[status]

  const labels = {
    UNPAID:  'Unpaid',
    PARTIAL: 'Partial',
    PAID:    'Paid',
    OVERDUE: 'Overdue',
    REFUNDED: 'Refunded',
  }[status]

  const icon = {
    UNPAID:  <Receipt size={10} />,
    PARTIAL: <Clock size={10} />,
    PAID:    <Building2 size={10} />,
    OVERDUE: <AlertCircle size={10} />,
    REFUNDED: <Receipt size={10} />,
  }[status]

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${styles}`}>
      {icon}
      {labels}
    </span>
  )
}

function DetailCell({ label, value, mono }: { label: string; value?: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">{label}</span>
      <span className={`text-[12px] ${mono ? 'font-mono text-[#18273a]' : 'text-[#18273a]'}`}>{value ?? '—'}</span>
    </div>
  )
}

export function PaymentListRow({ payment }: { payment: PaymentListItem }) {
  return (
    <div className="grid grid-cols-12 gap-4 px-4 py-3 hover:bg-[#f7f9fb] transition-colors">
      <div className="col-span-2">
        <DetailCell label="Payment No." value={payment.docNumber} mono />
      </div>
      <div className="col-span-2">
        <DetailCell label="Invoice" value={payment.invoiceNumber} />
      </div>
      <div className="col-span-2">
        <DetailCell label="Date" value={payment.createdAt} />
      </div>
      <div className="col-span-2">
        <DetailCell
          label="Amount"
          value={`${payment.currency} ${payment.paidAmount.toLocaleString()}`}
          mono
        />
      </div>
      <div className="col-span-2">
        <DetailCell label="Status" value={<StatusBadge status={payment.paymentStatus} />} />
      </div>
      <div className="col-span-2 flex items-center">
        <span className="text-[12px] text-[#7a8fa3]">Balance: {payment.currency} {payment.remainingAmount.toLocaleString()}</span>
      </div>
    </div>
  )
}
