// components/invoice/InvoiceFormSections.tsx
// Form sections for Invoice create/edit

'use client'

import type { UseFormReturn } from 'react-hook-form'
import type { CreateInvoiceFormData } from '@/lib/validations/invoice'
import { FormField } from '@/components/form/FormField'
import { apiErrorMessage } from '@/lib/api/errorMessage'
import { useInvoiceBanks } from './useInvoiceBanks'

interface Props {
  form: UseFormReturn<CreateInvoiceFormData>
}

export function InvoiceFormSections({ form }: Props) {
  const { register, setValue, watch, formState: { errors } } = form
  const items = watch('items') ?? []
  const banks = useInvoiceBanks()
  const bankId = watch('bankId') ?? ''
  const currency = watch('currency')
  const bankOptions = (banks.data ?? []).filter((b) => b.currency === currency || b.id === bankId)

  const addItem = () => {
    setValue('items', [...items, { description: '' }])
  }

  const removeItem = (idx: number) => {
    setValue('items', items.filter((_, i) => i !== idx))
  }

  const updateItem = (idx: number, field: string, value: string) => {
    const updated = [...items]
    updated[idx] = { ...updated[idx], [field]: value }
    setValue('items', updated)
  }

  return (
    <div className="space-y-6">
      {/* Invoice Info */}
      <section>
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Invoice Information</h3>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Invoice Number" error={errors.invoiceNumber?.message}>
            <input
              {...register('invoiceNumber')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Currency" error={errors.currency?.message}>
            <select
              {...register('currency')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="IDR">IDR</option>
              <option value="USD">USD</option>
            </select>
          </FormField>
          <FormField label="Issue Date" error={errors.issueDate?.message}>
            <input
              type="date"
              {...register('issueDate')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Due Date" error={errors.dueDate?.message}>
            <input
              type="date"
              {...register('dueDate')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Payment Term Days" error={errors.paymentTermDays?.message}>
            <input
              type="number"
              {...register('paymentTermDays', { valueAsNumber: true })}
              min={0}
              max={365}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
        </div>
      </section>

      {/* Billing Info */}
      <section>
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Billing Information</h3>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Bill To Name" error={errors.billToName?.message} required>
            <input
              {...register('billToName')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Bill To Address" error={errors.billToAddress?.message}>
            <input
              {...register('billToAddress')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Insurance Type" error={errors.insuranceTypeLabel?.message}>
            <input
              {...register('insuranceTypeLabel')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Cover Name" error={errors.coverName?.message}>
            <input
              {...register('coverName')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
        </div>
      </section>

      {/* Line Items */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-semibold text-gray-900">Line Items</h3>
          <button
            type="button"
            onClick={addItem}
            className="text-xs text-blue-600 hover:underline"
          >
            + Add Item
          </button>
        </div>
        <div className="space-y-4">
          {items.map((item, idx) => (
            <div key={idx} className="p-4 border rounded-lg bg-white">
              <div className="flex justify-between mb-2">
                <span className="text-xs font-medium text-gray-500">Item {idx + 1}</span>
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="text-xs text-red-500 hover:underline"
                >
                  Remove
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <FormField label="Description">
                  <input
                    value={item.description ?? ''}
                    onChange={(e) => updateItem(idx, 'description', e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </FormField>
                <FormField label="Policy Number">
                  <input
                    value={item.policyNumber ?? ''}
                    onChange={(e) => updateItem(idx, 'policyNumber', e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </FormField>
                <FormField label="Voyage From">
                  <input
                    value={item.voyageFrom ?? ''}
                    onChange={(e) => updateItem(idx, 'voyageFrom', e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </FormField>
                <FormField label="Voyage To">
                  <input
                    value={item.voyageTo ?? ''}
                    onChange={(e) => updateItem(idx, 'voyageTo', e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </FormField>
                <FormField label="Sum Insured">
                  <input
                    value={item.sumInsured ?? ''}
                    onChange={(e) => updateItem(idx, 'sumInsured', e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </FormField>
                <FormField label="Rate (%)">
                  <input
                    value={item.rate ?? ''}
                    onChange={(e) => updateItem(idx, 'rate', e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </FormField>
                <FormField label="Total">
                  <input
                    value={item.total ?? ''}
                    onChange={(e) => updateItem(idx, 'total', e.target.value)}
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </FormField>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Amounts */}
      <section>
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Amounts</h3>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Discount" error={errors.discount?.message}>
            <input
              {...register('discount')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Stamp Duty" error={errors.stampDutyPolicyCost?.message}>
            <input
              {...register('stampDutyPolicyCost')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
        </div>
      </section>

      {/* Payment & Bank */}
      <section>
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Payment & Bank</h3>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Bank Account" error={errors.bankId?.message}>
            <select
              aria-label="Bank Account"
              value={bankId}
              onChange={(e) => setValue('bankId', e.target.value || null)}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">{banks.isLoading ? 'Loading banks…' : 'No bank selected'}</option>
              {bankOptions.map((b) => (
                <option key={b.id} value={b.id}>{[b.bankName, b.accountNumber, b.currency].filter(Boolean).join(' · ')}</option>
              ))}
            </select>
            {banks.isError && <p role="alert" className="text-xs text-red-600 mt-1">{apiErrorMessage(banks.error, 'Could not load banks.')}</p>}
            {banks.isSuccess && bankOptions.length === 0 && (
              <p className="text-xs text-gray-500 mt-1">No {currency} bank account yet.</p>
            )}
          </FormField>
          <FormField label="Payment Detail" error={errors.paymentDetail?.message}>
            <input
              {...register('paymentDetail')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
        </div>
      </section>

      {/* Signer & Notes */}
      <section>
        <h3 className="text-sm font-semibold text-gray-900 mb-4">Signer & Notes</h3>
        <div className="grid grid-cols-2 gap-4">
          <FormField label="Signer Name" error={errors.signerName?.message}>
            <input
              {...register('signerName')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
          <FormField label="Signer Title" error={errors.signerTitle?.message}>
            <input
              {...register('signerTitle')}
              className="w-full px-3 py-2 border rounded-lg text-sm"
            />
          </FormField>
        </div>
        <div className="mt-4">
          <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
          <textarea
            {...register('notes')}
            rows={3}
            className="w-full px-3 py-2 border rounded-lg text-sm"
          />
        </div>
      </section>
    </div>
  )
}
