// invoice-number-settings.controller.ts — GET needs invoice:read, PUT needs invoice:update.
import { get, put } from '@/lib/api/client'
import { unwrap, type WireEnvelope } from '@/lib/api/envelope'

export interface InvoiceNumberSetting {
  insuranceTypeId:   string
  insuranceTypeCode: string
  insuranceTypeName: string
  suffix:            string
  isDefault:         boolean
}

export async function fetchInvoiceNumberSettings(): Promise<InvoiceNumberSetting[]> {
  return unwrap<InvoiceNumberSetting[] | undefined>(await get<WireEnvelope<InvoiceNumberSetting[]>>('/invoice-number-settings')) ?? []
}

export async function saveInvoiceNumberSetting(insuranceTypeId: string, suffix: string): Promise<void> {
  await put(`/invoice-number-settings/${encodeURIComponent(insuranceTypeId)}`, { suffix })
}
