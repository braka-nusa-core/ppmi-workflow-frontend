/**
 * Raw backend Bank response/payload types.
 * Source: backend/src/banks/banks.controller.ts + banks.service.ts
 */

export type BankCurrency = 'IDR' | 'USD'

export interface BackendBankItem {
  id:            string
  name:          string
  accountNumber: string | null
  accountName:   string | null
  branch:        string | null
  currency:      BankCurrency | null
  createdAt:     string
  updatedAt:     string
}

export interface BackendBankListResponse extends Array<BackendBankItem> {}

export interface BackendBankDetailEnvelope {
  success:  boolean
  message?: string
  data:     BackendBankItem
}

export interface BackendBankMutationEnvelope {
  success:  boolean
  message?: string
  data:     BackendBankItem
}

export interface BackendCreateBankPayload {
  name:          string
  accountNumber?: string | null
  accountName?:   string | null
  branch?:        string | null
  currency?:      BankCurrency | null
}

export interface BackendUpdateBankPayload extends Partial<BackendCreateBankPayload> {}

export interface BackendBankQueryParams {
  currency?: BankCurrency
  q?:        string
}
