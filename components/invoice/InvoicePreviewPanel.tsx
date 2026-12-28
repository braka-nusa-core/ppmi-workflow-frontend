// components/invoice/InvoicePreviewPanel.tsx
// Live preview panel for invoice create/edit

'use client'

import type { CreateInvoiceFormData } from '@/lib/validations/invoice'
import type { InvoiceDetail, InvoicePreview } from '@/types/invoice'
import { ScaledPaper } from '@/components/quotation-templates/shared/ScaledPaper'
import { InvoicePrintSheet } from './InvoicePrintSheet'
import { useInvoiceBanks } from './useInvoiceBanks'

interface Props {
  formValues: Partial<CreateInvoiceFormData>
  preview: InvoicePreview | null
  /** Copied from the vessel master by the server, so it is not a form value. */
  vesselName?: string | null
}

export function InvoicePreviewPanel({ preview, formValues, vesselName }: Props) {
  const bank = useInvoiceBanks().data?.find((b) => b.id === formValues?.bankId)

  if (!preview?.items?.length) {
    return (
      <div className="p-6 text-center">
        <p className="text-sm text-gray-500">Enter line items to see preview</p>
      </div>
    )
  }

  // Same paper as the printed invoice; totals come from the backend preview.
  const invoice = {
    ...formValues,
    vesselName,
    invoiceNumber: formValues.invoiceNumber || '(assigned on issue)',
    currency: formValues.currency || 'IDR',
    grossPremium: preview.grossPremium,
    discount: preview.discount,
    stampDutyPolicyCost: preview.stampDutyPolicyCost,
    balanceDue: preview.balanceDue,
    amountInWords: preview.amountInWords,
    bankName: bank?.bankName,
    bankAccountName: bank?.accountName,
    bankAccountNumber: bank?.accountNumber,
  } as unknown as InvoiceDetail

  return (
    <div className="p-4 space-y-2">
      <p className="text-xs text-gray-500">Preview. Print is available after the invoice is issued.</p>
      <ScaledPaper>
        <InvoicePrintSheet invoice={invoice} items={preview.items} screen />
      </ScaledPaper>
    </div>
  )
}
