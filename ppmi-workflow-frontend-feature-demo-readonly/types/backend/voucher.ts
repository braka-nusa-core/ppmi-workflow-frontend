/**
 * Raw backend voucher list payload (data of `{ success, data }`): { items, total, page, limit }.
 * Row/detail shape: see types/voucher.ts (VoucherDocument) — the backend presents the same row for list and detail.
 */
import type { VoucherDocument } from '@/types/voucher'

export interface BackendVoucherListData {
  items: VoucherDocument[]
  total: number
  page:  number
  limit: number
}
