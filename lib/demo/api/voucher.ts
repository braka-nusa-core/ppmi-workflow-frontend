// FILE: lib/demo/api/voucher.ts
// DEMO FACADE for lib/api/voucher.ts — see lib/demo/api/policy.ts for the mechanism. The demo dataset still holds the legacy
// rfi-based voucher model (types/demoVoucher.ts); it is mapped to the real voucher model here. Write functions stay the real ones
// (the demo layer is read-only: writes are blocked by the permission hooks).
import * as real from '../../api/voucher'
import { demoFind, demoList } from '../query'
import { getDemoDataset } from '../registry'
import type { VoucherDocument as DemoVoucher, VoucherListItem as DemoVoucherItem } from '@/types/demoVoucher'
import type { VoucherDocument, VoucherStatus } from '@/types/voucher'

export * from '../../api/voucher'

const STATUS: Record<string, VoucherStatus> = { DRAFT: 'DRAFT', PENDING: 'WAITING_APPROVAL', CLOSED: 'APPROVED' }

function toReal(d: DemoVoucher | DemoVoucherItem): VoucherDocument {
  const full = d as Partial<DemoVoucher>
  return {
    id: d.id, voucherNumber: d.docNumber, type: 'PREMIUM_INSURANCE', status: STATUS[d.status] ?? 'DRAFT',
    voucherDate: d.createdAt, dueDate: null, currency: d.currency, amount: d.amount.toFixed(2), amountInWords: null,
    description: null, payee: d.insuredName, bankId: null, bankName: d.bankName, bankAccountName: full.accountName ?? null,
    bankAccountNumber: full.accountNumber ?? null, invoiceId: null, incomingPaymentId: null, outgoingPaymentId: null,
    outgoingInstallmentId: null, signedByName: null, acknowledgedByName: null, createdById: null, submittedAt: null,
    approvedByName: full.approvedBy ?? null, approvedAt: full.approvedAt ?? null, rejectionNotes: null, paidAt: null,
    createdAt: d.createdAt, updatedAt: full.updatedAt ?? d.createdAt,
  }
}

export const fetchVoucherList: typeof real.fetchVoucherList = async (filters = {}) => {
  const res = demoList(getDemoDataset().voucherList, { page: filters.page, pageSize: filters.limit, search: filters.q },
    { searchFields: ['docNumber', 'rfiNumber', 'insuredName', 'bankName'], filters: {} })
  return { ...res, data: (res.data as unknown as DemoVoucherItem[]).map(toReal) } as Awaited<ReturnType<typeof real.fetchVoucherList>>
}

export const fetchVoucherDetail: typeof real.fetchVoucherDetail = async (id) =>
  toReal(demoFind(getDemoDataset().vouchers, id, 'Voucher'))
