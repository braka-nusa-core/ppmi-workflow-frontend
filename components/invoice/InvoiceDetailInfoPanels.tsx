import {
  Receipt,
  Building2,
  CreditCard,
  Landmark,
  StickyNote,
  FileText,
  Archive,
} from 'lucide-react'
import Link            from 'next/link'
import { cn }          from '@/lib/utils'
import { formatCurrency, formatDate } from '@/lib/format'
import type { InvoiceDetail } from '@/types/invoice'

// ─── Shared ──────────────────────────────────────────────────────
function FieldRow({
  label,
  value,
  mono,
  emphasis,
  colSpan,
}: {
  label:     string
  value:     React.ReactNode
  mono?:     boolean
  emphasis?: 'strong' | 'muted' | 'positive' | 'danger'
  colSpan?:  boolean
}) {
  const cls = {
    strong:  'text-[#18273a] font-semibold',
    muted:   'text-[#7a8fa3]',
    positive:'text-[#1a5c38] font-semibold',
    danger:  'text-[#8c1f1f] font-semibold',
    default: 'text-[#18273a]',
  }[emphasis ?? 'default']

  return (
    <div className={cn('flex flex-col gap-0.5', colSpan && 'col-span-2')}>
      <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3]">{label}</dt>
      <dd className={cn('text-[13px] leading-snug', cls, mono && 'font-mono tracking-tight')}>
        {value ?? <span className="text-[#b5cede]">—</span>}
      </dd>
    </div>
  )
}

