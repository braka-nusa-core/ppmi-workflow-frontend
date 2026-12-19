/**
 * Bank types for payment bank account selection.
 * Backend: GET /banks returns list of bank accounts for receiving payments.
 */

export interface Bank {
  id:            string
  bankName:      string
  accountNumber: string
  accountName:   string
  currency:      'IDR' | 'USD'
  swiftCode?:    string
  branch?:       string
  isActive:      boolean
  createdAt:     string
  updatedAt:     string
}

export interface BankListItem {
  id:            string
  bankName:      string
  accountNumber: string
  accountName:   string
  currency:      'IDR' | 'USD'
  isActive:      boolean
}

export interface BankFilters {
  currency?: 'IDR' | 'USD'
  q?:        string
}
