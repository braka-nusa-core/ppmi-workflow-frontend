// components/invoice/InvoicePreviewPanel.tsx
// Live preview panel for invoice create/edit

'use client'

import type { CreateInvoiceFormData } from '@/lib/validations/invoice'
import type { InvoicePreview } from '@/types/invoice'
import { useInvoiceBanks } from './useInvoiceBanks'

interface Props {
  formValues: Partial<CreateInvoiceFormData>
  preview: InvoicePreview | null
}

export function InvoicePreviewPanel({ preview, formValues }: Props) {
  const bank = useInvoiceBanks().data?.find((b) => b.id === formValues?.bankId)
  const money = (value: string | number | null) => formatMoney(value, formValues?.currency)

  if (!preview) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-gray-500">Enter line items to see preview</p>
      </div>
    )
  }

  const hasItems = preview.items?.length > 0

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900">Invoice Preview</h2>
      </div>

      {/* Document */}
      <div className="border rounded-lg bg-white p-5 text-sm">
        {/* Title */}
        <div className="text-center mb-6">
          <h1 className="text-2xl font-bold text-gray-900">INVOICE</h1>
          <p className="text-xs text-gray-500 mt-1">
            {preview.items.length} item{preview.items.length !== 1 ? 's' : ''}
          </p>
        </div>

        {/* Bill To */}
        {formValues?.billToName && (
          <div className="mb-4">
            <p className="text-xs text-gray-500">Bill To</p>
            <p className="font-medium text-gray-900">{formValues.billToName}</p>
            {formValues.billToAddress && <p className="text-gray-600 text-xs">{formValues.billToAddress}</p>}
          </div>
        )}

        {/* Info Grid */}
        <div className="grid grid-cols-2 gap-4 mb-6 text-xs">
          <div>
            <p className="text-gray-500">Invoice Number</p>
            <p className="font-medium">{formValues?.invoiceNumber || '—'}</p>
          </div>
          <div>
            <p className="text-gray-500">Issue Date</p>
            <p className="font-medium">
              {formValues?.issueDate ? new Date(formValues.issueDate).toLocaleDateString() : '—'}
            </p>
          </div>
          <div>
            <p className="text-gray-500">Due Date</p>
            <p className="font-medium">
              {formValues?.dueDate ? new Date(formValues.dueDate).toLocaleDateString() : '—'}
            </p>
          </div>
          <div>
            <p className="text-gray-500">Currency</p>
            <p className="font-medium">{formValues?.currency || 'IDR'}</p>
          </div>
        </div>

        {/* Items */}
        {hasItems && (
          <div className="border-t border-gray-200 my-4">
            <div className="grid grid-cols-4 gap-2 text-xs text-gray-500 mb-2">
              <div className="col-span-2">Description</div>
              <div className="text-right">Sum Insured</div>
              <div className="text-right">Total</div>
            </div>
            {preview.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-4 gap-2 text-sm mb-2">
                <div className="col-span-2 text-gray-900">
                  <p>{item.description}</p>
                  {item.policyNumber && <p className="text-xs text-gray-500">{item.policyNumber}</p>}
                </div>
                <div className="text-right text-gray-700">{item.sumInsured ?? '—'}</div>
                <div className="text-right font-medium text-gray-900">
                  {item.total ? money(item.total) : '—'}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Totals */}
        <div className="border-t border-gray-200 pt-4 space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-600">Gross Premium</span>
            <span className="font-medium">{preview.grossPremium ? money(preview.grossPremium) : '—'}</span>
          </div>
          {preview.discount && parseFloat(preview.discount) > 0 && (
            <div className="flex justify-between text-red-600">
              <span>Discount</span>
              <span>-{money(preview.discount)}</span>
            </div>
          )}
          {preview.stampDutyPolicyCost && parseFloat(preview.stampDutyPolicyCost) > 0 && (
            <div className="flex justify-between">
              <span>Stamp Duty</span>
              <span>{money(preview.stampDutyPolicyCost)}</span>
            </div>
          )}
          <div className="flex justify-between text-lg font-bold text-gray-900 pt-2">
            <span>Total</span>
            <span>{preview.balanceDue ? money(preview.balanceDue) : '—'}</span>
          </div>
          {preview.amountInWords && (
            <div className="text-xs text-gray-500 italic pt-1">
              ({preview.amountInWords})
            </div>
          )}
        </div>

        {bank && (
          <div className="mt-6 p-3 bg-gray-50 rounded text-xs">
            <p className="font-medium text-gray-700 mb-1">Bank Account</p>
            <p>{bank.bankName}{bank.branch ? `, ${bank.branch}` : ''}</p>
            <p>{bank.accountNumber} {bank.accountName && `a.n. ${bank.accountName}`}</p>
          </div>
        )}

        {/* Payment Info */}
        {formValues?.paymentDetail && (
          <div className="mt-6 p-3 bg-gray-50 rounded text-xs">
            <p className="font-medium text-gray-700 mb-1">Payment Details</p>
            <p>{formValues.paymentDetail}</p>
            {formValues?.paymentTermDays && (
              <p className="mt-1">Payment due within {formValues.paymentTermDays} days</p>
            )}
          </div>
        )}
      </div>

      {/* Preview Note */}
      <p className="text-xs text-gray-400 text-center">
        This is a preview. Invoice will be created as UNPAID status.
      </p>
    </div>
  )
}

function formatMoney(value: string | number | null, currency = 'IDR'): string {
  if (value == null) return '—'
  const num = typeof value === 'string' ? parseFloat(value) : value
  if (isNaN(num)) return '—'
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency, minimumFractionDigits: 2 }).format(num)
}