function DetailSection({
  icon: Icon, title, children, id,
}: {
  icon: React.ElementType; title: string; children: React.ReactNode; id?: string
}) {
  return (
    <section id={id} className="card">
      <div className="card-header">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-6 h-6 rounded-md bg-[#e8f3fb]">
            <Icon size={12} className="text-[#123d6b]" strokeWidth={1.8} />
          </div>
          <h3 className="text-[13px] font-semibold text-[#18273a]">{title}</h3>
        </div>
      </div>
      <div className="card-body">{children}</div>
    </section>
  )
}

// ─── Invoice Information ─────────────────────────────────────────
export function InvoiceInfoPanel({ inv }: { inv: InvoiceDetail }) {
  return (
    <DetailSection icon={Receipt} title="Invoice Information" id="invoice-info">
      <dl className="grid grid-cols-2 gap-x-8 gap-y-5">
        <FieldRow label="Invoice Number" value={inv.invoiceNumber} mono emphasis="strong" />
        <FieldRow label="Currency"       value={inv.currency} />
        <FieldRow label="Issue Date"     value={formatDate(inv.issueDate)} />
        <FieldRow label="Due Date"       value={formatDate(inv.dueDate)} />
        <FieldRow label="Payment Terms"  value={`${inv.paymentTermDays ?? 14} days`} />
      </dl>
    </DetailSection>
  )
}

// ─── Billing Information ─────────────────────────────────────────
export function BillingInfoPanel({ inv }: { inv: InvoiceDetail }) {
  return (
    <DetailSection icon={Building2} title="Billing Information" id="billing-info">
      <dl className="grid grid-cols-2 gap-x-8 gap-y-5">
        <FieldRow label="Bill To Name"    value={inv.billToName}    emphasis="strong" colSpan />
        {inv.billToAddress && (
          <FieldRow label="Bill To Address" value={inv.billToAddress} colSpan />
        )}
        {inv.coverName && (
          <FieldRow label="Cover Name"      value={inv.coverName} />
        )}
        {inv.insuranceTypeLabel && (
          <FieldRow label="Insurance Type"  value={inv.insuranceTypeLabel} />
        )}
      </dl>
    </DetailSection>
  )
}

// ─── Line Items ──────────────────────────────────────────────────
export function LineItemsPanel({ inv }: { inv: InvoiceDetail }) {
  if (!inv.items || inv.items.length === 0) return null

  return (
    <DetailSection icon={FileText} title="Line Items" id="line-items">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-[12px]">
          <thead>
            <tr className="border-b border-[#d5e3ef]">
              <th className="py-2 font-semibold text-[#7a8fa3]">Description</th>
              <th className="py-2 font-semibold text-[#7a8fa3]">Policy</th>
              <th className="py-2 font-semibold text-[#7a8fa3]">Sum Insured</th>
              <th className="py-2 font-semibold text-[#7a8fa3] text-right">Rate (%)</th>
              <th className="py-2 font-semibold text-[#7a8fa3] text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf1f5]">
            {inv.items.map((item, idx) => (
              <tr key={idx}>
                <td className="py-2.5 text-[#18273a]">{item.description}</td>
                <td className="py-2.5 text-[#7a8fa3]">{item.policyNumber ?? '—'}</td>
                <td className="py-2.5 text-[#7a8fa3]">{item.sumInsured ?? '—'}</td>
                <td className="py-2.5 text-right text-[#7a8fa3]">{item.rate ?? '—'}</td>
                <td className="py-2.5 text-right text-[#18273a]">{item.total ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DetailSection>
  )
}

// ─── Payment Summary ─────────────────────────────────────────────
export function PaymentSummaryPanel({ inv }: { inv: InvoiceDetail }) {
  // Use backend-calculated values directly
  const grandTotal = parseFloat(inv.grandTotal ?? '0')
  const paidAmount = parseFloat(inv.paymentSummary?.paidAmount ?? '0')
  const balanceDue = parseFloat(inv.balanceDue ?? '0')

  return (
    <DetailSection icon={CreditCard} title="Payment Summary" id="payment-summary">
      {/* Amount breakdown */}
      <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
        <FieldRow label="Invoice Total"    value={formatCurrency(parseFloat(inv.grandTotal ?? '0'), inv.currency)}    mono emphasis="strong" />
        {paidAmount > 0 && (
          <FieldRow label="Amount Paid"      value={formatCurrency(paidAmount, inv.currency)}    mono emphasis="positive" />
        )}
        <FieldRow
          label="Balance Due"
          value={formatCurrency(parseFloat(inv.balanceDue ?? '0'), inv.currency)}
          mono
          emphasis={balanceDue > 0 ? 'strong' : 'positive'}
        />
      </dl>

      {/* Amount in words */}
      {inv.amountInWords && (
        <div className="mt-4 pt-3 border-t border-[#edf1f5]">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-[#7a8fa3] mb-1">
            Amount in Words
          </dt>
          <dd className="text-[12px] text-[#18273a] leading-relaxed bg-[#f7f9fb] border border-[#edf1f5] rounded-md px-3 py-2">
            {inv.amountInWords}
          </dd>
        </div>
      )}
    </DetailSection>
  )
}

// ─── Bank Information ────────────────────────────────────────────
export function BankInfoPanel({ inv }: { inv: InvoiceDetail }) {
  if (!inv.bankId && !inv.bankName) return null

  return (
    <DetailSection icon={Landmark} title="Bank Information" id="bank-info">
      <dl className="grid grid-cols-2 gap-x-8 gap-y-4">
        {inv.bankName && (
          <FieldRow label="Bank Name" value={inv.bankName} emphasis="strong" colSpan />
        )}
        {inv.bankAccountNumber && (
          <FieldRow label="Account Number" value={inv.bankAccountNumber} mono />
        )}
        {inv.bankAccountName && (
          <FieldRow label="Account Name" value={inv.bankAccountName} />
        )}
        {inv.paymentDetail && (
          <FieldRow label="Payment Detail" value={inv.paymentDetail} colSpan />
        )}
      </dl>
    </DetailSection>
  )
}

// ─── Notes ───────────────────────────────────────────────────────
export function InvoiceNotesPanel({ inv }: { inv: InvoiceDetail }) {
  if (!inv.notes) return null

  return (
    <DetailSection icon={StickyNote} title="Notes" id="notes">
      <p className="text-[13px] text-[#18273a] leading-relaxed whitespace-pre-wrap bg-[#f7f9fb] border border-[#edf1f5] rounded-md px-3 py-3">
        {inv.notes}
      </p>
    </DetailSection>
  )
}

// ─── Documents/Attachments ───────────────────────────────────────
export function InvoiceDocumentsPanel({ inv }: { inv: InvoiceDetail }) {
  if (!inv.documents || inv.documents.length === 0) return null

  return (
    <DetailSection icon={Archive} title="Documents" id="documents">
      <div className="space-y-2">
        {inv.documents.map((doc) => (
          <div key={doc.id} className="flex items-center gap-3 px-3 py-2 rounded-md border border-[#d5e3ef] hover:border-[#93c4e5] hover:bg-[#f7f9fb] transition-colors duration-100">
            <div className="flex items-center justify-center w-7 h-7 rounded-md bg-[#e8f3fb] flex-shrink-0">
              <FileText size={12} className="text-[#123d6b]" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-medium text-[#18273a] truncate">{doc.fileName ?? doc.documentType}</p>
            </div>
          </div>
        ))}
      </div>
    </DetailSection>
  )
}
